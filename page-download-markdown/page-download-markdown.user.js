// ==UserScript==
// @name         page-download-markdown
// @namespace    https://github.com/toshiotomikawa/zenscripts
// @version      1.0.1
// @description  Saves the page you are on as a Markdown file for AI agents: title, address, headings, links, lists, tables and labelled page regions, without the HTML bulk. Use the script manager's menu or Alt+Shift+M.
// @author       toshiotomikawa
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0Ij48cmVjdCB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHJ4PSI1IiBmaWxsPSIjZmZmIi8+PGcgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMDAwIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PHBhdGggZD0iTTYuMTUgNi4xNUM3LjY4IDQuNzQgOS43NyA0IDEyIDRDMTYuNDggNCAyMCA3LjU2IDIwIDEyQzIwIDE2LjQ4IDE2LjQzIDIwIDExLjkgMjBDNy40NSAyMCA0IDE2LjY1IDQgMTIuMThDNCAxMS4wOSA0LjE5IDEwLjA5IDQuNTUgOS4xNSIvPjxwYXRoIGQ9Ik0xMC43NSA5TDE0LjUgMTJMMTAuNzUgMTUiLz48L2c+PC9zdmc+
// @homepageURL  https://github.com/toshiotomikawa/zenscripts/tree/main/page-download-markdown
// @supportURL   https://github.com/toshiotomikawa/zenscripts/issues
// @updateURL    https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/page-download-markdown/page-download-markdown.user.js
// @downloadURL  https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/page-download-markdown/page-download-markdown.user.js
// @license      MIT
// @match        *://*/*
// @noframes
// @run-at       document-idle
// @grant        GM_registerMenuCommand
// ==/UserScript==

(function () {
  'use strict';

  const MENU_LABEL = 'Save page as Markdown';
  const MAX_NAME = 80;
  // Never part of what a reader sees.
  const SKIP = new Set([
    'script', 'style', 'noscript', 'template', 'svg', 'canvas', 'head', 'meta', 'link', 'title',
    'map', 'area', 'datalist', 'object', 'embed', 'param', 'source', 'track', 'wbr',
    'input', 'select', 'textarea', 'progress', 'meter',
  ]);
  // A header or footer is the page's own only outside these.
  const SECTIONING = 'article, aside, main, nav, section';
  const REGION_TAGS = { nav: 'nav', main: 'main', aside: 'aside', header: 'header', footer: 'footer' };
  const REGION_ROLES = {
    banner: 'header',
    navigation: 'nav',
    main: 'main',
    complementary: 'aside',
    contentinfo: 'footer',
    search: 'search',
  };
  const INLINE_DISPLAY = /^(inline|inline-block|inline-flex|inline-grid|inline-table|ruby)/;
  const TRACKING = /^(utm_[a-z]+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|yclid|_hsenc|_hsmi)$/i;
  // Icon fonts put their glyphs here, and zero-width characters carry nothing.
  const NOISE = /[-​-‍⁠﻿]/g;
  // Where an advertisement lives, not part of the page.
  const ADVERT = /doubleclick|googlesyndication|adservice|adnxs|safeframe|advertis|ad content/i;
  // A link around a whole card reads as one link; one around a whole page does not.
  const MAX_BLOCK_LINK = 240;
  // A table cell this long holds layout, not a value.
  const MAX_CELL = 500;

  // What was learned about the page's elements, kept only for one save: the page may change after.
  let styles = new WeakMap();
  let blocky = new WeakMap();

  // The display that decides how an element flows; "none" for what a reader never sees.
  function displayOf(el) {
    let d = styles.get(el);
    if (d === undefined) {
      const cs = getComputedStyle(el);
      d = cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse' ? 'none' : cs.display;
      styles.set(el, d);
    }
    return d;
  }

  // The children that count, in reading order: hidden and skipped ones gone, "display: contents"
  // wrappers opened, and a shadow root (or a slot) read through to what it shows.
  function kids(parent) {
    const out = [];
    const add = (n) => {
      if (n.nodeType === 1) {
        if (n.localName === 'slot') {
          const assigned = n.assignedNodes({ flatten: true });
          (assigned.length ? assigned : [...n.childNodes]).forEach(add);
          return;
        }
        if (SKIP.has(n.localName) || displayOf(n) === 'none') return;
        if (displayOf(n) === 'contents') {
          out.push(...kids(n));
          return;
        }
      }
      if (n.nodeType === 1 || n.nodeType === 3) out.push(n);
    };
    // A closed details shows only its summary.
    const closed = parent.localName === 'details' && !parent.open;
    for (const n of (parent.shadowRoot || parent).childNodes) {
      if (!closed || (n.nodeType === 1 && n.localName === 'summary')) add(n);
    }
    return out;
  }

  const BLOCK_TAGS = new Set([
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'menu', 'table', 'pre', 'blockquote', 'hr', 'dt',
  ]);

  // Whether the element is part of a line of text, not a block of its own.
  function isInline(el) {
    if (BLOCK_TAGS.has(el.localName) || headingLevel(el)) return false;
    if (!INLINE_DISPLAY.test(displayOf(el))) return false;
    return !hasBlock(el);
  }

  function hasBlock(el) {
    let b = blocky.get(el);
    if (b === undefined) {
      b = kids(el).some(
        (c) => c.nodeType === 1 && (BLOCK_TAGS.has(c.localName) || headingLevel(c) || !INLINE_DISPLAY.test(displayOf(c)) || hasBlock(c))
      );
      blocky.set(el, b);
    }
    return b;
  }

  function headingLevel(el) {
    const m = /^h([1-6])$/.exec(el.localName);
    if (m) return +m[1];
    if (el.getAttribute('role') === 'heading') {
      const n = parseInt(el.getAttribute('aria-level'), 10);
      return n >= 1 && n <= 6 ? n : 2;
    }
    return 0;
  }

  // ---------------------------------------------------------------------------
  // Text
  // ---------------------------------------------------------------------------

  function esc(s) {
    return s.replace(/[\\`*]/g, '\\$&');
  }

  // Inside [ ] of an image.
  function escLabel(s) {
    return esc(s).replace(/[[\]]/g, '\\$&');
  }

  function plain(s) {
    return s.replace(NOISE, '').replace(/\s+/g, ' ');
  }

  // A paragraph: spaces squeezed, line breaks kept, and nothing that Markdown would read as a block.
  function tidy(s) {
    return s
      .replace(/[ \t]+/g, ' ')
      .replace(/ ?\n ?/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
      .replace(/^(#{1,6}\s|>|[-+]\s|\d+[.)]\s|(?:-{3,}|={3,})$)/gm, '\\$1');
  }

  function oneLine(s) {
    return s.replace(/\s+/g, ' ').trim();
  }

  // Keeps the spaces at the edges outside the marks, where Markdown needs them.
  function wrap(inner, open, close = open) {
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(inner);
    return m[2] ? m[1] + open + m[2] + close + m[3] : inner;
  }

  // ---------------------------------------------------------------------------
  // Addresses
  // ---------------------------------------------------------------------------

  function clean(url) {
    try {
      const u = new URL(url);
      let changed = false;
      for (const key of [...u.searchParams.keys()]) {
        if (TRACKING.test(key)) {
          u.searchParams.delete(key);
          changed = true;
        }
      }
      return changed ? u.href : url;
    } catch (e) {
      return url;
    }
  }

  function dest(url) {
    return clean(url).replace(/[\s()<>]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0'));
  }

  // Where a link goes, or '' when it goes nowhere a reader of the file could follow.
  function linkUrl(a) {
    const raw = (a.getAttribute('href') || '').trim();
    if (!raw || /^(javascript|data|vbscript|blob):/i.test(raw)) return '';
    if (raw.startsWith('#')) {
      let id = raw.slice(1);
      try {
        id = decodeURIComponent(id);
      } catch (e) {
        // Not valid percent-encoding: the id is whatever was written.
      }
      if (!id || document.getElementById(id) || document.getElementsByName(id).length) return '';
    }
    return typeof a.href === 'string' ? a.href : '';
  }

  function pictureUrl(img) {
    const candidates = [img.currentSrc, img.getAttribute('src'), img.dataset.src, img.dataset.lazySrc, img.dataset.original];
    for (const c of candidates) {
      if (c && !/^(data|blob):/i.test(c)) {
        try {
          return new URL(c, document.baseURI).href;
        } catch (e) {
          // Try the next one.
        }
      }
    }
    return '';
  }

  // ---------------------------------------------------------------------------
  // Inline content
  // ---------------------------------------------------------------------------

  // Set while a link's text is read: a bracket in it would end the link early.
  let inLink = false;

  function text(n) {
    const s = esc(plain(n.data));
    return inLink ? s.replace(/[[\]]/g, '\\$&') : s;
  }

  // Links and pictures that touch in the page are set apart by its styles, so they need a space here.
  function join(run, piece) {
    return /\]\([^)]*\)$/.test(run) && /^!?\[/.test(piece) ? `${run} ${piece}` : run + piece;
  }

  // One element as a part of a line; a block, or an item that its page's styles run into a line, gets spaces round it.
  function piece(n) {
    return isInline(n) && n.localName !== 'li' ? inline(n) : ` ${inline(n)} `;
  }

  function inlineKids(el) {
    let s = '';
    for (const n of kids(el)) s = n.nodeType === 3 ? s + text(n) : join(s, piece(n));
    return s;
  }

  function inline(el) {
    switch (el.localName) {
      case 'br':
        return '\n';
      case 'img':
        return picture(el);
      case 'a':
        return link(el);
      case 'code':
      case 'kbd':
      case 'samp':
      case 'tt':
        return code(el);
      case 'strong':
      case 'b':
        return wrap(inlineKids(el), '**');
      case 'em':
      case 'i':
      case 'cite':
      case 'dfn':
        return wrap(inlineKids(el), '*');
      case 's':
      case 'del':
      case 'strike':
        return wrap(inlineKids(el), '~~');
      case 'q':
        return '"' + inlineKids(el) + '"';
      case 'iframe':
      case 'video':
      case 'audio':
        return embed(el);
      default:
        return inlineKids(el);
    }
  }

  function code(el) {
    const t = oneLine(el.textContent.replace(NOISE, ''));
    if (!t) return '';
    const longest = Math.max(0, ...(t.match(/`+/g) || []).map((r) => r.length));
    const fence = '`'.repeat(longest + 1);
    return fence + (t.startsWith('`') || t.endsWith('`') ? ` ${t} ` : t) + fence;
  }

  function picture(img) {
    // No description: a spacer, an icon, a tracking pixel or a placeholder, nothing to read.
    const alt = oneLine(plain(img.getAttribute('alt') || ''));
    if (!alt) return '';
    const src = pictureUrl(img);
    if (!src) return esc(alt);
    return `![${escLabel(alt)}](${dest(src)})`;
  }

  function link(a) {
    const url = linkUrl(a);
    inLink = !!url;
    let label = inlineKids(a).replace(/\s+/g, ' ');
    inLink = false;
    if (!label.trim()) label = esc(plain(a.getAttribute('aria-label') || a.title || '')).replace(/[[\]]/g, '\\$&');
    if (!url) return label;
    if (!label.trim()) label = esc(url);
    return wrap(label, '[', `](${dest(url)})`);
  }

  function embed(el) {
    // Inside a link, the link already leads there.
    if (inLink) return '';
    const src = el.getAttribute('src') || el.querySelector('source[src]')?.getAttribute('src');
    if (!src) return '';
    let url;
    try {
      url = new URL(src, document.baseURI).href;
    } catch (e) {
      return '';
    }
    if (!/^https?:/i.test(url) || ADVERT.test(url + ' ' + (el.title || ''))) return '';
    const name = oneLine(plain(el.getAttribute('title') || el.getAttribute('aria-label') || '')) || el.localName;
    return `[${el.localName}: ${escLabel(name)}](${dest(url)})`;
  }

  // ---------------------------------------------------------------------------
  // Blocks
  // ---------------------------------------------------------------------------

  function regionOf(el) {
    const role = (el.getAttribute('role') || '').trim().split(/\s+/)[0];
    let name = REGION_ROLES[role];
    if (!name && !role) {
      name = REGION_TAGS[el.localName];
      // A header or footer inside an article or section belongs to it, not to the page.
      if ((name === 'header' || name === 'footer') && el.parentElement?.closest(SECTIONING)) name = '';
    }
    if (!name) return '';
    const label = oneLine(plain(el.getAttribute('aria-label') || ''))
      .replace(/["<>]|--/g, '')
      .slice(0, 60);
    return label ? `${name} "${label}"` : name;
  }

  // The blocks of everything inside an element, in reading order.
  function blocksOf(parent) {
    const out = [];
    let run = '';
    const flush = () => {
      const t = tidy(run);
      if (t) out.push(t);
      run = '';
    };
    for (const n of kids(parent)) {
      if (n.nodeType === 3) run += text(n);
      else if (isInline(n)) run = join(run, piece(n));
      else {
        flush();
        out.push(...blockOf(n));
      }
    }
    flush();
    return out;
  }

  function blockOf(el) {
    const parts = partsOf(el);
    const region = regionOf(el);
    if (!region || !parts.length) return parts;
    const name = region.split(' ')[0];
    return [`<!-- region: ${region} -->`, ...parts, `<!-- /region: ${name} -->`];
  }

  function partsOf(el) {
    const level = headingLevel(el);
    if (level) {
      // The first heading of a linked card carries the card's link.
      const url = cardUrl;
      cardUrl = '';
      inLink = !!url;
      let t = oneLine(inlineKids(el));
      inLink = false;
      if (t && url) t = `[${t}](${dest(url)})`;
      return t ? [`${'#'.repeat(level)} ${t}`] : [];
    }
    switch (el.localName) {
      case 'ul':
      case 'ol':
      case 'menu':
        return list(el);
      case 'table':
        return table(el);
      case 'pre':
        return pre(el);
      case 'blockquote': {
        const inner = blocksOf(el).join('\n\n');
        return inner ? [inner.replace(/^/gm, '> ')] : [];
      }
      case 'hr':
        return ['---'];
      case 'dt': {
        const t = oneLine(inlineKids(el));
        return t ? [`**${t}**`] : [];
      }
      case 'a':
        return blockLink(el);
      case 'img':
      case 'iframe':
      case 'video':
      case 'audio':
      case 'br':
        return [tidy(inline(el))].filter(Boolean);
      default:
        return blocksOf(el);
    }
  }

  // The address of the card whose heading is next: set while a link around blocks is read.
  let cardUrl = '';

  // A link around blocks (a card): its heading becomes the link; with no heading, one link if it
  // is short, else its blocks and the address.
  function blockLink(a) {
    const url = linkUrl(a);
    if (!url) return blocksOf(a);
    if (!oneLine(inlineKids(a))) return [tidy(link(a))];
    if (a.querySelector('h1, h2, h3, h4, h5, h6, [role="heading"]')) {
      cardUrl = url;
      const blocks = blocksOf(a);
      const used = !cardUrl;
      cardUrl = '';
      return used ? blocks : [...blocks, `[link](${dest(url)})`];
    }
    if (oneLine(a.textContent).length <= MAX_BLOCK_LINK) return [tidy(link(a))];
    return [...blocksOf(a), `[link](${dest(url)})`];
  }

  function pre(el) {
    const holder = el.querySelector('code') || el;
    const body = (el.innerText ?? el.textContent).replace(NOISE, '').replace(/\n+$/, '');
    if (!body.trim()) return [];
    const lang =
      /(?:^|\s)(?:language|lang|brush:?)[-_\s]?([\w+#.-]+)/i.exec(`${holder.className} ${el.className}`)?.[1] ||
      holder.dataset?.lang ||
      el.dataset?.lang ||
      '';
    const longest = Math.max(2, ...(body.match(/`{3,}/g) || []).map((r) => r.length));
    const fence = '`'.repeat(longest + 1);
    return [`${fence}${lang}\n${body}\n${fence}`];
  }

  function list(el) {
    const ordered = el.localName === 'ol';
    let n = parseInt(el.getAttribute('start'), 10);
    if (!(n >= 0)) n = 1;
    const items = [];
    for (const li of kids(el)) {
      if (li.nodeType !== 1) continue;
      const parts = li.localName === 'li' ? blocksOf(li) : blockOf(li);
      if (!parts.length) continue;
      const mark = ordered ? `${n++}.` : '-';
      const pad = ' '.repeat(mark.length + 1);
      let body = parts[0];
      for (const p of parts.slice(1)) body += (/^(?:[-*+]|\d+[.)])\s/.test(p) ? '\n' : '\n\n') + p;
      items.push(`${mark} ${body.replace(/\n(?=.)/g, '\n' + pad)}`);
    }
    return items.length ? [items.join('\n')] : [];
  }

  function table(el) {
    const rows = el.rows ? [...el.rows].filter((r) => displayOf(r) !== 'none') : [];
    if (!rows.length) return blocksOf(el);
    const cells = rows.map((r) => [...r.cells].filter((c) => displayOf(c) !== 'none'));
    const grid = cells.map((row) => row.flatMap((c) => [oneLine(inlineKids(c)).replace(/\|/g, '\\|'), ...Array(Math.max(0, (c.colSpan || 1) - 1)).fill('')]));
    const layout =
      ['presentation', 'none'].includes(el.getAttribute('role')) ||
      el.querySelector('table, pre') ||
      grid.every((r) => r.length < 2) ||
      grid.some((r) => r.some((c) => c.length > MAX_CELL));
    if (layout) return cells.flatMap((row) => row.flatMap(blocksOf));
    const width = Math.max(...grid.map((r) => r.length));
    const line = (r) => `| ${r.concat(Array(width - r.length).fill('')).join(' | ')} |`;
    const caption = el.caption ? oneLine(inlineKids(el.caption)) : '';
    const out = [line(grid[0]), line(Array(width).fill('---')), ...grid.slice(1).map(line)];
    return [...(caption ? [`**${caption}**`] : []), out.join('\n')];
  }

  // ---------------------------------------------------------------------------
  // The file
  // ---------------------------------------------------------------------------

  function convert() {
    styles = new WeakMap();
    blocky = new WeakMap();
    const blocks = [];
    for (const b of blocksOf(document.body || document.documentElement)) {
      if (b !== blocks[blocks.length - 1]) blocks.push(b);
    }
    const front = [
      '---',
      `title: ${JSON.stringify(oneLine(document.title))}`,
      `url: ${JSON.stringify(location.href)}`,
      `saved: ${new Date().toISOString()}`,
      '---',
    ];
    return front.join('\n') + '\n\n' + blocks.join('\n\n') + '\n';
  }

  function fileName() {
    const base = (document.title || location.hostname || 'page')
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, MAX_NAME)
      .replace(/[. ]+$/, '');
    return `${base || 'page'}.md`;
  }

  function saveFile(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  function save() {
    saveFile(new Blob([convert()], { type: 'text/markdown;charset=utf-8' }), fileName());
  }

  if (typeof GM_registerMenuCommand === 'function') GM_registerMenuCommand(MENU_LABEL, save);

  document.addEventListener(
    'keydown',
    (e) => {
      if (e.code !== 'KeyM' || !e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey || e.repeat || e.isComposing) return;
      e.preventDefault();
      save();
    },
    true
  );
})();
