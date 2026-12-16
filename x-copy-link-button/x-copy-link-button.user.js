// ==UserScript==
// @name         x-copy-link-button
// @namespace    https://github.com/toshiotomikawa/zenscripts
// @version      1.0.3
// @description  Add a native-styled copy link button in each post's header on X/Twitter, so a post's address is one click away.
// @author       toshiotomikawa
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0Ij48cmVjdCB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHJ4PSI1IiBmaWxsPSIjZmZmIi8+PGcgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMDAwIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PHBhdGggZD0iTTYuMTUgNi4xNUM3LjY4IDQuNzQgOS43NyA0IDEyIDRDMTYuNDggNCAyMCA3LjU2IDIwIDEyQzIwIDE2LjQ4IDE2LjQzIDIwIDExLjkgMjBDNy40NSAyMCA0IDE2LjY1IDQgMTIuMThDNCAxMS4wOSA0LjE5IDEwLjA5IDQuNTUgOS4xNSIvPjxwYXRoIGQ9Ik0xMC43NSA5TDE0LjUgMTJMMTAuNzUgMTUiLz48L2c+PC9zdmc+
// @homepageURL  https://github.com/toshiotomikawa/zenscripts/tree/main/x-copy-link-button
// @supportURL   https://github.com/toshiotomikawa/zenscripts/issues
// @updateURL    https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-copy-link-button/x-copy-link-button.user.js
// @downloadURL  https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-copy-link-button/x-copy-link-button.user.js
// @license      MIT
// @match        https://x.com/*
// @match        https://twitter.com/*
// @run-at       document-idle
// @grant        GM_addStyle
// @grant        GM_setClipboard
// ==/UserScript==

(function () {
  'use strict';

  const BTN_TESTID = 'x-copy-link-btn';
  const SLOT_ATTR = 'data-x-copy-link-slot';
  const CIRCLE_ATTR = 'data-x-copy-link-circle';
  // x-copy-content-button's slot: this button stays on its left, so the order never depends on load order.
  const NEIGHBOUR_SLOT_ATTR = 'data-x-copy-content-slot';
  // Set on both scripts' slots, so neither mistakes the other's slot for Grok's.
  const HEADER_SLOT_ATTR = 'data-zenscripts-header-slot';
  const LABEL = 'Copy link';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const DONE_MS = 1500;

  // Outline icons on X's own 24x24 grid, drawn with a 2px round stroke like its other icons.
  const ICONS = {
    idle: [
      'M11.576 7.05 L13.556 5.07 A3.8 3.8 0 0 1 18.93 10.444 L14.97 14.404 A3.4 3.4 0 0 1 10.162 14.404 L9.56 13.803',
      'M12.424 16.95L10.444 18.93A3.8 3.8 0 0 1 5.07 13.556L9.03 9.596A3.4 3.4 0 0 1 13.838 9.596L14.44 10.197',
    ],
    done: ['M5 12.5l4.5 4.5L19 7.5'],
    error: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7.5v5.5', 'M12 16.5h.01'],
  };

  GM_addStyle(`
    button[data-testid="${BTN_TESTID}"]:hover div[dir="ltr"],
    button[data-testid="${BTN_TESTID}"]:focus-visible div[dir="ltr"],
    button[data-testid="${BTN_TESTID}"]:hover svg,
    button[data-testid="${BTN_TESTID}"]:focus-visible svg {
      color: rgb(29, 155, 240) !important;
    }
    button[data-testid="${BTN_TESTID}"]:hover [${CIRCLE_ATTR}],
    button[data-testid="${BTN_TESTID}"]:focus-visible [${CIRCLE_ATTR}] {
      background-color: rgba(29, 155, 240, 0.1) !important;
    }
    button[data-testid="${BTN_TESTID}"][data-state="done"] div[dir="ltr"],
    button[data-testid="${BTN_TESTID}"][data-state="done"] svg {
      color: rgb(0, 186, 124) !important;
    }
    button[data-testid="${BTN_TESTID}"][data-state="error"] div[dir="ltr"],
    button[data-testid="${BTN_TESTID}"][data-state="error"] svg {
      color: rgb(244, 33, 46) !important;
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

  // The post's own address, from its timestamp link. A quoted post's link does not count.
  function getPostUrl(article) {
    const links = article.querySelectorAll('a[href*="/status/"]');
    for (const a of links) {
      if (!a.querySelector('time') || isInsideQuote(a, article)) continue;
      const m = a.getAttribute('href').match(/^\/([^/]+)\/status\/(\d+)/);
      if (m) return `https://x.com/${m[1]}/status/${m[2]}`;
    }
    // The new app has no time element: its timestamp link is the exact status address.
    for (const a of links) {
      if (isInsideQuote(a, article)) continue;
      const m = a.getAttribute('href').match(/^\/([^/]+)\/status\/(\d+)$/);
      if (m) return `https://x.com/${m[1]}/status/${m[2]}`;
    }
    return null;
  }

  // Header anchor: Grok's slot when present, otherwise More (timeline posts in the new app
  // put Grok in the action bar instead). Matched by icon/test-id rather than label, so both
  // work in every language. Our own buttons sit before the anchor and carry HEADER_SLOT_ATTR.
  function getGrokSlot(article) {
    for (const svg of article.querySelectorAll('button svg[data-icon="icon-logo-grok"]')) {
      const btn = svg.closest('button');
      if (!btn || isInsideQuote(btn, article) || btn.closest(`[${HEADER_SLOT_ATTR}]`)) continue;
      const slot = btn.parentElement;
      const moreBtn =
        slot && slot.parentElement && slot.parentElement.querySelector(':scope > button[data-slot="xds-menu-trigger"]');
      // No More beside it: not the header slot. The reply box reuses this icon for its own button.
      if (!moreBtn) continue;
      return { slot, btn, moreSlot: moreBtn };
    }
    for (const use of article.querySelectorAll('button[data-slot="xds-menu-trigger"] svg use[href="#icon-more-dots-hor"]')) {
      const moreBtn = use.closest('button');
      if (!moreBtn || isInsideQuote(moreBtn, article) || moreBtn.closest(`[${HEADER_SLOT_ATTR}]`)) continue;
      return { slot: moreBtn, btn: moreBtn, moreSlot: moreBtn };
    }
    const caret = article.querySelector('button[data-testid="caret"]');
    if (!caret || isInsideQuote(caret, article)) return null;
    let moreSlot = caret;
    while (moreSlot.parentElement && moreSlot.parentElement.children.length === 1) {
      moreSlot = moreSlot.parentElement;
    }
    let slot = moreSlot.previousElementSibling;
    while (slot && slot.hasAttribute(HEADER_SLOT_ATTR)) slot = slot.previousElementSibling;
    const btn = slot && slot.querySelector('button:not([data-testid])');
    return btn && btn.querySelector('svg') ? { slot, btn } : { slot: moreSlot, btn: caret };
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

  async function copyLink(btn) {
    const article = btn.closest('article');
    const url = article && getPostUrl(article);
    if (!url) return flash(btn, 'error', 'No link found');
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      try {
        GM_setClipboard(url, 'text');
      } catch (err) {
        console.error('[X copy link]', err);
        return flash(btn, 'error', 'Could not copy');
      }
    }
    flash(btn, 'done', 'Copied');
  }

  // A copy of the header anchor slot, so size, spacing and colours match whatever X renders.
  function buildSlot(grok) {
    let slot;
    if (grok.slot.tagName === 'BUTTON') {
      slot = document.createElement('span');
      slot.className = 'flex';
      slot.appendChild(grok.slot.cloneNode(true));
    } else {
      slot = grok.slot.cloneNode(true);
    }
    slot.setAttribute(HEADER_SLOT_ATTR, '1');
    slot.setAttribute(SLOT_ATTR, '1');
    for (const el of slot.querySelectorAll('[id]')) el.removeAttribute('id');

    const btn = slot.querySelector('button');
    for (const attr of Array.from(btn.attributes)) {
      if (attr.name !== 'class' && attr.name !== 'role') btn.removeAttribute(attr.name);
    }
    // The clone must not look like Grok's button to the next scan or the hide rules.
    const svg = btn.querySelector('svg');
    if (svg) svg.removeAttribute('data-icon');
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
      copyLink(btn);
    });
    return slot;
  }

  function processArticle(article) {
    if (!article || !article.isConnected) return;
    const existing = article.querySelector(`[${SLOT_ATTR}]`);
    const grok = getGrokSlot(article);
    if (!grok || !getPostUrl(article)) {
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

    // X re-renders the header at times; put the button back before Grok (and before the copy content button).
    const neighbour = article.querySelector(`[${NEIGHBOUR_SLOT_ATTR}]`);
    const target = neighbour && neighbour.parentElement === grok.slot.parentElement ? neighbour : grok.slot;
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
