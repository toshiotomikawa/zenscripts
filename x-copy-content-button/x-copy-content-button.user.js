// ==UserScript==
// @name         x-copy-content-button
// @namespace    https://github.com/toshiotomikawa/zenscripts
// @version      1.0.3
// @description  Add a native-styled copy content button in each post's header on X/Twitter, which copies the post's text and images to the clipboard for sharing.
// @author       toshiotomikawa
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0Ij48cmVjdCB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHJ4PSI1IiBmaWxsPSIjZmZmIi8+PGcgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMDAwIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PHBhdGggZD0iTTYuMTUgNi4xNUM3LjY4IDQuNzQgOS43NyA0IDEyIDRDMTYuNDggNCAyMCA3LjU2IDIwIDEyQzIwIDE2LjQ4IDE2LjQzIDIwIDExLjkgMjBDNy40NSAyMCA0IDE2LjY1IDQgMTIuMThDNCAxMS4wOSA0LjE5IDEwLjA5IDQuNTUgOS4xNSIvPjxwYXRoIGQ9Ik0xMC43NSA5TDE0LjUgMTJMMTAuNzUgMTUiLz48L2c+PC9zdmc+
// @homepageURL  https://github.com/toshiotomikawa/zenscripts/tree/main/x-copy-content-button
// @supportURL   https://github.com/toshiotomikawa/zenscripts/issues
// @updateURL    https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-copy-content-button/x-copy-content-button.user.js
// @downloadURL  https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-copy-content-button/x-copy-content-button.user.js
// @license      MIT
// @match        https://x.com/*
// @match        https://twitter.com/*
// @run-at       document-idle
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// @connect      pbs.twimg.com
// ==/UserScript==

(function () {
  'use strict';

  const BTN_TESTID = 'x-copy-content-btn';
  const SLOT_ATTR = 'data-x-copy-content-slot';
  const CIRCLE_ATTR = 'data-x-copy-content-circle';
  // Set on both scripts' slots, so neither mistakes the other's slot for Grok's.
  const HEADER_SLOT_ATTR = 'data-zenscripts-header-slot';
  const LABEL = 'Copy content';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const DONE_MS = 1500;
  // The clipboard takes one image, and chat apps upload it as a file, so a 2048px PNG is the
  // size that still fits their limits. Use 'orig' for the full-size file instead.
  const IMAGE_SIZE = 'large';

  // Outline icons on X's own 24x24 grid, drawn with a 2px round stroke like its other icons.
  const ICONS = {
    idle: [
      'M8 7.5V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-2',
      'M6 7.5h8a2 2 0 0 1 2 2v8.5a2 2 0 0 1 -2 2H6a2 2 0 0 1 -2 -2V9.5a2 2 0 0 1 2 -2z',
      'M7.5 12h5m-5 3.5h5',
    ],
    done: ['M5 12.5l4.5 4.5L19 7.5'],
    warn: ['M12 3.5l9.5 16.5h-19z', 'M12 10v4.5', 'M12 17.5h.01'],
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
    button[data-testid="${BTN_TESTID}"][data-state="warn"] div[dir="ltr"],
    button[data-testid="${BTN_TESTID}"][data-state="warn"] svg {
      color: rgb(255, 173, 31) !important;
    }
    button[data-testid="${BTN_TESTID}"][data-state="error"] div[dir="ltr"],
    button[data-testid="${BTN_TESTID}"][data-state="error"] svg {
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

  // Own = not inside a quoted post.
  function ownOf(article, selector) {
    return Array.from(article.querySelectorAll(selector)).filter((el) => !isInsideQuote(el, article));
  }

  function getTweetId(article) {
    const links = article.querySelectorAll('a[href*="/status/"]');
    for (const a of links) {
      if (!a.querySelector('time') || isInsideQuote(a, article)) continue;
      const m = a.getAttribute('href').match(/^\/[^/]+\/status\/(\d+)/);
      if (m) return m[1];
    }
    // The new app has no time element: its timestamp link is the exact status address.
    for (const a of links) {
      if (isInsideQuote(a, article)) continue;
      const m = a.getAttribute('href').match(/^\/[^/]+\/status\/(\d+)$/);
      if (m) return m[1];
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

  // The post's text as typed: emoji come back from their images, short links in full.
  function textOf(node) {
    let out = '';
    for (const n of node.childNodes) {
      if (n.nodeType === Node.TEXT_NODE) {
        out += n.nodeValue;
      } else if (n.nodeType === Node.ELEMENT_NODE) {
        if (n.tagName === 'BUTTON') {
          // The cut-off marker inside the text box: UI, not post text, in any language.
        } else if (n.tagName === 'IMG') {
          out += n.getAttribute('alt') || '';
        } else if (n.tagName === 'A' && n.getAttribute('data-testid') === 'tweet-text-show-more-link') {
          // The old app's cut-off marker: UI, not post text.
        } else if (n.tagName === 'A' && /^https:\/\/t\.co\//.test(n.getAttribute('href') || '')) {
          // X cuts a long address short with an ellipsis; the t.co address behind it is whole.
          const shown = n.textContent;
          out += shown.endsWith('…') ? n.getAttribute('href') : shown;
        } else {
          out += textOf(n);
        }
      }
    }
    return out;
  }

  function toSizedImage(src) {
    const u = new URL(src);
    let ext = u.searchParams.get('format');
    if (!ext) {
      const m = u.pathname.match(/\.([a-zA-Z0-9]+)(?::[a-z]+)?$/);
      ext = m ? m[1].toLowerCase() : 'jpg';
      u.pathname = u.pathname.replace(/:[a-z]+$/, '');
    }
    u.searchParams.set('name', IMAGE_SIZE);
    return u.toString();
  }

  const MEDIA_IMG = 'img[src*="pbs.twimg.com/media/"]';

  // The photo link wraps its image, or lies over it as a sibling. Video posters don't count.
  function imageOfPhotoLink(link) {
    const img = link.querySelector(MEDIA_IMG) || link.parentElement.querySelector(MEDIA_IMG);
    return img && !img.closest('[data-media-press]') ? img : null;
  }

  function getOwnImages(article, tweetId) {
    const imgs = [
      ...article.querySelectorAll(`[data-testid="tweetPhoto"] ${MEDIA_IMG}`),
      ...Array.from(article.querySelectorAll('a[href*="/photo/"]'))
        .filter((a) => !tweetId || a.getAttribute('href').includes(`/status/${tweetId}/`))
        .map(imageOfPhotoLink)
        .filter(Boolean),
    ];
    const seen = new Set();
    const out = [];
    for (const img of imgs) {
      if (isInsideQuote(img, article)) continue;
      // In the signed-in layout a video's poster is a media image inside tweetPhoto too.
      if (img.closest('[data-media-press], [data-testid="videoPlayer"], [data-testid="videoComponent"]')) continue;
      const photoLink = img.closest('a[href*="/status/"]');
      if (photoLink && tweetId) {
        const m = photoLink.getAttribute('href').match(/\/status\/(\d+)/);
        if (m && m[1] !== tweetId) continue;
      }
      let key;
      try {
        key = new URL(img.src).pathname;
      } catch {
        continue;
      }
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(toSizedImage(img.src));
    }
    return out;
  }

  function readPost(article) {
    const tweetId = getTweetId(article);
    // Old app by test id; new app by its pre-wrap text box, which no name or handle carries.
    // Translated posts have no lang, so the language mark alone would miss them.
    const textEl = ownOf(article, '[data-testid="tweetText"], div[dir="auto"][lang], div[dir="auto"].whitespace-pre-wrap:not([aria-hidden])')[0];
    return {
      tweetId,
      text: textEl ? textOf(textEl).trim() : '',
      images: getOwnImages(article, tweetId),
      hasVideo: ownOf(article, '[data-testid="videoPlayer"], [data-testid="videoComponent"], video').length > 0,
      // A long post is cut in the timeline until it is opened.
      cutOff:
        ownOf(article, '[data-testid="tweet-text-show-more-link"]').length > 0 ||
        (textEl && textEl.querySelector('button') !== null),
    };
  }

  function fetchBlob(url) {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: 'GET',
        url,
        responseType: 'blob',
        onload: (res) => {
          if (res.status >= 200 && res.status < 300 && res.response) {
            resolve(res.response);
          } else {
            reject(new Error(`HTTP ${res.status} for ${url}`));
          }
        },
        onerror: () => reject(new Error(`Network error for ${url}`)),
      });
    });
  }

  // Browsers accept images on the clipboard as PNG only.
  async function toPng(blob) {
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext('2d').drawImage(bitmap, 0, 0);
    bitmap.close();
    return new Promise((resolve, reject) => {
      canvas.toBlob((png) => (png ? resolve(png) : reject(new Error('PNG encoding failed'))), 'image/png');
    });
  }

  function escapeHtml(s) {
    return s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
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
      }, DONE_MS * 2)
    );
  }

  // Text and image go on the clipboard together: a chat app takes the image, a text field takes
  // the text, a rich editor (Gmail, Docs, Word) takes both from the HTML.
  async function copyContent(btn) {
    if (btn.dataset.busy === '1') return;
    const article = btn.closest('article');
    const post = article && readPost(article);
    if (!post || (!post.text && !post.images.length)) return flash(btn, 'error', 'Nothing to copy');

    btn.dataset.busy = '1';
    try {
      const missing = [];
      if (post.cutOff) missing.push('the text is cut off: open the post for all of it');
      if (post.hasVideo) missing.push('a video cannot be copied');

      const items = {};
      if (post.text) items['text/plain'] = new Blob([post.text], { type: 'text/plain' });
      items['text/html'] = new Blob(
        [
          (post.text ? `<p>${escapeHtml(post.text).replace(/\n/g, '<br>')}</p>` : '') +
            post.images.map((url) => `<img src="${escapeHtml(url)}">`).join(''),
        ],
        { type: 'text/html' }
      );
      if (post.images.length) {
        try {
          items['image/png'] = await toPng(await fetchBlob(post.images[0]));
        } catch (err) {
          console.error('[X copy content]', err);
          missing.push('the image could not be copied');
        }
        if (post.images.length > 1) missing.push('only the first image is on the clipboard as a picture');
      }

      try {
        await navigator.clipboard.write([new ClipboardItem(items)]);
      } catch (err) {
        console.error('[X copy content]', err);
        if (!post.text) return flash(btn, 'error', 'Could not copy');
        await navigator.clipboard.writeText(post.text);
        missing.push('only the text was copied');
      }
      if (missing.length) flash(btn, 'warn', `Copied, but ${missing.join('; ')}`);
      else flash(btn, 'done', 'Copied');
    } catch (err) {
      console.error('[X copy content]', err);
      flash(btn, 'error', 'Could not copy');
    } finally {
      delete btn.dataset.busy;
    }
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
      copyContent(btn);
    });
    return slot;
  }

  function processArticle(article) {
    if (!article || !article.isConnected) return;
    const existing = article.querySelector(`[${SLOT_ATTR}]`);
    const grok = getGrokSlot(article);
    if (!grok || !getTweetId(article)) {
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

    // X re-renders the header at times; put the button back right before Grok.
    // x-copy-link-button's slot goes before this one.
    if (slot.nextElementSibling !== grok.slot) grok.slot.insertAdjacentElement('beforebegin', slot);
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
