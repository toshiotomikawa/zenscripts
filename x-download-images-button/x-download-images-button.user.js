// ==UserScript==
// @name         x-download-images-button
// @namespace    https://github.com/toshiotomikawa/zenscripts
// @version      1.2.3
// @description  Add a native-styled download button to image tweets on X/Twitter to save all images at original quality, also with the D key.
// @author       toshiotomikawa
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0Ij48cmVjdCB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHJ4PSI1IiBmaWxsPSIjZmZmIi8+PGcgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMDAwIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PHBhdGggZD0iTTYuMTUgNi4xNUM3LjY4IDQuNzQgOS43NyA0IDEyIDRDMTYuNDggNCAyMCA3LjU2IDIwIDEyQzIwIDE2LjQ4IDE2LjQzIDIwIDExLjkgMjBDNy40NSAyMCA0IDE2LjY1IDQgMTIuMThDNCAxMS4wOSA0LjE5IDEwLjA5IDQuNTUgOS4xNSIvPjxwYXRoIGQ9Ik0xMC43NSA5TDE0LjUgMTJMMTAuNzUgMTUiLz48L2c+PC9zdmc+
// @homepageURL  https://github.com/toshiotomikawa/zenscripts/tree/main/x-download-images-button
// @supportURL   https://github.com/toshiotomikawa/zenscripts/issues
// @updateURL    https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-download-images-button/x-download-images-button.user.js
// @downloadURL  https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-download-images-button/x-download-images-button.user.js
// @license      MIT
// @match        https://x.com/*
// @match        https://twitter.com/*
// @run-at       document-idle
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// @connect      pbs.twimg.com
// @connect      cdn.syndication.twimg.com
// ==/UserScript==

(function () {
  'use strict';

  const BTN_TESTID = 'x-img-dl-btn';
  const SLOT_ATTR = 'data-x-img-dl-slot';
  const CIRCLE_ATTR = 'data-x-img-dl-circle';
  // 2px round strokes on X's 24x24 grid.
  const DOWNLOAD_PATHS = [
    'M20 11V7A2 2 0 0 0 18 5H6A2 2 0 0 0 4 7V17A2 2 0 0 0 6 19H12',
    'M9.5 8.5a1 1 0 1 1 -2 0 1 1 0 1 1 2 0z',
    'M7.25 15.5L9.5 13.25L11 14.75L14.125 11.625L15.5 13',
    'M18 15V21M15.5 18.5L18 21L20.5 18.5',
  ];

  GM_addStyle(`
    button[data-testid="${BTN_TESTID}"]:hover > div,
    button[data-testid="${BTN_TESTID}"]:focus-visible > div {
      color: rgb(29, 155, 240) !important;
    }
    button[data-testid="${BTN_TESTID}"]:hover [${CIRCLE_ATTR}],
    button[data-testid="${BTN_TESTID}"]:focus-visible [${CIRCLE_ATTR}] {
      background-color: rgba(29, 155, 240, 0.1) !important;
    }
    @keyframes x-media-spin {
      to { transform: rotate(1turn); }
    }
    button[data-x-download="busy"] {
      pointer-events: none;
    }
    button[data-x-download="busy"] svg {
      transform-origin: center;
      animation: x-media-spin 0.8s linear infinite;
    }
    @media (prefers-reduced-motion: reduce) {
      button[data-x-download="busy"] svg { animation: none; }
    }
    button[data-x-download="busy"] path:first-of-type {
      d: path("M12 3a9 9 0 1 1-9 9");
    }
    button[data-x-download="done"] svg {
      color: rgb(0, 186, 124) !important;
    }
    button[data-x-download="done"] path:first-of-type {
      d: path("M5 12.5l4.5 4.5L19 7.5");
    }
    button:is([data-x-download="busy"], [data-x-download="done"]) path ~ path {
      display: none;
    }
    button[data-x-download="saved"] svg {
      opacity: 0.65;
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

  function getTweetMeta(article) {
    const links = article.querySelectorAll('a[href*="/status/"]');
    for (const a of links) {
      if (!a.querySelector('time') || isInsideQuote(a, article)) continue;
      const m = a.getAttribute('href').match(/^\/([^/]+)\/status\/(\d+)/);
      if (m) return { username: m[1], tweetId: m[2] };
    }
    for (const a of links) {
      if (isInsideQuote(a, article)) continue;
      const m = a.getAttribute('href').match(/^\/([^/]+)\/status\/(\d+)(?:\/|$)/);
      if (m) return { username: m[1], tweetId: m[2] };
    }
    const loc = location.pathname.match(/^\/([^/]+)\/status\/(\d+)/);
    if (loc) return { username: loc[1], tweetId: loc[2] };
    return { username: 'x', tweetId: null };
  }

  function toOrigImage(src) {
    const u = new URL(src);
    let ext = u.searchParams.get('format');
    if (ext) {
      u.searchParams.set('name', 'orig');
    } else {
      const m = u.pathname.match(/\.([a-zA-Z0-9]+)(?::[a-z]+)?$/);
      ext = m ? m[1].toLowerCase() : 'jpg';
      u.pathname = u.pathname.replace(/:[a-z]+$/, '');
      u.searchParams.set('name', 'orig');
    }
    return { url: u.toString(), ext: ext.toLowerCase() };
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
      out.push(toOrigImage(img.src));
    }
    return out;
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
        onabort: () => reject(new Error('Download cancelled')),
        ontimeout: () => reject(new Error('Download timed out')),
      });
    });
  }

  function triggerBlobDownload(blob, filename) {
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objUrl), 30000);
  }

  async function downloadTweetImages(article) {
    const { username, tweetId } = getTweetMeta(article);
    const images = getOwnImages(article, tweetId);
    if (!images.length) return;

    try {
      const idPart = tweetId || String(Date.now());
      for (let i = 0; i < images.length; i++) {
        const { url, ext } = images[i];
        const filename = `${username}_${idPart}_${i + 1}.${ext}`;
        const blob = await fetchBlob(url);
        if (!blob?.size) throw new Error('Empty download');
        triggerBlobDownload(blob, filename);
        if (i + 1 < images.length) {
          await new Promise((r) => setTimeout(r, 150));
        }
      }
      return true;
    } catch (err) {
      console.error('[X image download]', err);
    }
  }

  // The open viewer's photo: taken from the post behind it, else looked up by its number.
  // `index` counts photos only, as the button's file names do.
  async function findViewerImage(tweetId, n) {
    const onPage = new Map();
    for (const link of document.querySelectorAll(`a[href*="/status/${tweetId}/photo/"]`)) {
      const img = imageOfPhotoLink(link);
      if (img) onPage.set(Number(link.getAttribute('href').split('/').pop()), img);
    }
    if (onPage.has(n)) {
      const index = [...onPage.keys()].filter((k) => k <= n).length;
      return { ...toOrigImage(onPage.get(n).src), index };
    }
    const token = ((Number(tweetId) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, '');
    const json = await fetchBlob(`https://cdn.syndication.twimg.com/tweet-result?id=${tweetId}&token=${token}`);
    const media = JSON.parse(await json.text()).mediaDetails?.slice(0, n) ?? [];
    if (media[n - 1]?.type !== 'photo') return null;
    const index = media.filter((m) => m.type === 'photo').length;
    return { ...toOrigImage(media[n - 1].media_url_https), index };
  }

  let viewerImageBusy = false;

  async function downloadViewerImage({ username, tweetId, n }) {
    if (viewerImageBusy) return;
    viewerImageBusy = true;
    try {
      const image = await findViewerImage(tweetId, n);
      if (!image) return;
      triggerBlobDownload(await fetchBlob(image.url), `${username}_${tweetId}_${image.index}.${image.ext}`);
    } catch (err) {
      console.error('[X image download]', err);
    } finally {
      viewerImageBusy = false;
    }
  }

  function getActionBar(article) {
    // A video's seek slider is a role="group" too, so take the one that holds Bookmark.
    const groups = article.querySelectorAll('div[role="group"]');
    for (const g of groups) {
      if (isInsideQuote(g, article)) continue;
      const bookmark = g.querySelector(
        '[data-engagement-action="bookmark"], button[data-testid="bookmark"], button[data-testid="removeBookmark"]'
      );
      if (bookmark) return g;
    }
    const bm = article.querySelector('[data-engagement-action="bookmark"]');
    if (bm && !isInsideQuote(bm, article)) {
      const slot = bm.parentElement;
      if (slot && slot.parentElement) return slot.parentElement;
    }
    return null;
  }

  function directSlotOf(group, el) {
    let cur = el;
    while (cur && cur.parentElement !== group) {
      cur = cur.parentElement;
    }
    return cur && cur.parentElement === group ? cur : null;
  }

  // The button always copies the Bookmark slot and sits right after it, so it
  // matches Bookmark's size and spacing and never trades places with it.
  function bookmarkSlotOf(group) {
    const newAction = group.querySelector('[data-engagement-action="bookmark"]');
    if (newAction) {
      const bookmarkBtn = newAction.querySelector('button');
      if (bookmarkBtn) {
        const wrap = newAction.parentElement;
        const slot = wrap && wrap.children.length === 1 ? wrap : newAction;
        return { bookmarkBtn, slot };
      }
    }
    const bookmarkBtn = group.querySelector(
      'button[data-testid="bookmark"], button[data-testid="removeBookmark"]'
    );
    return bookmarkBtn ? { bookmarkBtn, slot: directSlotOf(group, bookmarkBtn) } : null;
  }

  // X replaces and reuses post rows. Keep only post and media keys for this page.
  const downloads = new Map();

  function showDownload(btn, state) {
    if (state) btn.dataset.xDownload = state;
    else delete btn.dataset.xDownload;
    if (state === 'busy') btn.setAttribute('aria-busy', 'true');
    else btn.removeAttribute('aria-busy');
  }

  function syncDownload(slot, tweetId) {
    const btn = slot.querySelector('button');
    if (!btn) return;
    const key = tweetId ? btn.dataset.testid + '-' + tweetId : '';
    const state = downloads.get(key)?.state;
    if (btn.dataset.xDownloadKey === key && (!key || btn.dataset.xDownload === state)) return;
    btn.dataset.xDownloadKey = key;
    showDownload(btn, state);
  }

  function buildButtonSlot(group, article, imageCount, bookmark) {
    const { bookmarkBtn, slot: templateSlot } = bookmark;
    const shareBtn =
      group.querySelector('button[aria-haspopup="menu"]:not([data-testid])') ||
      group.querySelector('button[aria-label*="Share"]');

    const cloneSlot = templateSlot.cloneNode(true);
    cloneSlot.setAttribute(SLOT_ATTR, '1');
    const actionWrap = cloneSlot.querySelector('[data-engagement-action]');
    if (actionWrap) actionWrap.removeAttribute('data-engagement-action');
    if (cloneSlot.hasAttribute('data-engagement-action')) {
      cloneSlot.removeAttribute('data-engagement-action');
    }

    const btn = cloneSlot.querySelector('button');
    if (!btn) return null;

    const label = imageCount > 1 ? 'Download images' : 'Download image';
    btn.removeAttribute('id');
    btn.removeAttribute('data-base-ui-tooltip-trigger');
    btn.removeAttribute('aria-pressed');
    btn.setAttribute('data-testid', BTN_TESTID);
    btn.setAttribute('type', 'button');
    btn.setAttribute('aria-label', label);
    btn.setAttribute('title', label);
    btn.removeAttribute('aria-expanded');
    btn.removeAttribute('aria-haspopup');

    // In the Tailwind/Base-UI layout, an already-bookmarked button uses text-brand instead of text-secondary.
    if (btn.classList.contains('text-brand')) {
      btn.classList.remove('text-brand');
      btn.classList.add('text-secondary');
    }

    const inner = btn.querySelector('div[dir="ltr"]');
    if (inner) {
      // If cloned from an already-bookmarked (blue) button, copy resting color from Share/Reply.
      if (bookmarkBtn.getAttribute('data-testid') === 'removeBookmark') {
        const neutralSource =
          (shareBtn && shareBtn.querySelector('div[dir="ltr"]')) ||
          group.querySelector('button[data-testid="reply"] div[dir="ltr"]');
        if (neutralSource && neutralSource.style.color) {
          inner.style.color = neutralSource.style.color;
        }
      }
      // Strip any text/count siblings (e.g. bookmark count on focal tweets), keeping only the icon wrapper.
      for (const child of Array.from(inner.children)) {
        if (!child.matches('svg') && !child.querySelector('svg')) child.remove();
      }
    }

    const svg = btn.querySelector('svg');
    if (svg) {
      // Strip count spans next to the icon in the Tailwind/Base-UI layout (x-engagement-pill),
      // while keeping the legacy empty hover-circle div if present.
      const svgParent = svg.parentElement;
      if (svgParent && svgParent !== btn) {
        for (const child of Array.from(svgParent.children)) {
          if (child === svg) continue;
          if (child === svg.previousElementSibling && child.tagName === 'DIV' && !child.textContent.trim()) {
            child.setAttribute(CIRCLE_ATTR, '1');
            continue;
          }
          child.remove();
        }
      }
      const g = svg.querySelector('g') || svg;
      while (g.firstChild) g.removeChild(g.firstChild);
      // X's clone is a filled icon; these are 2px strokes on the same 24x24 grid.
      svg.setAttribute('viewBox', '0 0 24 24');
      for (const d of DOWNLOAD_PATHS) {
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', d);
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', 'currentColor');
        path.setAttribute('stroke-width', '2');
        path.setAttribute('stroke-linecap', 'round');
        path.setAttribute('stroke-linejoin', 'round');
        g.appendChild(path);
      }
    }

    let resetTimer;
    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      syncDownload(cloneSlot, getTweetMeta(article).tweetId);
      if (btn.dataset.xDownload === 'busy') return;
      const key = btn.dataset.xDownloadKey;
      clearTimeout(key ? downloads.get(key)?.timer : resetTimer);
      const update = (state) => {
        if (!key) {
          if (!btn.dataset.xDownloadKey) showDownload(btn, state);
          return;
        }
        if (state) downloads.set(key, { state });
        else downloads.delete(key);
        for (const button of document.querySelectorAll(`button[data-x-download-key="${CSS.escape(key)}"]`)) {
          showDownload(button, state);
        }
      };
      update('busy');
      let success;
      try {
        success = await downloadTweetImages(article);
      } finally {
        if (success) {
          update('done');
          const timer = setTimeout(() => update('saved'), 1500);
          if (key) downloads.get(key).timer = timer;
          else resetTimer = timer;
        } else update(null);
      }
    });

    return cloneSlot;
  }

  function processArticle(article) {
    if (!article || !article.isConnected) return;
    const group = getActionBar(article);
    if (!group) return;

    const { tweetId } = getTweetMeta(article);
    const images = getOwnImages(article, tweetId);
    const existingSlot = group.querySelector(`[${SLOT_ATTR}]`);

    if (!images.length) {
      if (existingSlot) existingSlot.remove();
      return;
    }

    // Wait for Bookmark to render; the observer runs again when it does.
    const bookmark = bookmarkSlotOf(group);
    if (!bookmark || !bookmark.slot) return;

    const slot = existingSlot || buildButtonSlot(group, article, images.length, bookmark);
    if (!slot) return;
    syncDownload(slot, tweetId);

    // X re-renders the bar at times; put the button back right after Bookmark.
    if (bookmark.slot.nextElementSibling !== slot) {
      bookmark.slot.insertAdjacentElement('afterend', slot);
    }
  }

  const pending = new Set();
  let scheduled = false;

  function flush() {
    scheduled = false;
    for (const article of pending) {
      processArticle(article);
    }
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
    if (root.matches('article')) {
      queueArticle(root);
    }
    const closest = root.closest && root.closest('article');
    if (closest) {
      queueArticle(closest);
    }
    if (root.querySelectorAll) {
      for (const a of root.querySelectorAll('article')) {
        queueArticle(a);
      }
    }
  }

  // D saves the open viewer's media, else the media of the post selected with J or K.
  function viewerMedia() {
    const m = location.pathname.match(/^\/([^/]+)\/status\/(\d+)\/(photo|video)\/(\d+)/);
    return m && { username: m[1], tweetId: m[2], kind: m[3], n: Number(m[4]) };
  }

  // The post that has focus, as X's own L and B keys see it. A selected quote card is not one.
  function selectedPost() {
    const el = document.activeElement;
    if (!el) return null;
    const stop = el.closest('[data-navigation-stop]');
    if (!stop) return el.closest('article');
    return stop.closest('article') ? null : stop.querySelector('article');
  }

  let chordStartedAt = -Infinity;

  document.addEventListener(
    'keydown',
    (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      // Leave the second key of a "g d" or "a d" chord to X.
      const inChord = e.timeStamp - chordStartedAt < 1500;
      chordStartedAt = key === 'g' || key === 'a' ? e.timeStamp : -Infinity;
      if (key !== 'd' || e.shiftKey || e.repeat || e.isComposing || inChord) return;
      if (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;

      const viewer = viewerMedia();
      if (viewer) {
        e.preventDefault();
        if (viewer.kind === 'photo') downloadViewerImage(viewer);
        return;
      }
      const post = selectedPost();
      if (!post) return;
      const btn = post.querySelector(`button[data-testid="${BTN_TESTID}"]`);
      if (!btn) return;
      e.preventDefault();
      btn.click();
    },
    true
  );

  scanRoot(document.body);

  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      // X can swap an image's src in place after the tweet first renders.
      if (m.type === 'attributes') {
        queueArticle(m.target.closest('article'));
        continue;
      }
      for (const node of m.addedNodes) {
        if (node.nodeType === 1) scanRoot(node);
      }
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['src', 'href'],
  });
})();
