#!/usr/bin/env node
// Checks for the userscripts and the bundle.
//
//   node tests/run.mjs                    Stage 1 (Node only); Stage 2 too when jsdom is installed
//   node tests/run.mjs --dom              Stage 2 is required: a missing jsdom is a failure
//   node tests/run.mjs --require-history  a missing previous commit is a failure (CI)
//   node tests/run.mjs --only a,b         limit to some scripts
//   node tests/run.mjs --root DIR         check another checkout
//
// Stage 2 needs jsdom: npm ci --prefix tests
import path from 'node:path';
import { runStage1 } from './stage1.mjs';

const argv = process.argv.slice(2);
const flag = (f) => argv.includes(f);
const value = (f) => {
  const i = argv.indexOf(f);
  return i >= 0 ? argv[i + 1] : undefined;
};

const here = import.meta.dirname;
const root = path.resolve(value('--root') || path.join(here, '..'));
const only = value('--only') ? value('--only').split(',').map((s) => s.trim()).filter(Boolean) : null;
const opts = { only, requireHistory: flag('--require-history') };

let failed = 0;
function print(stage, r) {
  const status = r.fail.length ? 'FAIL' : 'PASS';
  if (r.fail.length) failed++;
  const detail = r.fail.length ? r.fail.join('; ') : r.ok.join('; ');
  console.log(`${status} ${stage} ${r.name}: ${detail}`);
}

console.log(`Stage 1: ${root}`);
for (const r of runStage1(root, opts)) print('[1]', r);

let dom = null;
try {
  dom = await import('jsdom');
} catch {
  dom = null;
}
if (dom) {
  const { runStage2 } = await import('./stage2.mjs');
  console.log('Stage 2: selector contracts');
  for (const r of await runStage2(root, dom, opts)) print('[2]', r);
} else if (flag('--dom')) {
  console.log('FAIL [2] jsdom is not installed (run: npm ci --prefix tests)');
  failed++;
} else {
  console.log('SKIP [2] jsdom is not installed (run: npm ci --prefix tests)');
}

console.log(failed ? `${failed} failing` : 'all passing');
process.exit(failed ? 1 : 0);
