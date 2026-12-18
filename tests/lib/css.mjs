// The X hide scripts are style sheets. The bundle merges them into one rule,
// each script's selectors under a /* script-name */ label.
import { tokenize } from './tokens.mjs';

const HIDE = 'display:none!important;';

function splitTopLevel(text, sep) {
  const parts = [];
  let depth = 0;
  let quote = null;
  let cur = '';
  for (const c of text) {
    if (quote) { if (c === quote) quote = null; cur += c; continue; }
    if (c === '"' || c === "'") { quote = c; cur += c; continue; }
    if (c === '(' || c === '[') depth++;
    if (c === ')' || c === ']') depth--;
    if (c === sep && depth === 0) { parts.push(cur); cur = ''; continue; }
    cur += c;
  }
  parts.push(cur);
  return parts;
}

const squash = (s) => s.replace(/\s+/g, ' ').trim();
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, ' ');

function templateText(tok) {
  return tok.v.slice(1, -1);
}

// A standalone hide script: only GM_addStyle(`...`) calls whose rules all hide.
export function standaloneSelectors(bodyTokens) {
  const selectors = [];
  const t = bodyTokens;
  for (let i = 0; i < t.length; ) {
    if (t[i].v === 'GM_addStyle' && t[i + 1]?.v === '(' && t[i + 2]?.t === 'tpl' && t[i + 3]?.v === ')') {
      const css = stripComments(templateText(t[i + 2]));
      if (css.includes('${')) return { error: 'style sheet has template expressions' };
      const rules = css.split('}').map((r) => r.trim()).filter(Boolean);
      for (const rule of rules) {
        const [sel, decl, extra] = rule.split('{');
        if (extra !== undefined || decl === undefined) return { error: 'cannot read the style sheet' };
        if (decl.replace(/\s+/g, '') !== HIDE) return { error: `rule does more than hide: ${squash(decl)}` };
        for (const s of splitTopLevel(sel, ',')) if (squash(s)) selectors.push(squash(s));
      }
      i += t[i + 4]?.v === ';' ? 5 : 4;
      continue;
    }
    return { error: `code other than GM_addStyle: ${t[i].v}` };
  }
  return { selectors };
}

// The bundle's merged hide rule: selectors grouped under /* name */ labels.
export function bundleCssBlocks(bundleSrc) {
  const blocks = new Map();
  for (const tok of tokenize(bundleSrc)) {
    if (tok.t !== 'tpl' || !/\/\*\s*[a-z0-9-]+\s*\*\//.test(tok.v)) continue;
    const text = templateText(tok);
    const open = text.indexOf('{');
    const close = text.indexOf('}');
    if (open < 0 || close < open || text.slice(close + 1).trim() !== '') continue;
    if (text.slice(open + 1, close).replace(/\s+/g, '') !== HIDE) continue;
    const head = text.slice(0, open);
    const labels = [...head.matchAll(/\/\*\s*([a-z0-9-]+)\s*\*\//g)];
    labels.forEach((m, k) => {
      const from = m.index + m[0].length;
      const to = k + 1 < labels.length ? labels[k + 1].index : head.length;
      const sels = splitTopLevel(stripComments(head.slice(from, to)), ',').map(squash).filter(Boolean);
      blocks.set(m[1], sels);
    });
  }
  return blocks;
}
