// ==UserScript==
// @name         x-screenshot-button
// @namespace    https://github.com/toshiotomikawa/zenscripts
// @version      1.0.0
// @description  Add a native-styled screenshot button next to Grok in each post's header on X/Twitter, which copies a clean, evenly padded picture of the post in the current theme.
// @author       toshiotomikawa
// @homepageURL  https://github.com/toshiotomikawa/zenscripts/tree/main/x-screenshot-button
// @supportURL   https://github.com/toshiotomikawa/zenscripts/issues
// @updateURL    https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-screenshot-button/x-screenshot-button.user.js
// @downloadURL  https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-screenshot-button/x-screenshot-button.user.js
// @license      MIT
// @match        https://x.com/*
// @match        https://twitter.com/*
// @require      https://cdn.jsdelivr.net/npm/modern-screenshot@4.7.0/dist/index.js#sha384-5Ua3TI0kiMYH8QdNy+vc5IWS3MTa2DzQEm/uKFDQ+/biJctek9hiSP6moIm2PVog
// @run-at       document-idle
// @grant        GM_addStyle
// ==/UserScript==

(function () {
  'use strict';

  const BTN_TESTID = 'x-screenshot-btn';
  const SLOT_ATTR = 'data-x-screenshot-slot';
  const CIRCLE_ATTR = 'data-x-screenshot-circle';
  // The other copy buttons' slots: this button stays on their left, so the order never depends on load order.
  const NEIGHBOUR_SLOT_ATTRS = ['data-x-copy-link-slot', 'data-x-copy-content-slot'];
  // Set on every button's slot, so none mistakes another's slot for Grok's.
  const HEADER_SLOT_ATTR = 'data-zenscripts-header-slot';
  const LABEL = 'Screenshot';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const DONE_MS = 1500;
  // Space around the post, in CSS pixels, from its visible edge on all four sides (the 12, 24, 48 scale).
  const PADDING = 24;
  // How far a pixel may differ from the background and still count as empty.
  const EMPTY_TOLERANCE = 6;

  // Outline icons on X's own 24x24 grid, drawn with a 2px round stroke like its other icons.
  const ICONS = {
    idle: [
      'M4 9a2 2 0 0 1 2-2h1.5l1.2-2h6.6l1.2 2H18a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z',
      'M12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
    ],
    done: ['M5 12.5l4.5 4.5L19 7.5'],
    error: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7.5v5.5', 'M12 16.5h.01'],
  };

  GM_addStyle(`
    button[data-testid="${BTN_TESTID}"]:hover div[dir="ltr"],
    button[data-testid="${BTN_TESTID}"]:focus-visible div[dir="ltr"] {
      color: rgb(29, 155, 240) !important;
    }
    button[data-testid="${BTN_TESTID}"]:hover [${CIRCLE_ATTR}],
    button[data-testid="${BTN_TESTID}"]:focus-visible [${CIRCLE_ATTR}] {
      background-color: rgba(29, 155, 240, 0.1) !important;
    }
    button[data-testid="${BTN_TESTID}"][data-state="done"] div[dir="ltr"] {
      color: rgb(0, 186, 124) !important;
    }
    button[data-testid="${BTN_TESTID}"][data-state="error"] div[dir="ltr"] {
      color: rgb(244, 33, 46) !important;
    }
    button[data-testid="${BTN_TESTID}"][data-busy="1"] {
      opacity: 0.5;
      pointer-events: none;
    }
  `);

  function isInsideQuote(node, article) {
    let cur = node && node.parentElement;
    while (cur && cur !== article) {
      if (
        cur.tagName === 'DIV' &&
        cur.getAttribute('role') === 'link' &&
        cur.getAttribute('tabindex') === '0'
      ) {
        return true;
      }
      cur = cur.parentElement;
    }
    return false;
  }

  function getPostMeta(article) {
    for (const a of article.querySelectorAll('a[href*="/status/"]')) {
      if (!a.querySelector('time') || isInsideQuote(a, article)) continue;
      const m = a.getAttribute('href').match(/^\/([^/]+)\/status\/(\d+)/);
      if (m) return { username: m[1], tweetId: m[2] };
    }
    return null;
  }

  // Grok's slot is the one before the More slot. Matched by position, not by label,
  // so it works in every language.
  function getHeaderSlots(article) {
    const caret = article.querySelector('button[data-testid="caret"]');
    if (!caret || isInsideQuote(caret, article)) return null;
    let moreSlot = caret;
    while (moreSlot.parentElement && moreSlot.parentElement.children.length === 1) {
      moreSlot = moreSlot.parentElement;
    }
    let slot = moreSlot.previousElementSibling;
    while (slot && slot.hasAttribute(HEADER_SLOT_ATTR)) slot = slot.previousElementSibling;
    const btn = slot && slot.querySelector('button:not([data-testid])');
    return btn && btn.querySelector('svg') ? { slot, btn, moreSlot } : null;
  }

  // The post's own row of buttons (Reply, Repost, Like, Bookmark, Share).
  function getActionBar(article) {
    for (const group of article.querySelectorAll('[role="group"]')) {
      if (
        !isInsideQuote(group, article) &&
        group.querySelector('[data-testid="reply"], [data-engagement-action="reply"]')
      ) {
        return group;
      }
    }
    return null;
  }

  // The "ALT" badge over a picture is a button of its own.
  function isAltBadge(node) {
    return node.tagName === 'BUTTON' && node.textContent.trim().toUpperCase() === 'ALT';
  }

  // What does not belong in the picture: the header's buttons, the action bar and
  // everything below it (the reply sorting, the last border), and the ALT badges.
  function getHiddenNodes(article) {
    const hidden = new Set(article.querySelectorAll(`[${HEADER_SLOT_ATTR}]`));
    const header = getHeaderSlots(article);
    if (header) {
      hidden.add(header.slot);
      hidden.add(header.moreSlot);
    }
    const bar = getActionBar(article);
    if (bar) {
      hidden.add(bar);
      for (let node = bar; node && node !== article; node = node.parentElement) {
        for (let next = node.nextElementSibling; next; next = next.nextElementSibling) hidden.add(next);
      }
    }
    return hidden;
  }

  // The tight box around everything that differs from the background.
  function visibleBounds(canvas, background) {
    const { width, height } = canvas;
    const { data } = canvas.getContext('2d').getImageData(0, 0, width, height);
    const [br, bg, bb] = background;
    let left = width;
    let right = -1;
    let top = height;
    let bottom = -1;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        if (
          Math.abs(data[i] - br) > EMPTY_TOLERANCE ||
          Math.abs(data[i + 1] - bg) > EMPTY_TOLERANCE ||
          Math.abs(data[i + 2] - bb) > EMPTY_TOLERANCE ||
          data[i + 3] < 255 - EMPTY_TOLERANCE
        ) {
          if (x < left) left = x;
          if (x > right) right = x;
          if (y < top) top = y;
          if (y > bottom) bottom = y;
        }
      }
    }
    return right < 0 ? null : { left, top, width: right - left + 1, height: bottom - top + 1 };
  }

  // A picture of the post alone, in the page's own theme, with the same space on every side.
  async function renderPost(article) {
    const hidden = getHiddenNodes(article);
    const background = getComputedStyle(document.body).backgroundColor;
    const scale = Math.max(2, window.devicePixelRatio || 1);

    const shot = await modernScreenshot.domToCanvas(article, {
      scale,
      backgroundColor: background,
      filter: (node) => node.nodeType !== Node.ELEMENT_NODE || !(hidden.has(node) || isAltBadge(node)),
    });

    const rgb = background.match(/\d+/g).map(Number);
    const bounds = visibleBounds(shot, rgb);
    if (!bounds) throw new Error('Nothing to capture');
    const pad = Math.round(PADDING * scale);
    const out = document.createElement('canvas');
    out.width = bounds.width + pad * 2;
    out.height = bounds.height + pad * 2;
    const ctx = out.getContext('2d');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(shot, bounds.left, bounds.top, bounds.width, bounds.height, pad, pad, bounds.width, bounds.height);
    return new Promise((resolve, reject) => {
      out.toBlob((png) => (png ? resolve(png) : reject(new Error('PNG encoding failed'))), 'image/png');
    });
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

  function setIcon(btn, name) {
    const svg = btn.querySelector('svg');
    if (!svg) return;
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.replaceChildren();
    for (const d of ICONS[name]) {
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', d);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', 'currentColor');
      path.setAttribute('stroke-width', '2');
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(path);
    }
  }

  const resetTimers = new WeakMap();

  function flash(btn, state, title) {
    btn.dataset.state = state;
    btn.setAttribute('title', title);
    setIcon(btn, state);
    clearTimeout(resetTimers.get(btn));
    resetTimers.set(
      btn,
      setTimeout(() => {
        delete btn.dataset.state;
        btn.setAttribute('title', LABEL);
        setIcon(btn, 'idle');
      }, DONE_MS)
    );
  }

  // The picture goes to the clipboard; if the browser refuses that, it is saved as a file.
  async function takeScreenshot(btn) {
    if (btn.dataset.busy === '1') return;
    const article = btn.closest('article');
    const meta = article && getPostMeta(article);
    if (!meta) return flash(btn, 'error', 'No post found');

    btn.dataset.busy = '1';
    try {
      const png = renderPost(article);
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
        flash(btn, 'done', 'Copied');
      } catch (err) {
        console.error('[X screenshot]', err);
        saveFile(await png, `${meta.username}_${meta.tweetId}.png`);
        flash(btn, 'done', 'Saved as a file; the clipboard refused it');
      }
    } catch (err) {
      console.error('[X screenshot]', err);
      flash(btn, 'error', 'Could not take the screenshot');
    } finally {
      delete btn.dataset.busy;
    }
  }

  // A copy of Grok's own slot, so size, spacing and colours match whatever X renders.
  function buildSlot(grok) {
    const slot = grok.slot.cloneNode(true);
    slot.setAttribute(HEADER_SLOT_ATTR, '1');
    slot.setAttribute(SLOT_ATTR, '1');
    for (const el of slot.querySelectorAll('[id]')) el.removeAttribute('id');

    const btn = slot.querySelector('button');
    for (const attr of Array.from(btn.attributes)) {
      if (attr.name !== 'class' && attr.name !== 'role') btn.removeAttribute(attr.name);
    }
    btn.setAttribute('type', 'button');
    btn.setAttribute('data-testid', BTN_TESTID);
    btn.setAttribute('aria-label', LABEL);
    btn.setAttribute('title', LABEL);
    const circle = btn.querySelector('div:empty');
    if (circle) circle.setAttribute(CIRCLE_ATTR, '1');
    setIcon(btn, 'idle');

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      takeScreenshot(btn);
    });
    return slot;
  }

  function processArticle(article) {
    if (!article || !article.isConnected) return;
    const existing = article.querySelector(`[${SLOT_ATTR}]`);
    const grok = getHeaderSlots(article);
    if (!grok || !getPostMeta(article)) {
      if (existing) existing.remove();
      return;
    }

    const slot = existing || buildSlot(grok);

    // Follow Grok's colour when X changes theme.
    const inner = slot.querySelector('div[dir="ltr"]');
    const grokInner = grok.btn.querySelector('div[dir="ltr"]');
    if (inner && grokInner && inner.style.color !== grokInner.style.color) {
      inner.style.color = grokInner.style.color;
    }

    // X re-renders the header at times; put the button back before the copy buttons, else before Grok.
    let target = grok.slot;
    for (const attr of NEIGHBOUR_SLOT_ATTRS) {
      const neighbour = article.querySelector(`[${attr}]`);
      if (neighbour && neighbour.parentElement === grok.slot.parentElement) {
        target = neighbour;
        break;
      }
    }
    if (slot.nextElementSibling !== target) target.insertAdjacentElement('beforebegin', slot);
  }

  const pending = new Set();
  let scheduled = false;

  function flush() {
    scheduled = false;
    for (const article of pending) processArticle(article);
    pending.clear();
  }

  function queueArticle(article) {
    if (!article) return;
    pending.add(article);
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(flush);
    }
  }

  function scanRoot(root) {
    if (!root || root.nodeType !== 1) return;
    if (root.matches('article')) queueArticle(root);
    const closest = root.closest && root.closest('article');
    if (closest) queueArticle(closest);
    if (root.querySelectorAll) {
      for (const a of root.querySelectorAll('article')) queueArticle(a);
    }
  }

  scanRoot(document.body);

  new MutationObserver((mutations) => {
    for (const m of mutations) {
      for (const node of m.addedNodes) {
        if (node.nodeType === 1) scanRoot(node);
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
})();
