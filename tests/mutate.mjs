#!/usr/bin/env node
// Mutation proof: each mutation in tests/mutations.json is committed in a throwaway
// copy of the repository, the checks run there, and each must turn red.
//
//   node tests/mutate.mjs              all mutations
//   node tests/mutate.mjs --ids a,c    some of them
//   node tests/mutate.mjs --stage 1    one stage
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const here = import.meta.dirname;
const root = path.resolve(here, '..');
const argv = process.argv.slice(2);
const value = (f) => {
  const i = argv.indexOf(f);
  return i >= 0 ? argv[i + 1] : undefined;
};
let list = JSON.parse(fs.readFileSync(path.join(here, 'mutations.json'), 'utf8'));
if (value('--ids')) list = list.filter((m) => value('--ids').split(',').includes(m.id));
if (value('--stage')) list = list.filter((m) => String(m.stage) === value('--stage'));

const GIT_ID = ['-c', 'user.name=toshiotomikawa', '-c', 'user.email=113732150+toshiotomikawa@users.noreply.github.com', '-c', 'commit.gpgsign=false'];
function sh(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return { status: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mutation-'));
const copy = path.join(tmp, 'repo');
if (sh('git', ['clone', '--quiet', '--no-local', root, copy]).status !== 0) {
  console.error('could not copy the repository');
  process.exit(2);
}
// The checks as they are in this working tree, committed in the copy as the baseline.
fs.rmSync(path.join(copy, 'tests'), { recursive: true, force: true });
fs.cpSync(here, path.join(copy, 'tests'), { recursive: true, filter: (p) => !p.includes(`${path.sep}node_modules`) });
const nm = path.join(here, 'node_modules');
if (fs.existsSync(nm)) fs.symlinkSync(nm, path.join(copy, 'tests', 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
fs.writeFileSync(path.join(copy, '.git', 'info', 'exclude'), 'tests/node_modules\n');
sh('git', [...GIT_ID, 'add', '-A'], copy);
sh('git', [...GIT_ID, 'commit', '--quiet', '--allow-empty', '-m', 'baseline'], copy);

function applyEdit(e) {
  const file = path.join(copy, e.file);
  const src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const from = e.after ? src.indexOf(e.after) : 0;
  if (from < 0) return `anchor not found in ${e.file}`;
  const at = src.indexOf(e.find, from);
  if (at < 0) return `text not found in ${e.file}`;
  fs.writeFileSync(file, src.slice(0, at) + e.replace + src.slice(at + e.find.length));
  return null;
}

const rows = [];
let bad = 0;
const baseline = sh(process.execPath, ['tests/run.mjs'], copy);
for (const m of list) {
  sh('git', ['reset', '--quiet', '--hard', 'HEAD'], copy);
  sh('git', ['clean', '--quiet', '-fd', '-e', 'tests/node_modules'], copy);
  const errs = m.edits.map(applyEdit).filter(Boolean);
  let row;
  if (errs.length) {
    row = { m, caught: false, by: `mutation not applied: ${errs.join('; ')}` };
  } else {
    sh('git', [...GIT_ID, 'commit', '--quiet', '-am', `mutation ${m.id}`], copy);
    const args = ['tests/run.mjs'];
    if (m.only) args.push('--only', m.only);
    const r = sh(process.execPath, args, copy);
    const lines = r.out.split('\n').filter((l) => l.startsWith('FAIL'));
    const hit = lines.find((l) => (l.includes(` ${m.expect.script}:`) || l.includes(` ${m.expect.script} (`)) && l.includes(m.expect.check));
    row = { m, caught: r.status !== 0 && !!hit, by: hit || lines[0] || '(no failure)' };
    sh('git', ['reset', '--quiet', '--hard', 'HEAD~1'], copy);
  }
  if (!row.caught) bad++;
  rows.push(row);
}

const cell = (s) => s.replace(/\|/g, '\\|').replace(/\s+/g, ' ').slice(0, 220);
console.log(`Baseline before mutations: ${baseline.status === 0 ? 'all passing' : 'FAILING'}`);
console.log('');
console.log('| id | mutation | check that caught it | result |');
console.log('|---|---|---|---|');
for (const { m, caught, by } of rows) {
  console.log(`| ${m.id} | ${cell(m.what)} | ${cell(by)} | ${caught ? 'red (caught)' : 'NOT CAUGHT'} |`);
}
fs.rmSync(tmp, { recursive: true, force: true });
process.exit(bad || baseline.status !== 0 ? 1 : 0);
