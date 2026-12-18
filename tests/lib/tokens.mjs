// Minimal JavaScript tokenizer: enough to compare two copies of the same code
// while ignoring comments, whitespace and indentation.

const PUNCT = [
  '>>>=', '...', '===', '!==', '**=', '<<=', '>>=', '>>>', '&&=', '||=', '??=',
  '=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-=',
  '*=', '/=', '%=', '&=', '|=', '^=', '**', '<<', '>>',
];
const REGEX_AFTER_WORD = new Set([
  'return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw',
  'case', 'do', 'else', 'yield', 'await',
]);

function isIdStart(c) {
  return /[A-Za-z_$\u00c0-\uffff]/.test(c);
}
function isIdPart(c) {
  return /[A-Za-z0-9_$\u00c0-\uffff]/.test(c);
}

// Scan a template literal starting at the backtick at `i`; returns the end index (exclusive).
function scanTemplate(src, i) {
  let j = i + 1;
  while (j < src.length) {
    const c = src[j];
    if (c === '\\') { j += 2; continue; }
    if (c === '`') return j + 1;
    if (c === '$' && src[j + 1] === '{') {
      j = scanBraces(src, j + 2);
      continue;
    }
    j++;
  }
  throw new Error('unterminated template literal');
}

// Scan code inside `${ ... }` until the matching close brace; returns index after it.
function scanBraces(src, i) {
  let depth = 1;
  let j = i;
  while (j < src.length) {
    const c = src[j];
    if (c === '"' || c === "'") { j = scanString(src, j); continue; }
    if (c === '`') { j = scanTemplate(src, j); continue; }
    if (c === '/' && src[j + 1] === '/') { while (j < src.length && src[j] !== '\n') j++; continue; }
    if (c === '/' && src[j + 1] === '*') { j = src.indexOf('*/', j + 2) + 2; continue; }
    if (c === '{') depth++;
    if (c === '}') { depth--; if (depth === 0) return j + 1; }
    j++;
  }
  throw new Error('unterminated template expression');
}

function scanString(src, i) {
  const q = src[i];
  let j = i + 1;
  while (j < src.length) {
    const c = src[j];
    if (c === '\\') { j += 2; continue; }
    if (c === q) return j + 1;
    if (c === '\n') throw new Error('unterminated string');
    j++;
  }
  throw new Error('unterminated string');
}

function scanRegex(src, i) {
  let j = i + 1;
  let inClass = false;
  while (j < src.length) {
    const c = src[j];
    if (c === '\\') { j += 2; continue; }
    if (c === '\n') throw new Error('unterminated regex');
    if (inClass) { if (c === ']') inClass = false; }
    else if (c === '[') inClass = true;
    else if (c === '/') { j++; while (j < src.length && isIdPart(src[j])) j++; return j; }
    j++;
  }
  throw new Error('unterminated regex');
}

// Template text: drop the indentation of each line, so re-indented CSS compares equal.
function normalizeTemplate(raw) {
  return raw.split('\n').map((l) => l.trim()).filter((l) => l !== '').join('\n');
}

export function tokenize(src) {
  const out = [];
  let i = 0;
  const prevAllowsRegex = () => {
    const p = out[out.length - 1];
    if (!p) return true;
    if (p.t === 'word') return REGEX_AFTER_WORD.has(p.v);
    if (p.t === 'num' || p.t === 'str' || p.t === 'tpl' || p.t === 're') return false;
    return !(p.v === ')' || p.v === ']' || p.v === '}');
  };
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') {
      const e = src.indexOf('*/', i + 2);
      if (e < 0) throw new Error('unterminated comment');
      i = e + 2;
      continue;
    }
    if (c === '"' || c === "'") {
      const e = scanString(src, i);
      // Quote style does not matter: compare the string's content.
      out.push({ t: 'str', v: src.slice(i + 1, e - 1).replace(/\\'/g, "'").replace(/\\"/g, '"') });
      i = e;
      continue;
    }
    if (c === '`') {
      const e = scanTemplate(src, i);
      out.push({ t: 'tpl', v: normalizeTemplate(src.slice(i, e)) });
      i = e;
      continue;
    }
    if (c === '/' && prevAllowsRegex()) {
      const e = scanRegex(src, i);
      out.push({ t: 're', v: src.slice(i, e) });
      i = e;
      continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
      let j = i + 1;
      while (j < src.length && /[0-9A-Za-z_.]/.test(src[j])) j++;
      out.push({ t: 'num', v: src.slice(i, j) });
      i = j;
      continue;
    }
    if (isIdStart(c)) {
      let j = i + 1;
      while (j < src.length && isIdPart(src[j])) j++;
      out.push({ t: 'word', v: src.slice(i, j) });
      i = j;
      continue;
    }
    const p = PUNCT.find((s) => src.startsWith(s, i));
    out.push({ t: 'punct', v: p || c });
    i += p ? p.length : 1;
  }
  return out;
}

// Spelling that does not change behaviour: `(x) =>` and `x =>`, a trailing comma, `;` before `}`.
export function canonical(tokens) {
  const t = tokens.slice();
  const out = [];
  for (let i = 0; i < t.length; i++) {
    const a = t[i];
    if (a.v === '(' && t[i + 1] && t[i + 1].t === 'word' && t[i + 2] && t[i + 2].v === ')' && t[i + 3] && t[i + 3].v === '=>') {
      out.push(t[i + 1]);
      i += 2;
      continue;
    }
    if (a.v === ',' && t[i + 1] && (t[i + 1].v === ')' || t[i + 1].v === ']' || t[i + 1].v === '}')) continue;
    out.push(a);
  }
  return out;
}

export function tokenString(tokens) {
  return tokens.map((x) => (x.t === 'str' ? JSON.stringify(x.v) : x.v)).join(' ');
}
