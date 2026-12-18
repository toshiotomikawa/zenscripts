// Reading a userscript: its metadata block and the code after it.

const OPEN = '// ==UserScript==';
const CLOSE = '// ==/UserScript==';

export function parseHeader(src) {
  const start = src.indexOf(OPEN);
  const end = src.indexOf(CLOSE);
  if (start < 0 || end < 0 || end < start) return null;
  const meta = {};
  for (const line of src.slice(start + OPEN.length, end).split('\n')) {
    const m = line.match(/^\s*\/\/\s*@(\S+)(?:\s+(.*?))?\s*$/);
    if (!m) continue;
    (meta[m[1]] ||= []).push(m[2] || '');
  }
  return meta;
}

export function first(meta, key) {
  return meta && meta[key] ? meta[key][0] : undefined;
}

// Everything after the metadata block.
export function body(src) {
  const end = src.indexOf(CLOSE);
  return (end < 0 ? src : src.slice(end + CLOSE.length)).replace(/\r\n/g, '\n');
}

// -1, 0 or 1. Numeric parts compare as numbers; a missing part counts as 0.
export function compareVersions(a, b) {
  const pa = String(a).split('.');
  const pb = String(b).split('.');
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] ?? '0';
    const y = pb[i] ?? '0';
    const nx = Number(x);
    const ny = Number(y);
    if (Number.isFinite(nx) && Number.isFinite(ny)) {
      if (nx !== ny) return nx < ny ? -1 : 1;
    } else if (x !== y) {
      return x < y ? -1 : 1;
    }
  }
  return 0;
}

function globToRegExp(glob) {
  return new RegExp('^' + glob.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
}

// True when every URL that `inner` can match is also matched by `outer`.
// Patterns are compared as globs: `*` in `outer` may stand for anything in `inner`, `*` included.
export function covers(outer, inner) {
  if (outer === inner) return true;
  return globToRegExp(outer).test(inner);
}

// Patterns in `now` that no pattern in `before` already allowed.
export function widenedPatterns(before, now) {
  return now.filter((p) => !before.some((q) => covers(q, p)));
}
