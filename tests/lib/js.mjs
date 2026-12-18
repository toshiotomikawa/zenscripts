// Peeling the wrappers off a script body or a bundle section, at token level.
import { tokenize, canonical } from './tokens.mjs';

const PAIRS = { '(': ')', '{': '}', '[': ']' };

export function matching(t, i) {
  const open = t[i].v;
  const close = PAIRS[open];
  let depth = 0;
  for (let j = i; j < t.length; j++) {
    if (t[j].t !== 'punct') continue;
    if (t[j].v === open) depth++;
    else if (t[j].v === close && --depth === 0) return j;
  }
  return -1;
}

function startsWith(t, i, values) {
  return values.every((v, k) => t[i + k] && t[i + k].v === v);
}

function dropUseStrict(t) {
  if (t[0] && t[0].t === 'str' && t[0].v === 'use strict') return t.slice(t[1] && t[1].v === ';' ? 2 : 1);
  return t;
}

// `(function () { 'use strict'; BODY })();` -> BODY
export function unwrapStandalone(src) {
  const t = tokenize(src);
  if (!startsWith(t, 0, ['(', 'function', '(', ')', '{'])) {
    return { error: 'body is not wrapped in (function () { ... })();' };
  }
  const end = matching(t, 4);
  if (end < 0 || !startsWith(t, end + 1, [')', '(', ')'])) return { error: 'unclosed wrapper' };
  const rest = t.slice(end + 4).filter((x) => x.v !== ';');
  if (rest.length) return { error: 'code after the wrapper' };
  return { tokens: canonical(dropUseStrict(t.slice(5, end))) };
}

// `if (COND) { onReady(function NAME() { BODY }); return; }` -> BODY
// `if (COND) { BODY return; }` -> BODY
// `trailer` lists the tokens allowed after the if-block (the bundle's own closing lines).
export function unwrapSection(src, trailer = []) {
  const t = tokenize(src);
  if (!startsWith(t, 0, ['if', '('])) return { error: 'section does not start with if (...)' };
  const condEnd = matching(t, 1);
  if (condEnd < 0 || !t[condEnd + 1] || t[condEnd + 1].v !== '{') return { error: 'section has no block' };
  const blockEnd = matching(t, condEnd + 1);
  if (blockEnd < 0) return { error: 'section block is not closed' };
  const rest = t.slice(blockEnd + 1).map((x) => x.v);
  if (rest.join(' ') !== trailer.join(' ')) return { error: `unexpected code after the section: ${rest.slice(0, 8).join(' ')}` };
  let inner = t.slice(condEnd + 2, blockEnd);
  if (inner.length >= 2 && inner.at(-2).v === 'return' && inner.at(-1).v === ';') inner = inner.slice(0, -2);
  if (startsWith(inner, 0, ['onReady', '(', 'function']) && inner[3] && inner[3].t === 'word' && startsWith(inner, 4, ['(', ')', '{'])) {
    const fnEnd = matching(inner, 6);
    if (fnEnd > 0 && startsWith(inner, fnEnd + 1, [')', ';']) && fnEnd + 3 === inner.length) inner = inner.slice(7, fnEnd);
  }
  return { tokens: canonical(dropUseStrict(inner)) };
}

// Index of the first token where two lists differ, or -1 when equal.
export function firstDifference(a, b) {
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) {
    if (!a[i] || !b[i] || a[i].t !== b[i].t || a[i].v !== b[i].v) return i;
  }
  return -1;
}
