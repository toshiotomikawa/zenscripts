// Stage 2: selector contracts. Each script runs in jsdom on a fictional, trimmed page
// shaped like the one it targets. It must find its hook there, and do nothing once the
// hooked element is gone. Where the bundle covers the page, the bundle runs on the same page.
import fs from 'node:fs';
import path from 'node:path';
import { specs } from './selectors/specs.mjs';

const here = import.meta.dirname;
const SETTLE_MS = 700;

function installStubs(window, record) {
  window.GM_addStyle = (css) => {
    const style = window.document.createElement('style');
    style.setAttribute('data-gm-style', '');
    style.textContent = css;
    (window.document.head || window.document.documentElement).appendChild(style);
    return style;
  };
  window.GM_setClipboard = (data) => { record.clipboard.push(data); };
  window.GM_download = (opts) => { record.downloads.push(opts); };
  window.GM_xmlhttpRequest = (opts) => {
    record.requests.push(opts.url);
    setTimeout(() => opts.onerror && opts.onerror(new Error('offline test')), 0);
  };
  window.GM_registerMenuCommand = () => 0;
  window.GM_info = { script: { name: 'test', version: '0' } };
  window.unsafeWindow = window;
  // Frames on the page's own timers, so closing the page stops them.
  window.requestAnimationFrame = (cb) => window.setTimeout(() => cb(Date.now()), 16);
  window.cancelAnimationFrame = (id) => window.clearTimeout(id);
  window.matchMedia = window.matchMedia || ((q) => ({
    matches: false, media: q, onchange: null,
    addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent() { return false; },
  }));
  for (const name of ['ResizeObserver', 'IntersectionObserver']) {
    window[name] = window[name] || class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } };
  }
  const png = async () => 'data:image/png;base64,';
  window.modernScreenshot = window.modernScreenshot || {
    domToPng: png, domToCanvas: async () => window.document.createElement('canvas'), domToBlob: async () => null,
  };
}

// jsdom does no layout. A fixture gives a box its size with data-rect="left,top,width,height";
// other elements measure 0 x 0. elementsFromPoint answers from the same boxes, deepest first.
function rectOf(el) {
  const v = el.getAttribute && el.getAttribute('data-rect');
  const [left, top, width, height] = v ? v.split(',').map(Number) : [0, 0, 0, 0];
  return { left, top, width, height, x: left, y: top, right: left + width, bottom: top + height, toJSON() { return this; } };
}
function installLayout(window) {
  window.Element.prototype.getBoundingClientRect = function () { return rectOf(this); };
  const depth = (el) => { let d = 0; for (let n = el; n; n = n.parentElement) d++; return d; };
  window.document.elementsFromPoint = (x, y) => [...window.document.querySelectorAll('[data-rect]')]
    .filter((el) => { const r = rectOf(el); return x >= r.left && x < r.right && y >= r.top && y < r.bottom; })
    .sort((a, b) => depth(b) - depth(a));
  window.document.elementFromPoint = (x, y) => window.document.elementsFromPoint(x, y)[0] || null;
}

// <template data-shadow> becomes its parent's open shadow root.
function attachShadows(root) {
  for (const tpl of root.querySelectorAll('template[data-shadow]')) {
    const host = tpl.parentElement;
    const shadow = host.shadowRoot || host.attachShadow({ mode: 'open' });
    shadow.append(tpl.content.cloneNode(true));
    tpl.remove();
    attachShadows(shadow);
  }
}

async function runOnPage(dom, html, url, src) {
  const record = { clipboard: [], downloads: [], requests: [], errors: [] };
  const virtualConsole = new dom.VirtualConsole();
  virtualConsole.on('jsdomError', (e) => {
    // jsdom does not lay out pages or load stylesheets; those notices are not script errors.
    if (/Could not parse CSS stylesheet|Not implemented/.test(String(e && e.message))) return;
    record.errors.push(String(e && (e.detail || e.message || e)));
  });
  virtualConsole.on('error', (...a) => record.errors.push(a.map(String).join(' ')));
  const page = new dom.JSDOM(html, { url, runScripts: 'outside-only', virtualConsole });
  const { window } = page;
  installStubs(window, record);
  installLayout(window);
  attachShadows(window.document);
  window.addEventListener('error', (e) => record.errors.push(String(e.error || e.message)));
  try {
    window.eval(src);
  } catch (e) {
    record.errors.push(String(e));
  }
  await new Promise((r) => setTimeout(r, SETTLE_MS));
  return { window, record, close: () => window.close() };
}

// Read declarations separately so nested theme rules also work without layout.
export function addedSelectors(document) {
  const out = [];
  for (const style of document.querySelectorAll('style')) {
    const css = style.textContent.replace(/\/\*[\s\S]*?\*\//g, ' ');
    const re = /([^{}]+)\{([^{}]*)\}/g;
    const declaration = document.createElement('div').style;
    let m;
    while ((m = re.exec(css))) {
      declaration.cssText = m[2];
      const important = (key) => declaration.getPropertyPriority(key) === 'important';
      const hides = declaration.display === 'none' && important('display');
      const canvas = important('background-color') &&
        ['rgb(255, 255, 255)', 'rgb(16, 20, 24)'].includes(declaration.backgroundColor);
      if (!hides && !canvas) continue;
      const head = m[1].trim();
      if (head.startsWith('@')) continue;
      for (const sel of head.split(/,(?![^()[\]]*[)\]])/)) {
        const s = sel.trim();
        if (s && !s.startsWith('&') && !s.startsWith('@')) out.push({ selector: s, hides, canvas });
      }
    }
  }
  return out;
}

function affectedBySheets(document, effect) {
  const hit = new Set();
  for (const rule of addedSelectors(document)) {
    if (!rule[effect]) continue;
    const sel = rule.selector;
    let nodes = [];
    try { nodes = document.querySelectorAll(sel); } catch { continue; }
    for (const n of nodes) hit.add(n);
  }
  return hit;
}

function strip(html, spec, dom) {
  const page = new dom.JSDOM(html);
  for (const el of page.window.document.querySelectorAll(spec.hook)) {
    if (spec.disableHook) spec.disableHook(el);
    else el.remove();
  }
  const out = page.serialize();
  page.window.close();
  return out;
}

function count(html, selector, dom) {
  const page = new dom.JSDOM(html);
  const n = page.window.document.querySelectorAll(selector).length;
  page.window.close();
  return n;
}

// Near-miss elements (data-keep) must still be there and not hidden.
function touchedKeeps(document, before) {
  const keeps = [...document.querySelectorAll('[data-keep]')];
  const hidden = affectedBySheets(document, 'hides');
  return before - keeps.filter((k) => !hidden.has(k)).length;
}

function expected(document, effect) {
  const hidden = affectedBySheets(document, effect);
  return [...document.querySelectorAll('[data-expect]')].filter((n) => hidden.has(n));
}

async function check(dom, spec, html, src, label) {
  const problems = [];
  const keeps = count(html, '[data-keep]', dom);
  const ctx = { expected, initial: count(html, spec.hook, dom) };
  const pos = await runOnPage(dom, html, spec.url, src);
  const found = spec.found(pos.window.document, pos.record, ctx);
  const touched = touchedKeeps(pos.window.document, keeps);
  if (touched) problems.push(`${label}: removed or hid ${touched} element(s) it should leave alone`);
  if (pos.record.errors.length) problems.push(`${label}: error on the page: ${pos.record.errors[0].slice(0, 160)}`);
  if (found !== spec.expect) problems.push(`${label}: hook found ${found} time(s), expected ${spec.expect}`);
  pos.close();
  const stripped = strip(html, spec, dom);
  if (spec.disableHook && count(stripped, spec.hook, dom) !== spec.expect) {
    problems.push(label + ': CSS negative fixture lost a target');
  }
  const negKeeps = count(stripped, '[data-keep]', dom);
  const neg = await runOnPage(dom, stripped, spec.url, src);
  if (spec.disableHook && neg.window.document.querySelectorAll(spec.hook).length !== spec.expect) {
    problems.push(label + ': removed a negative control');
  }
  const none = spec.found(neg.window.document, neg.record, { ...ctx, initial: 0 });
  const negTouched = touchedKeeps(neg.window.document, negKeeps);
  if (negTouched) problems.push(`${label} without hook: removed or hid ${negTouched} element(s) it should leave alone`);
  if (neg.record.errors.length) problems.push(`${label} without hook: error on the page: ${neg.record.errors[0].slice(0, 160)}`);
  if (none !== 0) problems.push(`${label} without hook: acted ${none} time(s), expected 0`);
  neg.close();
  return problems;
}

export async function runStage2(root, dom, opts = {}) {
  const results = [];
  const bundleSrc = fs.readFileSync(path.join(root, 'zen-scripts-full/zen-scripts-full.user.js'), 'utf8');
  for (const spec of specs) {
    if (opts.only && !opts.only.includes(spec.script)) continue;
    const name = `${spec.script} (${spec.fixture})`;
    const file = path.join(root, spec.script, `${spec.script}.user.js`);
    const fixture = path.join(here, 'fixtures', spec.fixture);
    if (!fs.existsSync(file) || !fs.existsSync(fixture)) {
      results.push({ name, ok: [], fail: ['script or fixture missing'] });
      continue;
    }
    const html = fs.readFileSync(fixture, 'utf8');
    const problems = await check(dom, spec, html, fs.readFileSync(file, 'utf8'), 'standalone');
    if (spec.bundle) problems.push(...(await check(dom, spec, html, bundleSrc, 'bundle')));
    results.push({
      name,
      ok: [`hook found ${spec.expect} time(s), nothing done without it${spec.bundle ? '; bundle alike' : ''}`],
      fail: problems,
    });
  }
  return results;
}
