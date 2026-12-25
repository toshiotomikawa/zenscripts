// ==UserScript==
// @name         x-screenshot-button
// @namespace    https://github.com/toshiotomikawa/zenscripts
// @version      1.6.1
// @description  Add a native-styled screenshot button in each post's header, in a Trending story's header and in a profile's header on X/Twitter, which saves a clean picture of the post, story or profile header in the current theme to Downloads and copies it.
// @author       toshiotomikawa
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0Ij48cmVjdCB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHJ4PSI1IiBmaWxsPSIjZmZmIi8+PGcgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMDAwIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PHBhdGggZD0iTTYuMTUgNi4xNUM3LjY4IDQuNzQgOS43NyA0IDEyIDRDMTYuNDggNCAyMCA3LjU2IDIwIDEyQzIwIDE2LjQ4IDE2LjQzIDIwIDExLjkgMjBDNy40NSAyMCA0IDE2LjY1IDQgMTIuMThDNCAxMS4wOSA0LjE5IDEwLjA5IDQuNTUgOS4xNSIvPjxwYXRoIGQ9Ik0xMC43NSA5TDE0LjUgMTJMMTAuNzUgMTUiLz48L2c+PC9zdmc+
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
// @grant        GM_xmlhttpRequest
// @connect      twimg.com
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
  // The longest wait for a picture or video that does not load.
  const MEDIA_WAIT_MS = 3000;
  // The renderer draws again, about 0.1 s apart, once for each picture, because Firefox can leave
  // pictures out of the first drawing. This many times is the most it needs to wait.
  const MAX_REDRAWS = 5;
  // Marks, while a picture is taken, what the underlay paints instead of the render.
  const UNDER_ATTR = 'data-x-screenshot-under';
  // Marks, while a picture is taken, the boxes as big as the post, whose colour stays out of it.
  const WASH_ATTR = 'data-x-screenshot-wash';
  // Marks, while a picture is taken, a one-line box inside a line and the boxes in it, whose widths follow their text there.
  const FIT_ATTR = 'data-x-screenshot-fit';
  // Marks the button in a Trending story's header, which pictures the story instead of a post.
  const TRENDING_ATTR = 'data-x-screenshot-trending';
  // Marks the button in a profile's header, which pictures that header.
  const PROFILE_ATTR = 'data-x-screenshot-profile';
  const FLOW_ATTR = 'data-x-screenshot-flow';
  const MARGIN_ATTR = 'data-x-screenshot-margin';
  const TRENDING_PATH = /^\/i\/trending\/(\d+)/;
  const BLANK_PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  // The styles that change how a post looks. Copying every computed style made the page stutter.
  const STYLE_PROPS = (
    'display position top right bottom left z-index box-sizing width height min-width min-height max-width max-height ' +
    'margin-top margin-right margin-bottom margin-left padding-top padding-right padding-bottom padding-left ' +
    'flex-direction flex-wrap flex-grow flex-shrink flex-basis align-items align-self align-content justify-content ' +
    'justify-items order row-gap column-gap grid-template-columns grid-template-rows grid-column grid-row overflow-x ' +
    'overflow-y float clear vertical-align color background-color background-image background-size background-position ' +
    'background-repeat background-clip opacity visibility box-shadow ' +
    'border-top-width border-right-width border-bottom-width border-left-width ' +
    'border-top-style border-right-style border-bottom-style border-left-style ' +
    'border-top-color border-right-color border-bottom-color border-left-color ' +
    'border-top-left-radius border-top-right-radius border-bottom-left-radius border-bottom-right-radius ' +
    'font-family font-size font-weight font-style font-feature-settings font-variant-numeric line-height letter-spacing ' +
    'text-align text-indent text-shadow text-decoration-line text-decoration-color text-transform text-overflow ' +
    'white-space word-break overflow-wrap -webkit-line-clamp -webkit-box-orient -webkit-text-fill-color object-fit ' +
    'object-position transform transform-origin fill stroke stroke-width direction unicode-bidi aspect-ratio clip-path ' +
    'mask-image mask-size mask-position mask-repeat filter mix-blend-mode isolation clip translate scale rotate'
  ).split(' ');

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
    button[data-testid="${BTN_TESTID}"]:not([${TRENDING_ATTR}]):not([${PROFILE_ATTR}]):hover div[dir="ltr"],
    button[data-testid="${BTN_TESTID}"]:not([${TRENDING_ATTR}]):not([${PROFILE_ATTR}]):focus-visible div[dir="ltr"],
    button[data-testid="${BTN_TESTID}"]:not([${TRENDING_ATTR}]):not([${PROFILE_ATTR}]):hover svg,
    button[data-testid="${BTN_TESTID}"]:not([${TRENDING_ATTR}]):not([${PROFILE_ATTR}]):focus-visible svg {
      color: rgb(29, 155, 240) !important;
    }
    button[data-testid="${BTN_TESTID}"]:not([${TRENDING_ATTR}]):not([${PROFILE_ATTR}]):hover [${CIRCLE_ATTR}],
    button[data-testid="${BTN_TESTID}"]:not([${TRENDING_ATTR}]):not([${PROFILE_ATTR}]):focus-visible [${CIRCLE_ATTR}] {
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
    const links = article.querySelectorAll('a[href*="/status/"]');
    for (const a of links) {
      if (!a.querySelector('time') || isInsideQuote(a, article)) continue;
      const m = a.getAttribute('href').match(/^\/([^/]+)\/status\/(\d+)/);
      if (m) return { username: m[1], tweetId: m[2] };
    }
    // The new app has no time element: its timestamp link is the exact status address.
    for (const a of links) {
      if (isInsideQuote(a, article)) continue;
      const m = a.getAttribute('href').match(/^\/([^/]+)\/status\/(\d+)$/);
      if (m) return { username: m[1], tweetId: m[2] };
    }
    return null;
  }

  // Header anchor: Grok's slot when present, otherwise More (timeline posts in the new app
  // put Grok in the action bar instead). Matched by icon/test-id rather than label, so both
  // work in every language. Our own buttons sit before the anchor and carry HEADER_SLOT_ATTR.
  function getHeaderSlots(article) {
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
    return btn && btn.querySelector('svg') ? { slot, btn, moreSlot } : { slot: moreSlot, btn: caret, moreSlot };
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

  // An article's own page shows the article as the post: a cover, a title (the post's only h1) and a
  // short line with its reading time, then the whole text. Found by structure, so it works in every
  // language. Returns the title and the last line of that heading block, or null for any other post.
  function getArticleHead(article) {
    const title = [...article.querySelectorAll('h1')].find((h) => !isInsideQuote(h, article));
    if (!title) return null;
    const next = title.nextElementSibling;
    // The line under the title is one short line; without it, the next box is the text itself.
    const height = next ? next.getBoundingClientRect().height : 0;
    const line = height > 0 && height <= parseFloat(getComputedStyle(next).fontSize) * 3 && next.textContent.trim();
    return { title, last: line ? next : title };
  }

  // The "ALT" badge over a picture is a button of its own.
  function isAltBadge(node) {
    return node.tagName === 'BUTTON' && node.textContent.trim().toUpperCase() === 'ALT';
  }

  // The header's Follow button, and Following once it is clicked. X names its test id after the
  // author's id, so only the ending is matched, which works in every language. The new app has
  // no test id and labels the button with the author's handle in its own wording (Follow,
  // Follow back, Unfollow, translations), so getHiddenNodes matches the handle itself.
  const FOLLOW_SELECTOR = 'button[data-testid$="-follow"], button[data-testid$="-unfollow"]';
  // The prompt can sit beside the two thumbs or beside their wrapper.
  GM_addStyle('article [data-x-translation-rating] { display: none !important; }');

  function translationRatings(article) {
    const rows = new Set();
    const text = document.createTreeWalker(article, NodeFilter.SHOW_TEXT);
    for (let node; (node = text.nextNode()); ) {
      const label = node.data.trim();
      const known = /^(?:Rate this translation|Avalie (?:esta|essa|a) tradução):?$/i.test(label);
      if (!known && !label.endsWith(':')) continue;
      for (let row = node.parentElement; row && row !== article; row = row.parentElement) {
        if (row.textContent.trim() !== label) break;
        const buttons = row.querySelectorAll('button');
        if (buttons.length < 2) continue;
        const icon = known ? 'svg' : 'svg[data-icon*="thumb"], use[href*="thumb"]';
        if (buttons.length === 2 && [...buttons].every((b) => b.querySelector(icon))) rows.add(row);
        break;
      }
    }
    return rows;
  }

  // The new app's timeline posts have a Grok button among the action bar's buttons.
  const BAR_GROK_SELECTOR = '[role="group"]:has([data-testid="reply"]) button:has(svg[data-icon="icon-logo-grok"]), div:has(> [data-engagement-action="reply"]) button:has(svg[data-icon="icon-logo-grok"])';

  // What does not belong in the picture: the header's buttons, the "Show translation" row, the
  // Grok and download buttons in the action bar, everything below that bar (the reply sorting,
  // the last border) and the ALT badges. The bar itself stays, for its counts. An article ends
  // under its title block: the text below it, and the bar, stay out.
  function getHiddenNodes(article) {
    const hidden = new Set(
      article.querySelectorAll(`[${HEADER_SLOT_ATTR}], [data-x-img-dl-slot], [data-x-vid-dl-slot], ${FOLLOW_SELECTOR}, ${BAR_GROK_SELECTOR}`)
    );
    for (const row of translationRatings(article)) hidden.add(row);
    // New app: the Follow button by the author's handle in its label, whatever the wording.
    // The handle must end there: another account whose name starts with it is not this author.
    const meta = getPostMeta(article);
    if (meta && /^[A-Za-z0-9_]+$/.test(meta.username)) {
      const handle = new RegExp('@' + meta.username + '([^A-Za-z0-9_]|$)');
      for (const b of article.querySelectorAll('button[aria-label*="@"]')) {
        if (!isInsideQuote(b, article) && handle.test(b.getAttribute('aria-label') || '')) hidden.add(b);
      }
    }
    // New app: the unexpanded "Show translation" row under the author line (a Grok icon span and
    // a button, 2 children; an expanded translation adds a "Translated from ..." span between them).
    for (const svg of article.querySelectorAll('svg[data-icon="icon-logo-grok"]')) {
      if (svg.closest('button')) continue;
      const icon = svg.parentElement;
      const box = icon && icon.tagName === 'SPAN' ? icon.parentElement : null;
      if (
        !box ||
        box.children.length !== 2 ||
        box.firstElementChild !== icon ||
        box.lastElementChild.tagName !== 'BUTTON'
      ) {
        continue;
      }
      const row = box.parentElement;
      const hasGear = row && row.querySelector(':scope > button svg[data-icon="icon-settings"]');
      if (hasGear) hidden.add(row);
    }
    // New app: while the like animation plays, the filled heart stays at opacity 0 behind the
    // outline heart and Lottie burst; skip those temporary siblings and reveal the filled heart
    // in onCloneEachNode so captures right after liking still show it.
    for (const heart of article.querySelectorAll('[data-engagement-icon] svg[data-icon="icon-heart-fill"]')) {
      for (const sibling of heart.parentElement.children) {
        if (sibling !== heart) hidden.add(sibling);
      }
    }
    const header = getHeaderSlots(article);
    if (header) {
      hidden.add(header.slot);
      hidden.add(header.moreSlot);
    }
    const head = getArticleHead(article);
    for (let node = head ? head.last : getActionBar(article); node && node !== article; node = node.parentElement) {
      for (let next = node.nextElementSibling; next; next = next.nextElementSibling) hidden.add(next);
    }
    return hidden;
  }

  // Where the post's buttons end, from the post's top. The picture ends there: under a post on its own
  // page, X keeps the room of what is left out and draws a line after it. An article ends under
  // its reading time.
  function buttonsEnd(article, hidden) {
    const head = getArticleHead(article);
    if (head) return head.last.getBoundingClientRect().bottom - article.getBoundingClientRect().top;
    const bar = getActionBar(article);
    const parts = bar ? [...bar.querySelectorAll('button, a, svg')].filter((node) => !isHidden(node, hidden, article)) : [];
    const box = article.getBoundingClientRect();
    return parts.length ? Math.max(...parts.map((node) => node.getBoundingClientRect().bottom)) - box.top : box.height;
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
    // No global such as Math inside the loop: a userscript manager makes each lookup slow enough
    // to freeze the page for seconds.
    const differs = (value, base) => value - base > EMPTY_TOLERANCE || base - value > EMPTY_TOLERANCE;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        if (
          differs(data[i], br) ||
          differs(data[i + 1], bg) ||
          differs(data[i + 2], bb) ||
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

  // A picture's bytes. The page's own request is quick, since it uses the browser's cache; when the
  // page cannot have the picture, Tampermonkey asks for it, which no page policy or add-on can block.
  function pageBlob(url) {
    return new Promise((resolve) => {
      const request = new XMLHttpRequest();
      const fail = () => resolve(null);
      try {
        request.open('GET', url);
      } catch (err) {
        return fail();
      }
      request.responseType = 'blob';
      request.timeout = MEDIA_WAIT_MS;
      request.onload = () => (request.status === 200 && request.response?.size ? resolve(request.response) : fail());
      request.onerror = request.ontimeout = fail;
      request.send();
    });
  }

  function managerBlob(url) {
    return new Promise((resolve) => {
      const fail = () => resolve(null);
      try {
        GM_xmlhttpRequest({
          method: 'GET',
          url,
          responseType: 'blob',
          timeout: MEDIA_WAIT_MS,
          onload: (res) => (res.status === 200 && res.response?.size ? resolve(res.response) : fail()),
          onerror: fail,
          ontimeout: fail,
        });
      } catch (err) {
        fail();
      }
    });
  }

  function dataUrlOf(blob) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  }

  // A picture that really decodes, as a data URL and a drawable image, or null. A request can succeed
  // and still bring back nothing the browser can draw, so a picture counts only once it decodes.
  async function loadPicture(url) {
    for (const [route, get] of [['page', pageBlob], ['manager', managerBlob]]) {
      const blob = await get(url);
      const dataUrl = blob && (await dataUrlOf(blob));
      if (!dataUrl) continue;
      const image = new Image();
      image.src = dataUrl;
      try {
        await image.decode();
      } catch (err) {
        continue;
      }
      return { dataUrl, image, route };
    }
    return null;
  }

  function isHidden(node, hidden, article) {
    for (; node && node !== article; node = node.parentElement) {
      if (hidden.has(node) || isAltBadge(node)) return true;
    }
    return false;
  }

  // The boxes that clip a picture on screen (its own and every ancestor that hides overflow), with
  // their rounded corners, from the picture outwards.
  function clipBoxes(img, article) {
    const boxes = [];
    for (let node = img; node && node !== article.parentElement; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (node !== img && style.overflowX === 'visible') continue;
      const rect = node.getBoundingClientRect();
      const corner = style.borderTopLeftRadius;
      const radius = corner.endsWith('%') ? (parseFloat(corner) / 100) * rect.width : parseFloat(corner) || 0;
      // An ancestor clips at its padding edge, inside its border: a profile's picture sits in a ring.
      const [top, right, bottom, left] = ['Top', 'Right', 'Bottom', 'Left'].map((side) =>
        node === img ? 0 : parseFloat(style[`border${side}Width`]) || 0
      );
      boxes.push({
        rect: { left: rect.left + left, top: rect.top + top, width: rect.width - left - right, height: rect.height - top - bottom },
        radius: Math.max(0, radius - top),
      });
    }
    return boxes;
  }

  // Where a picture of natural size w x h lands in a box, for a CSS object-fit or background-size
  // value and a position such as "50% 50%".
  function fitPicture(box, w, h, fit, position) {
    let [dw, dh] = [w, h];
    if (!w || !h || fit === 'fill') {
      [dw, dh] = [box.width, box.height];
    } else if (fit === 'cover' || fit === 'contain' || fit === 'scale-down') {
      let k = (fit === 'cover' ? Math.max : Math.min)(box.width / w, box.height / h);
      if (fit === 'scale-down') k = Math.min(k, 1);
      [dw, dh] = [w * k, h * k];
    } else if (fit && fit !== 'none') {
      const [sw, sh = 'auto'] = fit.split(' ');
      const size = (v, full) => (v === 'auto' ? null : v.endsWith('%') ? (parseFloat(v) / 100) * full : parseFloat(v));
      const fw = size(sw, box.width);
      const fh = size(sh, box.height);
      dw = fw ?? (fh === null ? w : (w * fh) / h);
      dh = fh ?? (fw === null ? h : (h * fw) / w);
    }
    const [px, py = '50%'] = (position || '50% 50%').split(' ');
    const place = (v, free) => (v.endsWith('%') ? (parseFloat(v) / 100) * free : parseFloat(v) || 0);
    return { x: box.left + place(px, box.width - dw), y: box.top + place(py, box.height - dh), width: dw, height: dh };
  }

  // The filters and opacity the page gives a node, its own and its ancestors', up to the post.
  function looks(node, article, scale) {
    const filters = [];
    let opacity = 1;
    for (; node && node !== article.parentElement; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.filter && style.filter !== 'none') filters.unshift(style.filter);
      opacity *= parseFloat(style.opacity);
    }
    // Lengths such as a blur's radius grow with the drawing.
    const filter = filters.join(' ').replace(/(-?[\d.]+)px/g, (m, n) => `${n * scale}px`) || 'none';
    return { filter, opacity };
  }

  const isClear = (color) => color === 'transparent' || /^rgba\(.*,\s*0\)$/.test(color);
  const firstLayer = (value) => value.split(',')[0].trim();

  // A colour over the whole post, such as X's tint under the pointer, stays out of the picture, so
  // the post sits on the same page colour as the space around it.
  function markWashes(article) {
    const { width, height } = article.getBoundingClientRect();
    for (const node of [article, ...article.querySelectorAll('*')]) {
      const box = node.getBoundingClientRect();
      if (box.width >= width - 1 && box.height >= height - 1) node.setAttribute(WASH_ATTR, '');
    }
  }

  // What paints under the post's pictures, in the page's painting order: each picture and video
  // still, and every background colour that paints before one and overlaps it. Each element is
  // tagged, so its copy in the render can leave that part out; whatever paints after a picture
  // (play buttons, labels, warnings) stays in the render, on top. Every place is measured here, at
  // once and relative to the post, so scrolling while pictures load cannot move them.
  function underlayItems(article, hidden, scale) {
    const origin = article.getBoundingClientRect();
    const local = (rect) => ({
      left: rect.left - origin.left,
      top: rect.top - origin.top,
      width: rect.width,
      height: rect.height,
    });
    const nodes = [article, ...article.querySelectorAll('*')].filter(
      (node) => node.tagName !== 'VIDEO' && !isHidden(node, hidden, article)
    );
    const items = [];
    const pictures = [];
    for (const node of nodes) {
      const style = getComputedStyle(node);
      let item = null;
      if (node.tagName === 'IMG') {
        const url = node.currentSrc || node.src;
        if (url) item = { url, fit: style.objectFit, position: style.objectPosition };
      } else if (node.tagName === 'CANVAS') {
        item = { still: node, fit: style.objectFit, position: style.objectPosition };
      } else {
        const url = /url\("?(.*?)"?\)/.exec(style.backgroundImage)?.[1];
        if (url) item = { url, fit: firstLayer(style.backgroundSize), position: firstLayer(style.backgroundPosition) };
      }
      if (!item || style.visibility === 'hidden') continue;
      const look = looks(node, article, scale);
      if (look.opacity > 0) pictures.push({ node, rect: node.getBoundingClientRect(), item: { ...item, ...look, node } });
    }
    const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    for (const node of nodes) {
      const { backgroundColor: color, visibility } = getComputedStyle(node);
      const rect = node.getBoundingClientRect();
      const under =
        visibility !== 'hidden' &&
        !isClear(color) &&
        !node.hasAttribute(WASH_ATTR) &&
        pictures.some(
          (p) =>
            (p.node === node || node.compareDocumentPosition(p.node) & Node.DOCUMENT_POSITION_FOLLOWING) &&
            overlaps(rect, p.rect)
        );
      const own = pictures.find((p) => p.node === node);
      if (under || own) {
        const place = {
          box: local(rect),
          clips: clipBoxes(node, article).map(({ rect: clip, radius }) => ({ rect: local(clip), radius })),
        };
        if (under) items.push({ color, ...looks(node, article, scale), ...place });
        if (own) items.push({ ...own.item, ...place });
        node.setAttribute(UNDER_ATTR, '');
      }
    }
    return items;
  }

  // Draws the underlay, each part clipped and filtered as on screen. Returns how many pictures could
  // not be loaded.
  async function drawUnderlay(ctx, items, scale, picture) {
    const at = (x, y) => [x * scale, y * scale];
    const loads = items.map((item) => (item.url ? picture(item.url) : null));
    const failed = new Set();
    for (const [i, item] of items.entries()) {
      const pic = item.still || (item.url && (await loads[i])?.image);
      if (item.url && !pic) {
        failed.add(item.url);
        continue;
      }
      ctx.save();
      for (const { rect, radius } of item.clips) {
        const [x, y] = at(rect.left, rect.top);
        ctx.beginPath();
        ctx.roundRect(x, y, rect.width * scale, rect.height * scale, radius * scale);
        ctx.clip();
      }
      ctx.filter = item.filter;
      ctx.globalAlpha = Math.min(1, item.opacity);
      const { box } = item;
      if (item.color) {
        ctx.fillStyle = item.color;
        const [x, y] = at(box.left, box.top);
        ctx.fillRect(x, y, box.width * scale, box.height * scale);
      } else {
        const w = pic.naturalWidth ?? pic.width;
        const h = pic.naturalHeight ?? pic.height;
        const place = fitPicture(box, w, h, item.fit, item.position);
        const [x, y] = at(place.x, place.y);
        ctx.drawImage(pic, x, y, place.width * scale, place.height * scale);
      }
      ctx.restore();
    }
    return failed.size;
  }

  // The frame a video shows, or null when the video's site forbids copying it.
  function frameOf(video) {
    const frame = document.createElement('canvas');
    frame.width = video.videoWidth;
    frame.height = video.videoHeight;
    const ctx = frame.getContext('2d');
    ctx.drawImage(video, 0, 0);
    try {
      ctx.getImageData(0, 0, 1, 1); // throws if the copy is forbidden
      return frame;
    } catch (err) {
      return null;
    }
  }

  // The same frame from a copy of the video's file that may be read, or null. X's GIFs are plain files
  // from another site, which the page can show but not copy.
  async function frameFromFile(url, time) {
    if (!url.startsWith('https:')) return null;
    const blob = (await pageBlob(url)) || (await managerBlob(url));
    if (!blob) return null;
    const copy = document.createElement('video');
    copy.muted = true;
    copy.preload = 'auto';
    const next = (name) =>
      new Promise((resolve) => {
        copy.addEventListener(name, () => resolve(true), { once: true });
        copy.addEventListener('error', () => resolve(false), { once: true });
        setTimeout(() => resolve(false), MEDIA_WAIT_MS);
      });
    const source = URL.createObjectURL(blob);
    try {
      const loaded = next('loadeddata');
      copy.src = source;
      if (!(await loaded)) return null;
      if (time) {
        const sought = next('seeked');
        copy.currentTime = time;
        if (!(await sought)) return null;
      }
      return frameOf(copy);
    } finally {
      URL.revokeObjectURL(source);
    }
  }

  // A still of a video: its current frame, else its poster.
  async function videoStill(video) {
    if (video.readyState >= 2) {
      const frame = frameOf(video) || (await frameFromFile(video.currentSrc, video.currentTime));
      if (frame) return frame;
    }
    if (!video.poster) return null;
    const poster = new Image();
    poster.src = video.poster;
    return poster;
  }

  // The renderer hangs on X's streamed videos, so a still takes each one's place while it works.
  // Returns the function that puts the videos back.
  async function standInForVideos(article, hidden) {
    const undo = [];
    const videos = [...article.querySelectorAll('video')].filter((video) => !hidden || !isHidden(video, hidden, article));
    // Every video's time is read now, before any wait.
    const stills = await Promise.all(videos.map(videoStill));
    for (const [i, video] of videos.entries()) {
      const still = stills[i];
      if (!still) continue;
      const display = video.style.display;
      still.className = video.className;
      still.style.cssText = video.style.cssText;
      still.style.objectFit = getComputedStyle(video).objectFit;
      video.after(still);
      video.style.display = 'none';
      undo.push(() => {
        still.remove();
        video.style.display = display;
      });
    }
    return () => undo.forEach((fn) => fn());
  }

  // The picture can draw text a hair wider than the page does (a font add-on, say): whatever fits on
  // screen must not wrap or be cut in the picture. Returns the function that undoes this.
  function keepTextWhole(article, hidden) {
    const loose = [];
    // Everything is measured before anything changes.
    for (const el of article.querySelectorAll('*')) {
      // Skips what the picture leaves out, inline text, empty boxes and what the screen already cuts.
      if (isHidden(el, hidden, article)) continue;
      if (!el.clientHeight || !el.textContent.trim()) continue;
      const style = getComputedStyle(el);
      // Tall letters overflow a line by a pixel or so; a cut line overflows by far more.
      const spare = parseFloat(style.fontSize) / 2;
      if (el.scrollWidth > el.clientWidth || el.scrollHeight - el.clientHeight > spare) continue;
      const oneLine = el.clientHeight < parseFloat(style.fontSize) * 2;
      // Text that keeps its spaces (a post's body, and the mentions inside it) keeps them; only wrapping stops.
      const nowrap = /^(pre|pre-wrap|break-spaces)$/.test(style.whiteSpace) ? 'pre' : 'nowrap';
      // A rounded box keeps clipping, or its corners would be lost.
      const clips = /hidden|clip/.test(style.overflowX) && style.borderTopLeftRadius === '0px';
      const fit = oneLine && style.display.startsWith('inline');
      if (oneLine || clips) loose.push({ el, oneLine, nowrap, fit, clips, css: el.getAttribute('style') });
    }
    for (const { el, oneLine, nowrap, fit, clips } of loose) {
      if (oneLine) el.style.setProperty('white-space', nowrap, 'important');
      // The boxes with text inside it are pinned to their screen widths too; a picture's box keeps its size.
      if (fit) for (const node of [el, ...el.querySelectorAll('*')]) if (node.textContent.trim()) node.setAttribute(FIT_ATTR, '');
      if (clips) {
        el.style.setProperty('overflow', 'visible', 'important');
        el.style.setProperty('text-overflow', 'clip', 'important');
      }
    }
    return () => {
      for (const node of article.querySelectorAll(`[${FIT_ATTR}]`)) node.removeAttribute(FIT_ATTR);
      for (const { el, css } of loose) {
        if (css === null) el.removeAttribute('style');
        else el.setAttribute('style', css);
      }
    };
  }

  // Hides nodes on the page while measuring and cloning, so removing a block row
  // such as "Show translation" shifts the underlay pictures along with the text and closes its gap.
  function hideNodes(nodes) {
    const saved = [];
    for (const node of nodes) {
      saved.push([node, node.getAttribute('style')]);
      node.style.setProperty('display', 'none', 'important');
    }
    return () => {
      for (const [node, css] of saved) {
        if (css === null) node.removeAttribute('style');
        else node.setAttribute('style', css);
      }
    };
  }

  // Loads the pictures X has not loaded yet, without waiting for ever.
  function loadImages(article, hidden) {
    const loads = Array.from(article.querySelectorAll('img'), (img) => {
      if (hidden && isHidden(img, hidden, article)) return;
      img.loading = 'eager';
      return img.decode().catch(() => {});
    });
    return Promise.race([Promise.all(loads), new Promise((resolve) => setTimeout(resolve, MEDIA_WAIT_MS))]);
  }

  // A Trending story (a "Today's News" item) is not a post: its header bar and its text are two boxes of
  // one column. Found by address and structure, so it works in every language.
  function getTrendingStory() {
    const id = TRENDING_PATH.exec(location.pathname)?.[1];
    const title = id && document.querySelector('[data-top-chrome] ~ div > h1');
    const header = title && title.parentElement.parentElement.querySelector(':scope > [data-top-chrome]');
    return header ? { id, header, story: title.parentElement, title } : null;
  }

  // The summary is the story's last box in the headline's colour. What follows it, the grey note above
  // all, is left out of the picture.
  function afterSummary({ story, title }) {
    const color = getComputedStyle(title).color;
    const boxes = [...story.children];
    const summary = boxes.findLastIndex((el) => getComputedStyle(el).color === color);
    return new Set(boxes.slice(summary + 1));
  }

  // The header of a profile page: banner, avatar, name, bio and counts, in one column with the buttons, tabs and
  // posts. Found by the profile's own links, so it works in every language.
  function getProfile() {
    const handle = location.pathname.split('/')[1];
    if (!/^\w{1,15}$/.test(handle)) return null;
    const main = document.querySelector('main');
    const link = (page) => main?.querySelector(`a[href="/${handle}/${page}" i]`);
    const avatar = link('photo');
    const following = link('following');
    if (!avatar || !following) return null;
    // The row of counts ends the picture.
    let counts = following;
    while (counts !== main && !counts.querySelector('a[href$="followers" i]')) counts = counts.parentElement;
    if (counts === main) return null;
    let header = avatar;
    while (!header.contains(counts)) header = header.parentElement;
    // The banner sits before the header's box, and both are in the node the picture is taken of.
    while (header.parentElement !== main && !header.previousElementSibling) header = header.parentElement;
    // The button goes among the header's own: More on another account, Edit profile on the viewer's.
    const anchor = header.querySelector(
      'button[data-slot="xds-menu-trigger"], [data-testid="userActions"], [data-testid="editProfileButton"]'
    );
    let group = anchor;
    while (group && !group.parentElement.contains(avatar)) group = group.parentElement;
    return { handle: following.getAttribute('href').split('/')[1], node: header.parentElement, counts, anchor, group };
  }

  // What a profile picture leaves out from among what it keeps, closing its room: the "Get verified" pill (as
  // x-hide-get-verified-button finds it) and the "Show translation" row over a bio in another language.
  const PROFILE_CLOSE_SELECTOR =
    'a[href^="/i/premium_sign_up"], a[href^="/i/verified-choose"], ' +
    'div:has(> span:first-child > svg[data-icon="icon-logo-grok"]):has(> button:nth-child(2):last-child)';

  // What the profile picture leaves out: the header's buttons, the above, and everything after the counts
  // ("Followed by", the buttons under it, the tabs and the posts).
  function profileHidden({ node, counts, group }) {
    const hidden = new Set(node.querySelectorAll(PROFILE_CLOSE_SELECTOR));
    // X may have redrawn the header without its buttons since ours was added.
    if (group) hidden.add(group);
    for (let el = counts; el !== node; el = el.parentElement) {
      for (let next = el.nextElementSibling; next; next = next.nextElementSibling) hidden.add(next);
    }
    return hidden;
  }

  // The picture ends under the counts, with the same space below them as beside them.
  function profileEnd({ node, counts }) {
    const row = counts.getBoundingClientRect();
    const box = node.getBoundingClientRect();
    return row.bottom - box.top + (row.left - box.left);
  }

  // The renderer reads the default styles of an about:blank iframe, which Firefox still has in quirks
  // mode, so a real margin of 0 on a heading or a paragraph looks like the default there and is not
  // copied: the picture then gives it a margin and pushes the text down. These tags carry their margins
  // to the clone in an attribute (the library clears part of a clone's inline style).
  const MARGIN_TAGS = 'p, ul, ol, dl, dd, blockquote, pre, h1, h2, h3, h4, h5, h6, figure, hr, fieldset, address';

  function markMargins(root) {
    for (const el of root.querySelectorAll(MARGIN_TAGS)) {
      const style = getComputedStyle(el);
      el.setAttribute(MARGIN_ATTR, `${style.marginTop} ${style.marginRight} ${style.marginBottom} ${style.marginLeft}`);
    }
  }

  // One box of the page drawn without what is hidden in it, cut where `end` says: a post, or a box of
  // a Trending story, or a profile's header. With `flow`, its text boxes grow when the render wraps a line more
  // than the screen. With `cut`, the box goes on below `end` with what the picture leaves out.
  async function drawPart({ node: article, hidden: findHidden, end: findEnd, flow, cut }, background, scale, picture, report) {
    const hidden = findHidden();
    const headOnly = cut || (article.tagName === 'ARTICLE' && getArticleHead(article));
    const restoreVideos = await standInForVideos(article, headOnly && hidden);
    let restoreHidden = () => {};
    let restoreText = () => {};
    let items = [];
    let end;
    try {
      await loadImages(article, headOnly && hidden);
      // Hidden on the page itself during the capture, so what stays closes up around them.
      restoreHidden = hideNodes(
        [...hidden].filter(
          (n) =>
            n.matches(BAR_GROK_SELECTOR) ||
            (cut && n.matches(PROFILE_CLOSE_SELECTOR)) ||
            n.querySelector(':scope > button svg[data-icon="icon-settings"]')
        )
      );
      restoreText = keepTextWhole(article, hidden);
      markMargins(article);
      if (flow) for (const box of article.children) box.setAttribute(FLOW_ATTR, '');
      // Pictures are drawn straight onto the canvas, under a render of the post without them:
      // some Firefox setups leave pictures blank inside the renderer's drawing.
      markWashes(article);
      items = underlayItems(article, hidden, scale);
      end = findEnd?.(hidden);
      // Room below for the lines the render may add; the picture is trimmed to what is drawn.
      const box = article.getBoundingClientRect();
      const height = headOnly && end > 0 ? Math.ceil(end) : box.height * (flow ? 1.5 : 1);
      // createContext waits for all media before filtering. Size an empty shell for an article
      // header, then render the original with its body filtered out.
      const context = await modernScreenshot.createContext(headOnly ? article.cloneNode(false) : article, {
        autoDestruct: true,
        scale,
        ...(headOnly ? { width: box.width, height } : flow && { height }),
        timeout: MEDIA_WAIT_MS,
        fetchFn: (url) => picture(url).then((pic) => (pic ? pic.dataUrl : false)),
        // Copying only the styles that show keeps it quick.
        includeStyleProperties: STYLE_PROPS,
        filter: (node) =>
          node.nodeType !== Node.ELEMENT_NODE ||
          !(node.tagName === 'VIDEO' || hidden.has(node) || isAltBadge(node)),
        // The underlay holds the pictures and the backgrounds under them, so the render leaves them out.
        // Pictures keep their place; a canvas arrives here as a picture too.
        onCloneEachNode: (clone) => {
          if (clone.nodeType !== Node.ELEMENT_NODE) return;
          if (clone.tagName === 'IMG') {
            clone.removeAttribute('srcset');
            clone.src = BLANK_PIXEL;
            clone.style.setProperty('visibility', 'hidden', 'important');
          } else if (clone.hasAttribute(UNDER_ATTR)) {
            clone.style.setProperty('background-image', 'none', 'important');
            clone.style.setProperty('background-color', 'transparent', 'important');
          }
          if (clone.hasAttribute(WASH_ATTR)) clone.style.setProperty('background-color', 'transparent', 'important');
          // The text can come out a hair wider than on screen; its box widens with it instead of wrapping it.
          if (clone.hasAttribute(FIT_ATTR)) clone.style.setProperty('width', 'auto', 'important');
          if (clone.hasAttribute(FLOW_ATTR)) clone.style.setProperty('height', 'auto', 'important');
          if (clone.hasAttribute(MARGIN_ATTR)) clone.style.setProperty('margin', clone.getAttribute(MARGIN_ATTR), 'important');
          // The Trending button keeps its room, unseen, so the icons beside it stay where they are.
          if (clone.hasAttribute(TRENDING_ATTR)) clone.style.setProperty('opacity', '0', 'important');
          // X keeps the filled heart at opacity 0 during its ~1.4 s like animation; show it immediately.
          if (clone.tagName.toLowerCase() === 'svg' && clone.getAttribute('data-icon') === 'icon-heart-fill') {
            clone.style.setProperty('opacity', '1', 'important');
          }
          // X's stylesheet takes the underline and the link colour off its links. The copied styles skip what equals a link
          // without an address, so the renderer's browser would give every such link its own underline and link colour,
          // names and handles included. A skipped value is what the link inherits, so it is set to that.
          if (clone.tagName === 'A') {
            if (!clone.style.getPropertyValue('text-decoration-line')) clone.style.setProperty('text-decoration-line', 'none', 'important');
            if (!clone.style.getPropertyValue('color')) clone.style.setProperty('color', 'inherit', 'important');
          }
        },
        onCreateForeignObjectSvg: () => {
          context.drawImageCount = Math.min(context.drawImageCount, MAX_REDRAWS);
        },
      });
      if (headOnly) context.node = article;
      const [page, [under, lost]] = await Promise.all([
        modernScreenshot.domToCanvas(context),
        (async () => {
          const under = document.createElement('canvas');
          // Sized as the renderer sizes its canvas, so neither is stretched to fit the other.
          under.width = Math.floor(box.width * scale);
          under.height = Math.floor(height * scale);
          const ctx = under.getContext('2d');
          ctx.fillStyle = background;
          ctx.fillRect(0, 0, under.width, under.height);
          return [under, await drawUnderlay(ctx, items, scale, picture)];
        })(),
      ]);
      const ctx = under.getContext('2d');
      ctx.drawImage(page, 0, 0, under.width, under.height);
      ctx.fillStyle = background;
      if (end !== undefined) ctx.fillRect(0, Math.ceil(end * scale), under.width, under.height);
      report.missing += lost;
      return under;
    } finally {
      article.removeAttribute(UNDER_ATTR);
      for (const node of article.querySelectorAll(`[${UNDER_ATTR}]`)) node.removeAttribute(UNDER_ATTR);
      article.removeAttribute(WASH_ATTR);
      for (const node of article.querySelectorAll(`[${WASH_ATTR}]`)) node.removeAttribute(WASH_ATTR);
      for (const box of article.children) box.removeAttribute(FLOW_ATTR);
      for (const node of article.querySelectorAll(`[${MARGIN_ATTR}]`)) node.removeAttribute(MARGIN_ATTR);
      restoreText();
      restoreHidden();
      restoreVideos();
    }
  }

  // A picture of the parts, one under the other, in the page's own theme, with the same space on every side.
  async function renderShot(parts, report) {
    // Let the button show it is busy before the heavy work starts.
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
    const background = getComputedStyle(document.body).backgroundColor;
    const scale = Math.max(2, window.devicePixelRatio || 1);
    // Each picture is loaded once.
    const loaded = new Map();
    const picture = (url) => {
      if (!loaded.has(url)) loaded.set(url, loadPicture(url));
      return loaded.get(url);
    };

    const drawn = [];
    for (const part of parts) drawn.push(await drawPart(part, background, scale, picture, report));
    const shot = document.createElement('canvas');
    shot.width = Math.max(...drawn.map((canvas) => canvas.width));
    shot.height = drawn.reduce((sum, canvas) => sum + canvas.height, 0);
    const stack = shot.getContext('2d');
    stack.fillStyle = background;
    stack.fillRect(0, 0, shot.width, shot.height);
    let y = 0;
    for (const canvas of drawn) {
      stack.drawImage(canvas, 0, y);
      y += canvas.height;
    }

    const toPng = (canvas) =>
      new Promise((resolve, reject) => {
        canvas.toBlob((png) => (png ? resolve(png) : reject(new Error('PNG encoding failed'))), 'image/png');
      });
    // A profile's header keeps its own frame: the banner reaches the edges.
    if (parts[0].flush) return toPng(shot);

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
    return toPng(out);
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

  // On the new app, a social-context line (such as a repost) wraps the post's article inside an
  // outer article whose previous sibling carries the "-social" id suffix (or the repost icon if X
  // drops the id). Walk up to that outer article so the line is captured; on the old app,
  // data-testid="socialContext" is already inside the post's article.
  function getCaptureArticle(article) {
    const outer = article && article.parentElement;
    const prev = article && article.previousElementSibling;
    if (
      outer &&
      outer.tagName === 'ARTICLE' &&
      prev &&
      (prev.id.endsWith('-social') ||
        (!prev.querySelector('[role="group"], article') && prev.querySelector('svg[data-icon="icon-repost-fill"]')))
    ) {
      return outer;
    }
    return article;
  }

  // The file name and the boxes of the button's picture: a profile header's, the Trending story's, or the button's post.
  function shotOf(btn) {
    if (btn.hasAttribute(PROFILE_ATTR)) {
      const found = getProfile();
      return found && {
        name: `${found.handle}_profile.png`,
        parts: [
          { node: found.node, hidden: () => profileHidden(found), end: () => profileEnd(found), cut: true, flush: true },
        ],
      };
    }
    if (btn.hasAttribute(TRENDING_ATTR)) {
      const found = getTrendingStory();
      return found && {
        name: `trending_${found.id}.png`,
        parts: [
          { node: found.header, hidden: () => new Set(), end: () => found.header.getBoundingClientRect().height },
          { node: found.story, hidden: () => afterSummary(found), flow: true },
        ],
      };
    }
    const article = getCaptureArticle(btn.closest('article'));
    const meta = article && getPostMeta(article);
    return meta && {
      name: `${meta.username}_${meta.tweetId}.png`,
      parts: [{ node: article, hidden: () => getHiddenNodes(article), end: (hidden) => buttonsEnd(article, hidden) }],
    };
  }

  // The picture is saved to the downloads folder and copied to the clipboard.
  async function takeScreenshot(btn) {
    if (btn.dataset.busy === '1') return;
    const job = shotOf(btn);
    if (!job) return flash(btn, 'error', 'No post found');

    btn.dataset.busy = '1';
    const report = { missing: 0 };
    const png = renderShot(job.parts, report);
    // The clipboard is asked inside the click, with the picture still to come, or the browser refuses.
    const copied = (async () => navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]))().then(
      () => true,
      (err) => {
        console.error('[X screenshot]', err);
        return false;
      }
    );
    try {
      saveFile(await png, job.name);
      const lost = report.missing ? ` (${report.missing} picture${report.missing > 1 ? 's' : ''} missing)` : '';
      if (await copied) flash(btn, lost ? 'error' : 'done', `Saved and copied${lost}`);
      else flash(btn, 'error', `Saved, but the clipboard refused it${lost}`);
    } catch (err) {
      console.error('[X screenshot]', err);
      flash(btn, 'error', 'Could not take the screenshot');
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
      takeScreenshot(btn);
    });
    return slot;
  }

  function processArticle(article) {
    if (!article || !article.isConnected) return;
    const ratings = translationRatings(article);
    for (const row of article.querySelectorAll('[data-x-translation-rating]')) {
      if (!ratings.has(row)) row.removeAttribute('data-x-translation-rating');
    }
    for (const row of ratings) row.setAttribute('data-x-translation-rating', '');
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

  // A button in one of X's headers, made this script's own.
  function headerButton(btn, attr) {
    for (const a of Array.from(btn.attributes)) {
      if (a.name !== 'class' && a.name !== 'style') btn.removeAttribute(a.name);
    }
    btn.setAttribute(attr, '1');
    btn.setAttribute('type', 'button');
    btn.setAttribute('data-testid', BTN_TESTID);
    btn.setAttribute('aria-label', LABEL);
    btn.setAttribute('title', LABEL);
    setIcon(btn, 'idle');
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      takeScreenshot(btn);
    });
    return btn;
  }

  // A copy of the header's More button, so size, spacing, colour and hover match X's icons beside it.
  function buildTrendingButton(row) {
    const more = row.querySelector('button svg use[href="#icon-more-dots-hor"]').closest('button');
    return headerButton(more.cloneNode(true), TRENDING_ATTR);
  }

  // A copy of More. The viewer's own profile has only Edit profile, a wide link, so its look goes into a round
  // button like More.
  function buildProfileButton(anchor) {
    if (anchor.tagName === 'BUTTON') return headerButton(anchor.cloneNode(true), PROFILE_ATTR);
    const btn = document.createElement('button');
    btn.className = anchor.className.replace('px-4', 'w-9 min-w-9 px-0');
    btn.style.cssText = anchor.style.cssText;
    btn.style.borderRadius = '9999px';
    const icon = document.createElementNS(SVG_NS, 'svg');
    icon.setAttribute('width', '18');
    icon.setAttribute('height', '18');
    btn.appendChild(icon);
    return headerButton(btn, PROFILE_ATTR);
  }

  // Keeps one button in each icon row of a Trending story's header (X has a narrow and a wide one, found by
  // their More button), in front of X's own icons, and takes it away anywhere else.
  function syncTrending() {
    const found = getTrendingStory();
    const rows = found
      ? [...found.header.querySelectorAll('button svg use[href="#icon-more-dots-hor"]')].map((use) => use.closest('button').parentElement)
      : [];
    for (const btn of document.querySelectorAll(`[${TRENDING_ATTR}]`)) {
      if (!rows.includes(btn.parentElement)) btn.remove();
    }
    for (const row of rows) {
      if (!row.querySelector(`:scope > [${TRENDING_ATTR}]`)) row.prepend(buildTrendingButton(row));
    }
  }

  // Keeps one button first among a profile header's buttons, and takes it away anywhere else.
  function syncProfile() {
    const found = getProfile();
    for (const btn of document.querySelectorAll(`[${PROFILE_ATTR}]`)) {
      if (btn.parentElement !== found?.group) btn.remove();
    }
    if (found?.group && !found.group.querySelector(`:scope > [${PROFILE_ATTR}]`)) {
      found.group.prepend(buildProfileButton(found.anchor));
    }
  }

  const pending = new Set();
  let scheduled = false;

  function flush() {
    scheduled = false;
    for (const article of pending) processArticle(article);
    pending.clear();
    syncTrending();
    syncProfile();
  }

  function queueArticle(article) {
    if (!article) return;
    pending.add(article);
    schedule();
  }

  function schedule() {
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
  schedule();

  new MutationObserver((mutations) => {
    for (const m of mutations) {
      for (const node of m.addedNodes) {
        if (node.nodeType === 1) scanRoot(node);
      }
    }
    // A page change may only remove nodes, or add none that holds a post.
    schedule();
  }).observe(document.body, { childList: true, subtree: true });
})();
