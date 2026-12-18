// Stage 1: static checks on every userscript and on the bundle.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { parseHeader, first, body, compareVersions, widenedPatterns } from './lib/userscript.mjs';
import { unwrapStandalone, unwrapSection, firstDifference } from './lib/js.mjs';
import { tokenString } from './lib/tokens.mjs';
import { sections } from './lib/bundle.mjs';
import { standaloneSelectors, bundleCssBlocks } from './lib/css.mjs';
import { previousVersion, hasGit } from './lib/git.mjs';

const here = import.meta.dirname;
const map = JSON.parse(fs.readFileSync(path.join(here, 'bundle-map.json'), 'utf8'));
const known = JSON.parse(fs.readFileSync(path.join(here, 'known-differences.json'), 'utf8'));

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

function syntax(file) {
  const r = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (r.status === 0) return null;
  const msg = (r.stderr || '').split('\n').find((l) => /Error/.test(l)) || 'node --check failed';
  return msg.trim();
}

function excerpt(tokens, at) {
  return tokens.slice(Math.max(0, at - 3), at + 6).map((x) => (x.t === 'str' ? JSON.stringify(x.v) : x.v)).join(' ').slice(0, 90);
}

function compareSection(name, standaloneSrc, bundleSrc, bundleSections) {
  const sec = bundleSections.find((s) => s.name === name);
  if (!sec) return { fail: 'bundle has no section banner for it' };
  const a = unwrapStandalone(body(standaloneSrc));
  if (a.error) return { fail: `standalone: ${a.error}` };
  // The last section is followed by the bundle's own closing `})();`.
  const b = unwrapSection(sec.text, sec.last ? ['}', ')', '(', ')', ';'] : []);
  if (b.error) return { fail: `bundle section (line ${sec.line}): ${b.error}` };
  const at = firstDifference(a.tokens, b.tokens);
  if (at < 0) return { ok: 'bundle section equal' };
  const k = known[name];
  if (k && k.standalone === sha(tokenString(a.tokens)) && k.bundle === sha(tokenString(b.tokens))) {
    return { ok: 'bundle section differs as recorded in known-differences.json' };
  }
  return { fail: `bundle section (line ${sec.line}) differs: standalone "${excerpt(a.tokens, at)}" / bundle "${excerpt(b.tokens, at)}"` };
}

function compareCss(name, standaloneSrc, cssBlocks) {
  const a = unwrapStandalone(body(standaloneSrc));
  if (a.error) return { fail: `standalone: ${a.error}` };
  const s = standaloneSelectors(a.tokens);
  if (s.error) return { fail: `standalone: ${s.error}` };
  const b = cssBlocks.get(name);
  if (!b) return { fail: `bundle has no /* ${name} */ block in its hide rule` };
  const missing = s.selectors.filter((x) => !b.includes(x));
  const extra = b.filter((x) => !s.selectors.includes(x));
  if (!missing.length && !extra.length) return { ok: `bundle hide block equal (${b.length} selectors)` };
  const parts = [];
  if (missing.length) parts.push(`missing in bundle: ${missing[0]}${missing.length > 1 ? ` (+${missing.length - 1})` : ''}`);
  if (extra.length) parts.push(`only in bundle: ${extra[0]}${extra.length > 1 ? ` (+${extra.length - 1})` : ''}`);
  return { fail: `bundle hide block differs: ${parts.join('; ')}` };
}

function history(root, rel, src, meta, opts) {
  const notes = [];
  const fails = [];
  const prev = previousVersion(root, rel);
  if (prev.missing) {
    (opts.requireHistory ? fails : notes).push(`history: ${prev.missing}`);
    return { notes, fails };
  }
  if (prev.added) {
    notes.push(`new file since ${prev.ref}`);
    return { notes, fails };
  }
  const old = parseHeader(prev.src);
  if (!old) return { notes, fails: [`no metadata block in ${prev.ref}`] };
  const vNow = first(meta, 'version');
  const vOld = first(old, 'version');
  if (body(prev.src) !== body(src)) {
    if (!vNow || !vOld || compareVersions(vNow, vOld) <= 0) fails.push(`body changed since ${prev.ref} but @version did not rise (${vOld} -> ${vNow})`);
    else notes.push(`version ${vOld} -> ${vNow}`);
  } else {
    notes.push(`version ${vNow}${vNow === vOld ? '' : ` (was ${vOld})`}, body unchanged`);
    if (vNow && vOld && compareVersions(vNow, vOld) < 0) fails.push(`@version went down (${vOld} -> ${vNow})`);
  }
  for (const key of ['name', 'namespace']) {
    if (first(old, key) !== first(meta, key)) fails.push(`@${key} changed since ${prev.ref} ("${first(old, key)}" -> "${first(meta, key)}")`);
  }
  const before = [...(old.match || []), ...(old.include || [])];
  const now = [...(meta.match || []), ...(meta.include || [])];
  const wider = widenedPatterns(before, now);
  if (wider.length) fails.push(`@match/@include widened since ${prev.ref}: ${wider.join(', ')}`);
  const lostExcludes = (old.exclude || []).filter((p) => !(meta.exclude || []).includes(p));
  if (lostExcludes.length) fails.push(`@exclude removed since ${prev.ref} (widens): ${lostExcludes.join(', ')}`);
  if (!fails.length) notes.push('name, namespace and matches kept');
  return { notes, fails };
}

export function discover(root) {
  const bundleDir = path.dirname(map.bundle);
  return fs.readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== bundleDir && !d.name.startsWith('.'))
    .map((d) => d.name)
    .filter((n) => fs.existsSync(path.join(root, n, `${n}.user.js`)))
    .sort();
}

export function runStage1(root, opts = {}) {
  const results = [];
  const bundleRel = map.bundle;
  const bundleSrc = fs.readFileSync(path.join(root, bundleRel), 'utf8');
  const bundleSections = sections(bundleSrc);
  let cssBlocks = new Map();
  try { cssBlocks = bundleCssBlocks(bundleSrc); } catch { /* reported per script below */ }
  const gitOk = hasGit(root);

  let names = discover(root);
  const unknownInMap = Object.keys(map.scripts).filter((n) => !names.includes(n));
  if (opts.only) names = names.filter((n) => opts.only.includes(n));

  for (const name of names) {
    const rel = `${name}/${name}.user.js`;
    const file = path.join(root, rel);
    const src = fs.readFileSync(file, 'utf8');
    const ok = [];
    const fail = [];
    const err = syntax(file);
    if (err) fail.push(`syntax: ${err}`); else ok.push('syntax ok');
    const meta = parseHeader(src);
    if (!meta) fail.push('no metadata block');
    for (const key of ['name', 'namespace', 'version']) if (meta && !first(meta, key)) fail.push(`no @${key}`);
    if (meta && first(meta, 'name') !== name) fail.push(`@name "${first(meta, 'name')}" is not the folder name`);

    const kind = map.scripts[name];
    let r;
    if (!kind) r = { fail: 'not listed in tests/bundle-map.json' };
    else if (err) r = { fail: 'bundle copy not compared (syntax error)' };
    else if (kind === 'section') r = compareSection(name, src, bundleSrc, bundleSections);
    else if (kind === 'css') r = compareCss(name, src, cssBlocks);
    else if (kind === 'merged') r = { ok: 'bundle copy skipped (merged into shared X code, no section of its own)' };
    else r = { ok: 'not in bundle' };
    if (r.fail) fail.push(r.fail); else ok.push(r.ok);

    if (meta && gitOk) {
      const h = history(root, rel, src, meta, opts);
      ok.push(...h.notes);
      fail.push(...h.fails);
    } else if (meta) {
      (opts.requireHistory ? fail : ok).push('history: not a git checkout');
    }
    results.push({ name, ok, fail });
  }

  if (!opts.only || opts.only.includes(path.basename(bundleRel, '.user.js'))) {
    const ok = [];
    const fail = [];
    const err = syntax(path.join(root, bundleRel));
    if (err) fail.push(`syntax: ${err}`); else ok.push('syntax ok');
    const meta = parseHeader(bundleSrc);
    if (!meta) fail.push('no metadata block');
    const names = new Set(bundleSections.map((s) => s.name));
    for (const [n, kind] of Object.entries(map.scripts)) {
      if (kind === 'section' && !names.has(n)) fail.push(`section banner for ${n} is missing`);
    }
    if (meta && gitOk) {
      const h = history(root, bundleRel, bundleSrc, meta, opts);
      ok.push(...h.notes);
      fail.push(...h.fails);
    }
    results.push({ name: path.basename(bundleRel, '.user.js'), ok, fail });
  }

  for (const n of unknownInMap) results.push({ name: n, ok: [], fail: ['listed in tests/bundle-map.json but has no script'] });
  return results;
}
