// ==UserScript==
// @name         zen-scripts-full
// @namespace    https://github.com/toshiotomikawa/zenscripts
// @version      1.16.1
// @description  All ZenScripts userscripts in a single bundle (Discord, Instagram, Nexus Mods, Reddit, WhatsApp, Wikipedia/Wikimedia, X/Twitter, and YouTube).
// @author       toshiotomikawa
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0Ij48cmVjdCB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHJ4PSI1IiBmaWxsPSIjZmZmIi8+PGcgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMDAwIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PHBhdGggZD0iTTYuMTUgNi4xNUM3LjY4IDQuNzQgOS43NyA0IDEyIDRDMTYuNDggNCAyMCA3LjU2IDIwIDEyQzIwIDE2LjQ4IDE2LjQzIDIwIDExLjkgMjBDNy40NSAyMCA0IDE2LjY1IDQgMTIuMThDNCAxMS4wOSA0LjE5IDEwLjA5IDQuNTUgOS4xNSIvPjxwYXRoIGQ9Ik0xMC43NSA5TDE0LjUgMTJMMTAuNzUgMTUiLz48L2c+PC9zdmc+
// @homepageURL  https://github.com/toshiotomikawa/zenscripts/tree/main/zen-scripts-full
// @supportURL   https://github.com/toshiotomikawa/zenscripts/issues
// @updateURL    https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/zen-scripts-full/zen-scripts-full.user.js
// @downloadURL  https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/zen-scripts-full/zen-scripts-full.user.js
// @license      MIT
// @match        https://discord.com/*
// @match        https://www.instagram.com/*
// @match        https://web.whatsapp.com/*
// @match        *://*.wikipedia.org/*
// @match        *://*.wikimedia.org/*
// @match        *://*.wiktionary.org/*
// @match        *://*.wikibooks.org/*
// @match        *://*.wikidata.org/*
// @match        *://*.wikiquote.org/*
// @match        *://*.wikisource.org/*
// @match        *://*.wikiversity.org/*
// @match        *://*.wikivoyage.org/*
// @match        *://*.mediawiki.org/*
// @match        https://x.com/*
// @match        https://twitter.com/*
// @match        https://old.reddit.com/*
// @match        https://www.reddit.com/*
// @match        https://www.youtube.com/*
// @match        https://www.nexusmods.com/*/mods/*
// @require      https://cdn.jsdelivr.net/npm/modern-screenshot@4.7.0/dist/index.js#sha384-5Ua3TI0kiMYH8QdNy+vc5IWS3MTa2DzQEm/uKFDQ+/biJctek9hiSP6moIm2PVog
// @run-at       document-start
// @grant        GM_addStyle
// @grant        GM_download
// @grant        GM_setClipboard
// @grant        GM_xmlhttpRequest
// @connect      cdninstagram.com
// @connect      fbcdn.net
// @connect      pbs.twimg.com
// @connect      cdn.syndication.twimg.com
// @connect      api.fxtwitter.com
// @connect      video.twimg.com
// @connect      twimg.com
// @connect      redd.it
// @connect      redditstatic.com
// @connect      i.redd.it
// @connect      preview.redd.it
// @connect      external-preview.redd.it
// @connect      b.thumbs.redditmedia.com
// @connect      thumbs.redditmedia.com
// @connect      redditmedia.com
// @connect      i.imgur.com
// @connect      staticdelivery.nexusmods.com
// ==/UserScript==

(function () {
  'use strict';

  const host = location.hostname;
  const WIKIMEDIA_RE =
    /(^|\.)(wikipedia|wikimedia|wiktionary|wikibooks|wikidata|wikiquote|wikisource|wikiversity|wikivoyage|mediawiki)\.org$/i;

  function onReady(fn) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', fn, { once: true });
    } else {
      fn();
    }
  }

  // ---------------------------------------------------------------------------
  // discord-copy-username
  // ---------------------------------------------------------------------------
  if (host === 'discord.com') {
    onReady(function discordCopyUsername() {
      const BTN_ATTR = 'data-zenscripts-copy-username';
      const LABEL = 'Copy username';
      const DONE_MS = 1500;
      const SVG_NS = 'http://www.w3.org/2000/svg';
      // The moderator view is known by its own heading. Discord's class names change with every build.
      const TITLES = ['Mod View', 'Moderator View', 'Visualização de moderador'];
      const TITLE_XPATH = `.//text()[${TITLES.map((t) => `normalize-space(.)="${t}"`).join(' or ')}]`;
      // Text that is a person's writing, where the same words mean nothing.
      const WRITTEN = 'li, [role="article"], [data-list-id], [role="textbox"]';
      const AVATAR = 'img[src*="avatars/"], [role="img"] foreignObject img';
      // How many levels above the heading the panel (avatar included) may start.
      const MAX_CLIMB = 8;
      // An account name: today's form, or a bot's old name#0000.
      const USERNAME = /^(?:[a-z0-9_.]{2,32}|.{2,32}#\d{4})$/;

      const ICONS = {
        idle: ['M9 9h11v11H9z', 'M5 15H4V4h11v1'],
        done: ['M5 12.5l4.5 4.5L19 7.5'],
        error: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7.5v5.5', 'M12 16.5h.01'],
      };

      GM_addStyle(`
        button[${BTN_ATTR}] {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 24px;
          height: 24px;
          margin: -4px 0 -4px 4px;
          padding: 0;
          border: 0;
          border-radius: 4px;
          background: none;
          color: inherit;
          opacity: 0.7;
          cursor: pointer;
          vertical-align: middle;
        }
        button[${BTN_ATTR}]:hover,
        button[${BTN_ATTR}]:focus-visible {
          opacity: 1;
          background: rgba(128, 128, 128, 0.2);
        }
        button[${BTN_ATTR}][data-state="done"] {
          color: #23a55a;
          opacity: 1;
        }
        button[${BTN_ATTR}][data-state="error"] {
          color: #f23f43;
          opacity: 1;
        }
      `);

      // The elements holding text of their own, in reading order.
      function textElements(root) {
        return Array.from(root.querySelectorAll('*')).filter(
          (el) =>
            !el.closest('svg') &&
            Array.from(el.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && n.nodeValue.trim())
        );
      }

      // The member's avatar above a heading, in the nearest block that holds both.
      function avatarAbove(heading) {
        let node = heading;
        for (let i = 0; i < MAX_CLIMB && node.parentElement; i++) {
          node = node.parentElement;
          const above = Array.from(node.querySelectorAll(AVATAR)).filter(
            (avatar) => avatar.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING
          );
          // More than a couple means this reached a list of people, not one member's panel.
          if (above.length) return above.length <= 2 ? above[above.length - 1] : null;
        }
        return null;
      }

      // The line under the display name, beside the avatar. The display name (often a server nickname)
      // comes first and is never taken, even when it looks like an account name.
      function usernameElement(avatar, heading) {
        for (let node = avatar.parentElement; node && !node.contains(heading); node = node.parentElement) {
          const texts = textElements(node);
          if (texts.length < 2) continue;
          // Below the name, not merely after it: a badge beside the name is not a second line.
          const nameBottom = texts[0].getBoundingClientRect().bottom - 2;
          return (
            texts.find((el) => el.getBoundingClientRect().top >= nameBottom && USERNAME.test(el.textContent.trim())) || null
          );
        }
        return null;
      }

      function findUsernames() {
        const found = new Set();
        const hits = document.evaluate(TITLE_XPATH, document.body, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
        for (let i = 0; i < hits.snapshotLength; i++) {
          const heading = hits.snapshotItem(i).parentElement;
          if (!heading || heading.closest(WRITTEN)) continue;
          const avatar = avatarAbove(heading);
          const el = avatar && usernameElement(avatar, heading);
          if (el) found.add(el);
        }
        return found;
      }

      function setIcon(btn, name) {
        const svg = btn.querySelector('svg');
        svg.replaceChildren();
        for (const d of ICONS[name]) {
          const path = document.createElementNS(SVG_NS, 'path');
          path.setAttribute('d', d);
          svg.appendChild(path);
        }
      }

      const resetTimers = new WeakMap();

      function flash(btn, state, title) {
        btn.dataset.state = state;
        btn.title = title;
        setIcon(btn, state);
        clearTimeout(resetTimers.get(btn));
        resetTimers.set(
          btn,
          setTimeout(() => {
            delete btn.dataset.state;
            btn.title = LABEL;
            setIcon(btn, 'idle');
          }, DONE_MS)
        );
      }

      // Read at the click, so it is always the member on screen.
      async function copyUsername(btn) {
        const name = btn.parentElement.textContent.trim();
        if (!USERNAME.test(name)) return flash(btn, 'error', 'No username found');
        try {
          await navigator.clipboard.writeText(`@${name}`);
        } catch {
          try {
            GM_setClipboard(`@${name}`, 'text');
          } catch (err) {
            console.error('[Discord copy username]', err);
            return flash(btn, 'error', 'Could not copy');
          }
        }
        flash(btn, 'done', 'Copied');
      }

      function buildButton() {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute(BTN_ATTR, '1');
        btn.setAttribute('aria-label', LABEL);
        btn.title = LABEL;
        const svg = document.createElementNS(SVG_NS, 'svg');
        for (const [name, value] of [
          ['viewBox', '0 0 24 24'],
          ['width', '16'],
          ['height', '16'],
          ['fill', 'none'],
          ['stroke', 'currentColor'],
          ['stroke-width', '2'],
          ['stroke-linecap', 'round'],
          ['stroke-linejoin', 'round'],
          ['aria-hidden', 'true'],
        ]) {
          svg.setAttribute(name, value);
        }
        btn.appendChild(svg);
        setIcon(btn, 'idle');
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          copyUsername(btn);
        });
        return btn;
      }

      function apply() {
        const wanted = findUsernames();
        for (const btn of document.querySelectorAll(`button[${BTN_ATTR}]`)) {
          if (!wanted.delete(btn.parentElement)) btn.remove();
        }
        for (const el of wanted) el.appendChild(buildButton());
      }

      // Discord redraws constantly: look once per burst of changes.
      let scheduled = false;
      new MutationObserver(() => {
        if (scheduled) return;
        scheduled = true;
        setTimeout(() => {
          scheduled = false;
          apply();
        }, 200);
      }).observe(document.body, { childList: true, subtree: true });

      apply();
    });
    return;
  }

  // ---------------------------------------------------------------------------
  // instagram-download-images-button
  // ---------------------------------------------------------------------------
  if (host === 'www.instagram.com') {
    onReady(function instagramDownloadImagesButton() {
      const BTN_ATTR = 'data-ig-img-dl-btn';
      const SVG_NS = 'http://www.w3.org/2000/svg';
      const CDN_RE = /(^|\.)(cdninstagram\.com|fbcdn\.net)$/i;
      const AVATAR_PATH_RE = /\/t51\.\d+-19\//;
      const RESERVED_PATHS = new Set([
        'p',
        'reel',
        'reels',
        'stories',
        'explore',
        'direct',
        'accounts',
        'about',
        'developer',
        'legal',
      ]);

      GM_addStyle(`
        [${BTN_ATTR}="1"] {
          cursor: pointer;
          transition: opacity 0.12s ease;
        }
        [${BTN_ATTR}="1"]:hover {
          opacity: 0.5;
        }
        [${BTN_ATTR}="1"][data-busy="1"] {
          opacity: 0.35;
          pointer-events: none;
        }
      `);

      function isSaveSvg(svg) {
        if (!svg) return false;
        if (svg.querySelector('polygon[points="20 21 12 13.44 4 21 4 3 20 3 20 21"]')) {
          return true;
        }
        const path = svg.querySelector('path[d^="M20 22a.999"]');
        if (path) return true;
        const label = (svg.getAttribute('aria-label') || '').toLowerCase();
        return label === 'save' || label === 'remove' || label === 'salvar' || label === 'remover';
      }

      function findActionSections(root) {
        const out = [];
        if (!root || !root.querySelectorAll) return out;
        const sections = root.matches && root.matches('section') ? [root] : [];
        for (const sec of root.querySelectorAll('section')) sections.push(sec);
        for (const sec of sections) {
          if (sec.querySelector('section, form, textarea, input')) continue;
          if (sec.children.length < 2) continue;
          const svgs = sec.querySelectorAll('svg');
          let hasSave = false;
          for (const svg of svgs) {
            if (isSaveSvg(svg)) {
              hasSave = true;
              break;
            }
          }
          if (hasSave) out.push(sec);
        }
        return out;
      }

      function isPostImage(img) {
        if (!img || img.tagName !== 'IMG') return false;
        const src = img.currentSrc || img.src;
        if (!src || !src.startsWith('http')) return false;
        let u;
        try {
          u = new URL(src);
        } catch {
          return false;
        }
        if (!CDN_RE.test(u.hostname)) return false;
        if (AVATAR_PATH_RE.test(u.pathname)) return false;
        if (img.closest('header')) return false;
        const rect = img.getBoundingClientRect();
        if (rect.width < 200 || rect.height < 200) return false;
        return true;
      }

      function isVideoOverlayImage(img, container) {
        const videos = container.querySelectorAll('video');
        if (!videos.length) return false;
        const ir = img.getBoundingClientRect();
        for (const v of videos) {
          const vr = v.getBoundingClientRect();
          if (vr.width < 100 || vr.height < 100) continue;
          const overlapX = Math.max(0, Math.min(ir.right, vr.right) - Math.max(ir.left, vr.left));
          const overlapY = Math.max(0, Math.min(ir.bottom, vr.bottom) - Math.max(ir.top, vr.top));
          const overlapArea = overlapX * overlapY;
          const imgArea = ir.width * ir.height;
          if (imgArea > 0 && overlapArea / imgArea > 0.6) return true;
        }
        return false;
      }

      function getPostContainer(section) {
        const article = section.closest('article');
        if (article) return article;
        const dialog = section.closest('[role="dialog"]');
        if (dialog) return dialog;
        let cur = section.parentElement;
        let depth = 0;
        while (cur && cur !== document.body && cur.tagName !== 'MAIN' && depth < 12) {
          const imgs = cur.querySelectorAll('img');
          for (const img of imgs) {
            if (isPostImage(img)) return cur;
          }
          if (cur.querySelector('video')) return cur;
          cur = cur.parentElement;
          depth++;
        }
        return null;
      }

      function getVisiblePostImage(container) {
        if (!container) return null;
        const candidates = [];
        for (const img of container.querySelectorAll('img')) {
          if (!isPostImage(img)) continue;
          if (isVideoOverlayImage(img, container)) continue;
          candidates.push(img);
        }
        if (!candidates.length) return null;
        if (candidates.length === 1) return candidates[0];

        const cr = container.getBoundingClientRect();
        const viewLeft = Math.max(0, cr.left);
        const viewRight = Math.min(window.innerWidth, cr.right);
        const viewTop = Math.max(0, cr.top);
        const viewBottom = Math.min(window.innerHeight, cr.bottom);
        const centerX = (viewLeft + viewRight) / 2;

        let best = candidates[0];
        let bestScore = -Infinity;
        for (const img of candidates) {
          const r = img.getBoundingClientRect();
          const visW = Math.max(0, Math.min(r.right, viewRight) - Math.max(r.left, viewLeft));
          const visH = Math.max(0, Math.min(r.bottom, viewBottom) - Math.max(r.top, viewTop));
          const visArea = visW * visH;
          const dist = Math.abs((r.left + r.right) / 2 - centerX);
          const score = visArea - dist * 10;
          if (score > bestScore) {
            bestScore = score;
            best = img;
          }
        }
        return best;
      }

      function bestImageUrl(img) {
        let bestUrl = img.currentSrc || img.src;
        let bestWidth = img.naturalWidth || 0;
        const srcset = img.getAttribute('srcset');
        if (srcset) {
          for (const part of srcset.split(',')) {
            const tokens = part.trim().split(/\s+/);
            if (tokens.length < 2) continue;
            const url = tokens[0];
            const m = tokens[1].match(/^(\d+)w$/);
            if (!m) continue;
            const w = Number(m[1]);
            if (w > bestWidth) {
              bestWidth = w;
              bestUrl = url;
            }
          }
        }
        return bestUrl;
      }

      function getPostMeta(container) {
        let username = '';
        let shortcode = '';

        const postLink = container.querySelector('a[href*="/p/"]');
        if (postLink) {
          const m = postLink.getAttribute('href').match(/^(?:\/([^/]+))?\/p\/([^/?#]+)/);
          if (m) {
            if (m[1] && !RESERVED_PATHS.has(m[1])) username = m[1];
            shortcode = m[2];
          }
        }

        if (!shortcode) {
          const loc = location.pathname.match(/^(?:\/([^/]+))?\/p\/([^/?#]+)/);
          if (loc) {
            if (!username && loc[1] && !RESERVED_PATHS.has(loc[1])) username = loc[1];
            shortcode = loc[2];
          }
        }

        if (!username) {
          const headerLinks = container.querySelectorAll('header a[href^="/"], a[role="link"][href^="/"]');
          for (const a of headerLinks) {
            const m = a.getAttribute('href').match(/^\/([A-Za-z0-9._]+)\/?$/);
            if (m && !RESERVED_PATHS.has(m[1])) {
              username = m[1];
              break;
            }
          }
        }

        return {
          username: username || 'instagram',
          shortcode: shortcode || String(Date.now()),
        };
      }

      function extFrom(url, mime) {
        if (mime) {
          if (mime.includes('png')) return 'png';
          if (mime.includes('webp')) return 'webp';
          if (mime.includes('jpeg') || mime.includes('jpg')) return 'jpg';
          if (mime.includes('heic')) return 'heic';
        }
        try {
          const m = new URL(url).pathname.match(/\.([a-zA-Z0-9]+)$/);
          if (m) return m[1].toLowerCase();
        } catch {
          // ignore
        }
        return 'jpg';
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

      function triggerBlobDownload(blob, filename) {
        const forced = new Blob([blob], { type: 'application/octet-stream' });
        const objUrl = URL.createObjectURL(forced);
        const a = document.createElement('a');
        a.href = objUrl;
        a.download = filename;
        a.style.display = 'none';
        a.addEventListener('click', (e) => e.stopPropagation(), { once: true });
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(objUrl), 30000);
      }

      function gmDownload(url, filename) {
        return new Promise((resolve, reject) => {
          if (typeof GM_download !== 'function') {
            reject(new Error('GM_download unavailable'));
            return;
          }
          GM_download({
            url,
            name: filename,
            saveAs: false,
            onload: () => resolve(),
            onerror: (err) => reject(err || new Error('GM_download failed')),
            ontimeout: () => reject(new Error('GM_download timeout')),
          });
        });
      }

      async function downloadPostImage(section, btn) {
        if (btn.dataset.busy === '1') return;
        const container = getPostContainer(section);
        const img = getVisiblePostImage(container);
        if (!img) return;

        const url = bestImageUrl(img);
        const { username, shortcode } = getPostMeta(container);

        btn.dataset.busy = '1';
        try {
          const ext = extFrom(url, '');
          const filename = `${username}_${shortcode}.${ext}`;
          try {
            await gmDownload(url, filename);
            return;
          } catch {
            // Fall back to fetching as a blob if GM_download is unavailable or blocked.
          }
          const blob = await fetchBlob(url);
          triggerBlobDownload(blob, `${username}_${shortcode}.${extFrom(url, blob.type)}`);
        } catch (err) {
          console.error('[Instagram image download]', err);
        } finally {
          delete btn.dataset.busy;
        }
      }

      function makeDownloadSvg(templateSvg) {
        const svg = document.createElementNS(SVG_NS, 'svg');
        if (templateSvg) {
          const cls = templateSvg.getAttribute('class');
          if (cls) svg.setAttribute('class', cls);
        }
        svg.setAttribute('aria-label', 'Download image');
        svg.setAttribute('fill', 'none');
        svg.setAttribute('height', '24');
        svg.setAttribute('width', '24');
        svg.setAttribute('role', 'img');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '2');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');

        const title = document.createElementNS(SVG_NS, 'title');
        title.textContent = 'Download image';
        svg.appendChild(title);

        const shaft = document.createElementNS(SVG_NS, 'line');
        shaft.setAttribute('x1', '12');
        shaft.setAttribute('y1', '3');
        shaft.setAttribute('x2', '12');
        shaft.setAttribute('y2', '15');
        svg.appendChild(shaft);

        const head = document.createElementNS(SVG_NS, 'polyline');
        head.setAttribute('points', '7 10 12 15 17 10');
        svg.appendChild(head);

        const tray = document.createElementNS(SVG_NS, 'path');
        tray.setAttribute('d', 'M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2');
        svg.appendChild(tray);

        return svg;
      }

      function directChildOf(parent, el) {
        let cur = el;
        while (cur && cur.parentElement !== parent) {
          cur = cur.parentElement;
        }
        return cur && cur.parentElement === parent ? cur : null;
      }

      function lowestCommonAncestor(a, b, limit) {
        let cur = a;
        while (cur && cur !== limit.parentElement) {
          if (cur.contains(b)) return cur;
          cur = cur.parentElement;
        }
        return limit;
      }

      function findActionRowAndShare(section) {
        const iconBtns = [];
        for (const el of section.querySelectorAll('div[role="button"], button')) {
          if (el.getAttribute(BTN_ATTR) === '1') continue;
          const svg = el.querySelector('svg');
          if (!svg || isSaveSvg(svg)) continue;
          iconBtns.push(el);
        }
        if (iconBtns.length < 2) return null;
        const firstBtn = iconBtns[0];
        const shareBtn = iconBtns[iconBtns.length - 1];
        const row = lowestCommonAncestor(firstBtn, shareBtn, section);
        if (!section.contains(row)) return null;
        let anchor = directChildOf(row, shareBtn);
        if (!anchor || anchor === section || !section.contains(anchor)) return null;
        const next = anchor.nextElementSibling;
        if (next && next.getAttribute(BTN_ATTR) !== '1' && !next.querySelector('svg')) {
          anchor = next;
        }
        return { shareBtn, anchor };
      }

      function restingTemplateSvg(section, shareBtn) {
        const shareSvgs = shareBtn.querySelectorAll('svg');
        if (shareSvgs.length > 1) {
          for (const svg of section.querySelectorAll('svg')) {
            if (isSaveSvg(svg)) return svg;
          }
          return shareSvgs[shareSvgs.length - 1];
        }
        return shareSvgs[0] || null;
      }

      function buildButton(section, shareBtn) {
        const clone = shareBtn.cloneNode(true);
        clone.setAttribute(BTN_ATTR, '1');
        clone.setAttribute('role', 'button');
        clone.setAttribute('tabindex', '0');
        clone.setAttribute('aria-label', 'Download image');
        clone.setAttribute('title', 'Download image');
        clone.removeAttribute('id');

        const templateSvg = restingTemplateSvg(section, shareBtn);
        const newSvg = makeDownloadSvg(templateSvg);
        clone.textContent = '';
        const iconWrap = document.createElement('div');
        iconWrap.style.cssText = 'display:flex;align-items:center;justify-content:center;';
        iconWrap.appendChild(newSvg);
        clone.appendChild(iconWrap);

        const activate = (e) => {
          e.preventDefault();
          e.stopPropagation();
          downloadPostImage(section, clone);
        };
        clone.addEventListener('click', activate);
        clone.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') activate(e);
        });

        return clone;
      }

      function processSection(section) {
        if (!section || !section.isConnected) return;

        const container = getPostContainer(section);
        const hasImage = Boolean(getVisiblePostImage(container));
        const existing = section.querySelector(`[${BTN_ATTR}="1"]`);

        if (!hasImage) {
          if (existing) existing.remove();
          return;
        }

        const found = findActionRowAndShare(section);
        if (!found) return;

        const btn = existing || buildButton(section, found.shareBtn);
        if (found.anchor.nextElementSibling !== btn) {
          found.anchor.insertAdjacentElement('afterend', btn);
        }
      }

      let scheduled = false;
      function flush() {
        scheduled = false;
        for (const sec of findActionSections(document.body)) {
          processSection(sec);
        }
      }

      function schedule() {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(flush);
      }

      schedule();

      const observer = new MutationObserver(() => schedule());
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['src', 'srcset'],
      });
    });
  }

  // ---------------------------------------------------------------------------
  // whatsapp-toggle-sidebar
  // ---------------------------------------------------------------------------
  if (host === 'web.whatsapp.com') {
    onReady(function whatsappToggleSidebar() {
      const KEY = 'zenscripts-whatsapp-sidebar-hidden';
      let hidden = false;
      try { hidden = localStorage.getItem(KEY) === '1'; } catch (e) { /* storage blocked: start shown */ }

      function inFlow(el) {
        const p = getComputedStyle(el).position;
        return p !== 'absolute' && p !== 'fixed' && el.getBoundingClientRect().width > 0;
      }

      function locate() {
        const side = document.getElementById('side');
        if (!side) return null;
        const main = document.getElementById('main');
        let col = side;
        if (main) {
          while (col.parentElement && !col.parentElement.contains(main)) col = col.parentElement;
          const box = col.parentElement;
          if (!box || box === document.body) return null;
          let chat = main;
          while (chat.parentElement !== box) chat = chat.parentElement;
          if (chat.getBoundingClientRect().width === 0) return null;
          return { col, box, chat };
        }
        while (col.parentElement && col.parentElement !== document.body) {
          const box = col.parentElement;
          if (box.getBoundingClientRect().width > col.getBoundingClientRect().width + 1) {
            const chat = [...box.children].filter((k) => k !== col && inFlow(k))
              .reduce((a, b) => (!a || b.getBoundingClientRect().width > a.getBoundingClientRect().width ? b : a), null);
            if (chat) return { col, box, chat };
          }
          col = box;
        }
        return null;
      }

      let applied = null;

      function save(el, props) {
        return props.map((p) => [el, p, el.style.getPropertyValue(p), el.style.getPropertyPriority(p)]);
      }

      function show() {
        if (!applied) return;
        applied.saved.forEach(([el, p, v, prio]) => (v ? el.style.setProperty(p, v, prio) : el.style.removeProperty(p)));
        applied = null;
      }

      function dividers(edge) {
        return [...document.querySelectorAll('[data-testid^="drawer-"]')].filter((d) => {
          if (d.style.getPropertyValue('border-left-color') === 'transparent') return false;
          return Math.abs(d.getBoundingClientRect().left - edge) <= 2
            && parseFloat(getComputedStyle(d).borderLeftWidth) > 0;
        });
      }

      function clear(lines, saved) {
        lines.forEach((l) => {
          saved.push(...save(l, ['border-left-color']));
          l.style.setProperty('border-left-color', 'transparent', 'important');
        });
      }

      function hide(found, force) {
        if (!force && applied && applied.col === found.col && applied.box === found.box
          && applied.chat === found.chat && found.col.style.display === 'none') {
          clear(dividers(applied.edge), applied.saved);
          return;
        }
        show();
        const { col, box, chat } = found;
        const edge = col.getBoundingClientRect().right;
        const lines = dividers(edge);
        const cs = getComputedStyle(box);
        const saved = save(col, ['display']);
        if (cs.display.includes('grid')) {
          saved.push(...save(box, ['grid-template-columns']));
          const tracks = cs.gridTemplateColumns.split(' ');
          const gap = parseFloat(cs.columnGap) || 0;
          const left = box.getBoundingClientRect().left;
          const colLeft = col.getBoundingClientRect().left - left;
          const chatLeft = chat.getBoundingClientRect().left - left;
          let x = 0, sideIdx = -1, chatIdx = -1;
          tracks.forEach((t, i) => {
            if (sideIdx < 0 && Math.abs(x - colLeft) < 2) sideIdx = i;
            if (chatIdx < 0 && Math.abs(x - chatLeft) < 2) chatIdx = i;
            x += (parseFloat(t) || 0) + gap;
          });
          if (sideIdx >= 0) {
            if (chatIdx >= 0) tracks[chatIdx] = 'minmax(0, 1fr)';
            tracks.splice(sideIdx, 1);
            box.style.gridTemplateColumns = tracks.join(' ');
          }
        } else {
          saved.push(...save(chat, ['flex', 'max-width', 'width']));
          chat.style.setProperty('flex', '1 1 auto', 'important');
          chat.style.setProperty('max-width', 'none', 'important');
          chat.style.setProperty('width', 'auto', 'important');
        }
        col.style.setProperty('display', 'none', 'important');
        clear(lines, saved);
        applied = { col, box, chat, edge, saved };
      }

      const SVG = 'http://www.w3.org/2000/svg';
      const btn = document.createElement('button');
      btn.type = 'button';
      const svg = document.createElementNS(SVG, 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('width', '20');
      svg.setAttribute('height', '20');
      svg.setAttribute('aria-hidden', 'true');
      const chevron = document.createElementNS(SVG, 'path');
      chevron.setAttribute('fill', 'none');
      chevron.setAttribute('stroke', 'currentColor');
      chevron.setAttribute('stroke-width', '2');
      chevron.setAttribute('stroke-linecap', 'round');
      chevron.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(chevron);
      btn.appendChild(svg);
      const base = {
        position: 'fixed', 'z-index': '1000', width: '24px', height: '48px', margin: '0', padding: '0',
        border: '0', 'border-radius': '0 12px 12px 0', 'align-items': 'center', 'justify-content': 'center',
        cursor: 'pointer', transform: 'translateY(-50%)', 'box-shadow': '1px 1px 3px rgba(0, 0, 0, 0.3)',
      };
      Object.entries(base).forEach(([p, v]) => btn.style.setProperty(p, v, 'important'));

      let shown = '';
      function place(found) {
        let state = 'none';
        let x = 0, y = 0;
        if (found) {
          const r = found.chat.getBoundingClientRect();
          x = Math.round(Math.max(r.left, 0));
          y = Math.round(r.top + r.height / 2);
          const top = document.elementsFromPoint(x + 12, y).find((el) => el !== btn && !btn.contains(el));
          if (top && found.chat.contains(top)) state = [x, y, hidden, document.body.classList.contains('dark')].join();
        }
        if (state === shown && (state === 'none' || btn.isConnected)) return;
        shown = state;
        if (state === 'none') {
          btn.style.setProperty('display', 'none', 'important');
          return;
        }
        if (!btn.isConnected) document.body.prepend(btn);
        const dark = document.body.classList.contains('dark');
        btn.style.setProperty('left', x + 'px', 'important');
        btn.style.setProperty('top', y + 'px', 'important');
        btn.style.setProperty('display', 'flex', 'important');
        btn.style.setProperty('background', dark ? '#202c33' : '#ffffff', 'important');
        btn.style.setProperty('color', dark ? '#aebac1' : '#54656f', 'important');
        const label = hidden ? 'Show chat list' : 'Hide chat list';
        btn.title = label;
        btn.setAttribute('aria-label', label);
        btn.setAttribute('aria-expanded', String(!hidden));
        chevron.setAttribute('d', hidden ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6');
      }

      let resized = false;
      function update() {
        const found = locate();
        if (hidden && found) hide(found, resized); else show();
        resized = false;
        place(found);
      }

      btn.addEventListener('click', () => {
        hidden = !hidden;
        try { localStorage.setItem(KEY, hidden ? '1' : '0'); } catch (e) { /* keep the choice for this tab */ }
        update();
      });

      let queued = false;
      function schedule() {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; update(); });
      }
      new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
      new MutationObserver(schedule).observe(document.body, { attributes: true, attributeFilter: ['class'] });
      window.addEventListener('resize', () => { resized = true; schedule(); });

      update();
    });
    return;
  }

  // ---------------------------------------------------------------------------
  // wikipedia-seamless-background
  // ---------------------------------------------------------------------------
  if (WIKIMEDIA_RE.test(host)) {
    const STYLE_ID = 'wikipedia-seamless-background';

    const canvas = (bg, th) => `
      &,
      & body {
        --background-color-neutral-subtle: ${bg} !important;
        --background-color-interactive-subtle: ${bg} !important;
        --background-color-base: ${bg} !important;
        --background-color-base-fixed: ${bg} !important;
      }

      &,
      & body,
      .mw-page-container,
      .mw-page-container-inner,
      .vector-body,
      .vector-header-container,
      .vector-header-container .mw-header,
      .vector-header-container .vector-sticky-header,
      .vector-sticky-header-container,
      .vector-main-menu-container,
      .mw-content-container,
      #content,
      #mw-page-base,
      #mw-head-base {
        background-color: ${bg} !important;
        background-image: none !important;
      }

      .infobox,
      .infobox-header,
      .infobox-subheader,
      .infobox-above,
      .infobox-below,
      .infobox-full-data,
      .infobox-data,
      .infobox-label,
      .infobox-image,
      .infobox td,
      .infobox th,
      .infobox caption,
      figure[typeof~='mw:File/Thumb'],
      figure[typeof~='mw:File/Frame'],
      figure[typeof~='mw:File/Thumb'] > figcaption,
      figure[typeof~='mw:File/Frame'] > figcaption,
      .thumbinner,
      .thumbcaption,
      div.thumb,
      .wikitable,
      .catlinks,
      .mw-footer,
      #footer,
      #footer-icons a,
      .vector-pinnable-header-toggle-button:hover,
      .vector-pinnable-header,
      .cdx-button:enabled:not(.cdx-button--weight-primary),
      .cdx-button.cdx-button--fake-button--enabled:not(.cdx-button--weight-primary),
      .cdx-text-input__input:enabled:read-only {
        background-color: ${bg} !important;
      }

      .wikitable > tr > th,
      .wikitable > * > tr > th {
        background-color: ${th} !important;
      }
    `;

    const light = canvas('#ffffff', '#f7f7f7');
    const night = canvas('#101418', '#27292d');

    const css = `
      html.skin-theme-clientpref-night { ${night} }
      @media (prefers-color-scheme: dark) {
        html.skin-theme-clientpref-os { ${night} }
        html:not(.skin-theme-clientpref-night):not(.skin-theme-clientpref-os) { ${light} }
      }
      @media not (prefers-color-scheme: dark) {
        html:not(.skin-theme-clientpref-night) { ${light} }
      }
    `;

    function apply() {
      if (document.getElementById(STYLE_ID)) return;
      const style = document.createElement('style');
      style.id = STYLE_ID;
      style.textContent = css;
      (document.head || document.documentElement).appendChild(style);
    }

    apply();
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', apply, { once: true });
    }
    return;
  }

  // ---------------------------------------------------------------------------
  // youtube-no-translate-button
  // ---------------------------------------------------------------------------
  if (host === 'www.youtube.com') {
    onReady(function youtubeNoTranslateButton() {
      function removeTranslateButtons() {
        document.querySelectorAll('ytd-tri-state-button-view-model.translate-button')
          .forEach((el) => el.remove());
      }

      removeTranslateButtons();

      const observer = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
          for (const node of mutation.addedNodes) {
            if (node.nodeType === Node.ELEMENT_NODE) {
              if (node.querySelectorAll) {
                node.querySelectorAll('ytd-tri-state-button-view-model.translate-button')
                  .forEach((el) => el.remove());
              }
              if (node.matches && node.matches('ytd-tri-state-button-view-model.translate-button')) {
                node.remove();
              }
            }
          }
        }
      });

      observer.observe(document.body, { childList: true, subtree: true });
    });
    return;
  }

  // ---------------------------------------------------------------------------
  // nexus-download-gallery-button
  // ---------------------------------------------------------------------------
  if (host === 'www.nexusmods.com') {
    onReady(function nexusDownloadGalleryButton() {
      const mod = location.pathname.match(/^\/[^/]+\/mods\/(\d+)\/?$/)?.[1];
      const gallery = document.querySelector('#sidebargallery');
      if (!mod || !gallery || gallery.querySelector('[data-zen-nexus-gallery]')) return;

      // LightGallery uses these attributes in order. The nested img holds only a thumbnail.
      const originals = new Map();
      for (const item of gallery.querySelectorAll('ul.thumbgallery > li.thumb:not(.clone)')) {
        for (const url of [item.dataset.downloadUrl, item.getAttribute('href'), item.dataset.src]) {
          const file = url?.match(/^https:\/\/staticdelivery\.nexusmods\.com\/mods\/\d+\/images\/(?:\d+\/)?([\w.-]+\.(?:jpe?g|png|gif|webp|avif))(?:\?[^#]*)?$/i);
          if (!file) continue;
          originals.set(url, file[1]);
          break;
        }
      }
      const images = [...originals];
      if (!images.length) return;

      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('data-zen-nexus-gallery', '');
      button.style.cssText = 'position:absolute;top:12px;left:12px;z-index:3;display:grid;place-items:center;width:36px;height:36px;padding:0;border:0;border-radius:4px;background:#171717d9;color:white;cursor:pointer';

      function label(title, path) {
        button.title = title;
        button.setAttribute('aria-label', title);
        button.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + path + '"/></svg>';
      }

      const download = 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5';
      label('Download all gallery images', download);
      button.addEventListener('click', async (event) => {
        event.stopPropagation();
        if (button.disabled) return;
        button.disabled = true;
        button.style.cursor = 'wait';
        let failed = 0;
        const width = Math.max(3, String(images.length).length);
        for (const [i, [url, file]] of images.entries()) {
          const name = String(i + 1).padStart(width, '0') + '-' + mod + '-' + file;
          label('Downloading ' + (i + 1) + ' of ' + images.length, 'M12 6v6l4 2M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0');
          try {
            await new Promise((resolve, reject) => {
              GM_download({ url, name, saveAs: false, timeout: 30000, onload: resolve, onerror: reject, ontimeout: reject });
            });
          } catch {
            failed++;
          }
        }
        button.disabled = false;
        button.style.cursor = 'pointer';
        if (failed) label(failed + ' of ' + images.length + ' failed. Download all again', 'M12 4v10m0 5v1');
        else label('Downloaded ' + images.length + (images.length === 1 ? ' image' : ' images') + '. Download again', 'M4 12l5 5L20 6');
      });
      gallery.appendChild(button);
    });
  }

  // ---------------------------------------------------------------------------
  // nexus-download-posts-button
  // ---------------------------------------------------------------------------
  if (host === 'www.nexusmods.com') {
    onReady(function nexusDownloadPostsButton() {
      const BUTTON = 'data-zen-nexus-posts';
      const GAP_MS = 1000;
      const RETRY_MS = [5000, 20000];
      const TIMEOUT_MS = 30000;
      const PAGE_SIZE = 10;
      const SVG = (path) =>
        '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:middle"><path d="' + path + '"/></svg>';
      const DOWNLOAD = SVG('M12 3v12m0 0l-5-5m5 5l5-5M4 21h16');
      const STOP = SVG('M6 6h12v12H6z');

      // The save in progress, if any. It outlives the button, which Nexus redraws on every page change.
      let job = null;
      let notice = '';

      // ---------------------------------------------------------------------------
      // The page
      // ---------------------------------------------------------------------------

      // What the Posts tab asks Nexus for, read from the tab's own link.
      function target() {
        const mod = location.pathname.match(/^\/([^/]+)\/mods\/(\d+)/);
        const tab = document.querySelector('#mod-page-tab-posts a[data-target*="CommentContainer"]');
        if (!mod || !tab) return null;
        const query = new URL(tab.getAttribute('data-target'), location.origin).searchParams;
        const ids = ['game_id', 'object_id', 'object_type', 'thread_id'].map((key) => [key, query.get(key)]);
        if (ids.some(([, value]) => !/^\d+$/.test(value || ''))) return null;
        const text = (selector) => (document.querySelector(selector)?.textContent || '').trim();
        return {
          game: mod[1],
          mod: mod[2],
          name: text('#pagetitle h1') || document.title,
          version: text('li.stat-version .stat'),
          uploader: text('#fileinfo .sideitem a[href*="/users/"]'),
          query: ids.concat([['tabbed', 1], ['skip_opening_post', 0], ['page_size', PAGE_SIZE]])
            .map(([key, value]) => key + ':' + value).join(','),
        };
      }

      // ---------------------------------------------------------------------------
      // Markdown
      // ---------------------------------------------------------------------------

      // A comment's HTML as Markdown. Code and quotes are set aside while the rest is tidied,
      // and a line the writer began like a heading or a quote is escaped, so it cannot pass for one.
      function toMarkdown(root) {
        const kept = [];
        const keep = (s) => '\n\n\u0000' + (kept.push(s) - 1) + '\u0000\n\n';

        function children(el, pre) {
          let out = '';
          for (const child of el.childNodes) out += render(child, pre);
          return out;
        }

        function render(node, pre) {
          if (node.nodeType === 3) {
            const s = node.data.replace(/[\u0000\uFEFF]/g, '');
            return pre ? s : s.replace(/[\s\u00a0]+/g, ' ');
          }
          if (node.nodeType !== 1) return '';
          const tag = node.localName;
          const has = (c) => node.classList.contains(c);
          if (tag === 'br') return '\n';
          if (tag === 'script' || tag === 'style' || tag === 'svg' || has('bbc_spoiler_show')) return '';
          if (pre) return children(node, true);
          if (tag === 'pre' || tag === 'code') {
            const code = children(node, true).replace(/^\n+|\n+$/g, '');
            const ticks = Math.max(0, ...(code.match(/`+/g) || []).map((t) => t.length));
            if (tag === 'code' && !code.includes('\n') && !ticks) return '`' + code + '`';
            const fence = '`'.repeat(Math.max(3, ticks + 1));
            return keep(fence + '\n' + code + '\n' + fence);
          }
          if (tag === 'img') {
            const src = node.getAttribute('src') || '';
            const face = src.match(/\/emoticons\/(?:[^/]+\/)*(\w+)\.\w+$/);
            return face ? ':' + face[1] + ':' : src ? '![](' + absolute(src) + ')' : '';
          }
          if (tag === 'iframe' || tag === 'video') {
            const src = node.getAttribute('src') || node.querySelector('source')?.getAttribute('src');
            return src ? ' ' + absolute(src) + ' ' : '';
          }
          if (tag === 'a') {
            const href = node.getAttribute('href');
            const label = children(node).trim();
            if (!href || href.startsWith('javascript:') || href === '#') return label;
            const url = absolute(href);
            return !label || label === href || label === url ? url : '[' + label + '](' + url + ')';
          }
          if (tag === 'blockquote') {
            return keep(finish(children(node)).replace(/^/gm, '> '));
          }
          if (tag === 'li') {
            const list = node.parentElement;
            const ordered = list.localName === 'ol' || list.classList.contains('content_list_ordered');
            const n = [...list.children].filter((c) => c.localName === 'li').indexOf(node) + 1;
            return '\n' + (ordered ? n + '. ' : '- ') + children(node).trim();
          }
          if (has('wbbtab')) return '\t';
          const inner = children(node);
          return /^(div|p|ul|ol|figure|table|tr|h[1-6])$/.test(tag) ? '\n' + inner + '\n' : inner;
        }

        function finish(s) {
          return s
            .replace(/ *\n */g, '\n')
            .replace(/\n{3,}/g, '\n\n')
            .trim()
            .replace(/^(#|>|```|~~~)/gm, '\\$1')
            .replace(/\u0000(\d+)\u0000/g, (_, i) => kept[i]);
        }

        return root ? finish(children(root)) : '';
      }

      function absolute(url) {
        try {
          return new URL(url, 'https://www.nexusmods.com/').href;
        } catch {
          return url;
        }
      }

      // ---------------------------------------------------------------------------
      // Reading the pages
      // ---------------------------------------------------------------------------

      // Adds the comments not seen yet, by ID, and says how many there were.
      function collect(doc, comments) {
        let added = 0;
        for (const li of doc.querySelectorAll('li.comment[id^="comment-"]')) {
          const id = li.id.slice(8);
          if (comments.has(id)) continue;
          const own = (selector) => li.querySelector(':scope > ' + selector);
          const locked = own('.comment-content > .locked');
          const time = own('.comment-content > time[data-date]');
          const parent = li.parentElement.closest('li.comment');
          comments.set(id, {
            id,
            parent: parent ? parent.id.slice(8) : null,
            author: (own('.comment-head .comment-name')?.textContent || 'unknown').replace(/\s+/g, ' ').trim(),
            date: time ? new Date(time.dataset.date * 1000).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : 'no date',
            marks: [
              li.classList.contains('comment-author') && 'mod author',
              li.classList.contains('comment-sticky') && 'sticky',
              locked && locked.style.display !== 'none' && 'locked',
            ].filter(Boolean),
            text: toMarkdown(own('.comment-content > .comment-content-text')),
          });
          added++;
        }
        return added;
      }

      // One page, or why it could not be read. A challenge or sign-in page has no comment list.
      function request(url, page, run) {
        return new Promise((resolve) => {
          const xhr = new XMLHttpRequest();
          run.xhr = xhr;
          xhr.open('GET', url);
          xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
          xhr.timeout = TIMEOUT_MS;
          xhr.onload = () => {
            if (xhr.status !== 200) return resolve({ error: 'HTTP ' + xhr.status });
            const doc = new DOMParser().parseFromString(xhr.responseText, 'text/html');
            if (!doc.querySelector('#comment-container')) return resolve({ error: 'no comment list in the reply' });
            const shown = doc.querySelector('.page-selected');
            if (shown && Number(shown.textContent) !== page) return resolve({ error: 'Nexus sent another page' });
            resolve({ doc });
          };
          xhr.onerror = () => resolve({ error: 'network error' });
          xhr.ontimeout = () => resolve({ error: 'timed out' });
          xhr.onabort = () => resolve({ error: 'stopped' });
          xhr.send();
        });
      }

      function sleep(ms, run) {
        return new Promise((resolve) => {
          if (run.stopped) return resolve();
          const timer = setTimeout(resolve, ms);
          run.wake = () => {
            clearTimeout(timer);
            resolve();
          };
        });
      }

      // A page, asked again after a refusal; null once it is given up or the run is stopped.
      async function read(run, page) {
        const url = '/Core/Libs/Common/Widgets/CommentContainer?RH_CommentContainer=' + run.query + ',page:' + page;
        for (let attempt = 0; !run.stopped; attempt++) {
          const reply = await request(url, page, run);
          await sleep(GAP_MS, run);
          if (reply.doc) return reply.doc;
          if (run.stopped) break;
          if (attempt === RETRY_MS.length) {
            run.failure = 'page ' + page + ': ' + reply.error;
            break;
          }
          await sleep(RETRY_MS[attempt], run);
        }
        return null;
      }

      function take(run, doc) {
        const count = doc.querySelector('#comment-count[data-comment-count]');
        if (count) run.shown = /^\d+$/.test(count.dataset.commentCount) ? Number(count.dataset.commentCount) : null;
        // The pager links the last page, and the page it is on has its number as text.
        run.total = Math.max(1, ...[...doc.querySelectorAll('.pagination a')].map((link) =>
          Number((link.getAttribute('onclick') || '').match(/'page',\s*'(\d+)'/)?.[1] || link.textContent) || 0));
        return collect(doc, run.comments);
      }

      // Nexus leaves pinned posts out of its count, so they are left out when checking against it.
      function pinned(run) {
        return [...run.comments.values()].filter((c) => !c.parent && c.marks.includes('sticky')).length;
      }

      // How many comments Nexus counts and the pages have not given.
      function missing(run) {
        return run.shown === null ? 0 : run.shown - (run.comments.size - pinned(run));
      }

      async function save(info) {
        const run = { query: info.query, comments: new Map(), read: new Set(), total: 1, shown: null, failure: '', stopped: false, checking: false, checked: false };
        job = run;
        notice = '';
        try {
          for (let page = 1; page <= run.total; page++) {
            run.page = page;
            label();
            const doc = await read(run, page);
            if (!doc) break;
            run.read.add(page);
            take(run, doc);
          }
          if (run.read.size >= run.total && missing(run) > 0) await check(run);
          const complete = download(info, run);
          const expected = run.shown === null ? '?' : run.shown + pinned(run);
          notice = complete && missing(run) > 0
            ? 'Saved ' + run.comments.size + ', all Nexus shows'
            : (complete ? 'Saved ' : 'Saved, incomplete: ') + run.comments.size + ' of ' + expected;
        } catch (error) {
          console.error('nexus-download-posts-button', error);
          notice = 'Save failed: ' + error.message;
        } finally {
          job = null;
          label();
        }
      }

      // A comment deleted during the read moves later threads back, onto pages already read, so every
      // page is read once more. Then a comment that got a reply, and jumped to page 1 behind the reader,
      // is looked for there until a page adds nothing. Both end once nothing is missing, but pages that
      // appeared meanwhile are still read. run.checked says the look for the missing ones finished.
      async function check(run) {
        run.checking = true;
        const visit = async (page) => {
          run.page = page;
          label();
          const doc = await read(run, page);
          if (!doc) return null;
          run.read.add(page);
          return take(run, doc);
        };
        for (let page = 1; page <= run.total && missing(run) > 0; page++) {
          if ((await visit(page)) === null) return;
        }
        let added = 1;
        for (let page = 1; page <= run.total && missing(run) > 0 && added; page++) {
          added = await visit(page);
          if (added === null) return;
        }
        for (let page = 1; page <= run.total; page++) {
          if (!run.read.has(page) && (await visit(page)) === null) return;
        }
        run.checked = !added;
      }

      // ---------------------------------------------------------------------------
      // The file
      // ---------------------------------------------------------------------------

      function ranges(numbers) {
        const out = [];
        for (let i = 0; i < numbers.length; i++) {
          const from = numbers[i];
          while (numbers[i + 1] === numbers[i] + 1) i++;
          out.push(from === numbers[i] ? String(from) : from + '-' + numbers[i]);
        }
        return out.join(', ');
      }

      function write(info, run, saved) {
        const unread = [];
        for (let page = 1; page <= run.total; page++) if (!run.read.has(page)) unread.push(page);
        const why = [];
        const short = missing(run);
        const cause = run.failure ? ' (gave up at ' + run.failure + ')' : ' (stopped by the button)';
        if (unread.length) {
          why.push('pages not read: ' + (run.read.size ? ranges(unread) : 'all') + cause);
        } else if (short > 0 && !run.checked && (run.failure || run.stopped)) {
          why.push('every page was read once, but the check was not finished' + cause);
        }
        if (run.shown === null) why.push('Nexus showed no comment count');
        else if (short > 0 && !run.checked) why.push(short + ' fewer comments than Nexus counts');

        const lines = [
          '# ' + info.name + ': Nexus posts',
          '',
          '- Status: ' + (why.length ? 'INCOMPLETE, ' + why.join('; ') : 'complete'),
          '- Mod: https://www.nexusmods.com/' + info.game + '/mods/' + info.mod,
          '- Version: ' + (info.version || 'not shown'),
          '- Saved: ' + saved,
          '- Comments Nexus counts: ' + (run.shown ?? 'not shown'),
          '- Comments saved: ' + run.comments.size + ' (' + pinned(run) + ' pinned, which Nexus does not count)',
          ...(run.checked && short > 0 ? ["- Nexus's counter says " + short + ' more, on none of its pages'] : []),
          '- Pages read: ' + (run.total - unread.length) + ' of ' + (run.read.size ? run.total : 'unknown'),
          '',
        ];

        const replies = new Map();
        for (const comment of run.comments.values()) {
          const key = run.comments.has(comment.parent) ? comment.parent : null;
          if (!replies.has(key)) replies.set(key, []);
          replies.get(key).push(comment);
        }
        // A pinned post carries no author mark, so the uploader's name and names marked elsewhere stand in.
        const authors = new Set([info.uploader, ...[...run.comments.values()]
          .filter((c) => c.marks.includes('mod author')).map((c) => c.author)].filter(Boolean));
        for (const comment of run.comments.values()) {
          if (comment.marks.includes('sticky') && !comment.marks.includes('mod author') && authors.has(comment.author)) {
            comment.marks.unshift('mod author');
          }
        }

        const add = (comment, depth) => {
          const quote = '> '.repeat(depth);
          const head = '### ' + [comment.author, comment.date, ...comment.marks, '#' + comment.id].join(' · ');
          const block = [head, '', ...(comment.text || '(no text)').split('\n')];
          lines.push(...block.map((line) => (quote + line).trimEnd()), '');
          for (const reply of replies.get(comment.id) || []) add(reply, depth + 1);
        };
        for (const comment of replies.get(null) || []) add(comment, 0);
        return { text: lines.join('\n'), complete: !why.length };
      }

      function download(info, run) {
        const now = new Date();
        const two = (n) => String(n).padStart(2, '0');
        const date = now.getFullYear() + '-' + two(now.getMonth() + 1) + '-' + two(now.getDate());
        const file = write(info, run, date + ' ' + two(now.getHours()) + ':' + two(now.getMinutes()));
        const url = URL.createObjectURL(new Blob([file.text], { type: 'text/markdown;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = 'nexus-' + info.game + '-' + info.mod + '-posts-' + date + '.md';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        return file.complete;
      }

      // ---------------------------------------------------------------------------
      // The button
      // ---------------------------------------------------------------------------

      function label() {
        const button = document.querySelector('[' + BUTTON + ']');
        if (!button) return;
        const progress = !job ? '' : (job.checking ? 'Checking ' : '') + job.page + '/' + (job.checking || job.page > 1 ? job.total : '…');
        const title = job ? 'Stop and save (' + progress + ')' : notice || 'Save all posts as Markdown';
        const html = job ? STOP + ' ' + progress : DOWNLOAD + (notice ? ' ' + notice : '');
        if (button.title !== title) {
          button.title = title;
          button.setAttribute('aria-label', title);
          button.innerHTML = html;
        }
      }

      function click(event) {
        event.preventDefault();
        event.stopPropagation();
        if (job) {
          job.stopped = true;
          job.wake?.();
          job.xhr?.abort();
          return;
        }
        const info = target();
        if (info) save(info);
      }

      function place() {
        const heading = document.querySelector('#comment-container #comment-count');
        if (!heading || heading.querySelector('[' + BUTTON + ']') || heading.closest('.mfp-content') || !target()) return;
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute(BUTTON, '');
        button.style.cssText = 'margin:0 0 0 12px;padding:0;border:0;background:none;color:inherit;font:inherit;line-height:24px;vertical-align:middle;cursor:pointer';
        button.addEventListener('click', click);
        heading.appendChild(button);
        label();
      }

      place();
      new MutationObserver(place).observe(document.documentElement, { childList: true, subtree: true });
    });
    return;
  }

  // ---------------------------------------------------------------------------
  // X / Twitter bundle
  // ---------------------------------------------------------------------------
  if (host === 'x.com' || host === 'twitter.com') {
    // CSS-only hide rules (injected at document-start)
    GM_addStyle(`
      /* x-clean-left-sidebar */
      nav > a[href="/i/calls"],
      nav > a[href^="/i/jf/creators/studio"],
      nav > a[href="/i/premium_sign_up"],

      /* x-hide-analytics-banner */
      div:has(> div > [role="button"]):has(> div > div img[src*="/premium_nux/analytics"]),
      div:has(> div > [role="button"]):has(> div > div > a[href^="/i/account_analytics"]),

      /* x-hide-creator-subscribe-button */
      div:has(> button[data-testid$="-subscribe"]),
      span:has(> a[href$="/creator-subscriptions/subscribe"]),
      a[href$="/creator-subscriptions/subscribe"],

      /* x-hide-floating-chat-button */
      [data-testid="chat-drawer-root"],
      [data-slot="xds-dock-window"][data-closed]:has(> button[data-slot="xds-dock-launcher"] svg[data-icon="icon-chat"]),
      button[data-slot="xds-dock-launcher"]:has(svg[data-icon="icon-chat"]),

      /* x-hide-floating-grok-button */
      [data-testid="GrokDrawer"]:has(> button[data-testid="GrokDrawerHeader"]),
      [data-testid="GrokDrawer"]:has([data-testid="GrokDrawerHeader"] > :is(button, [role="button"])),
      [data-slot="xds-dock-window"][data-closed]:has(> button[data-slot="xds-dock-launcher"] svg[data-icon="icon-logo-grok"]),
      button[data-slot="xds-dock-launcher"]:has(svg[data-icon="icon-logo-grok"]),

      /* x-hide-get-verified-button */
      [data-testid="UserName"] a[href^="/i/verified-choose"],
      [data-testid="UserName"] a[href^="/i/premium_sign_up"],
      main span:has(> h1) + span a[href^="/i/verified-choose"],
      main span:has(> h1) + span a[href^="/i/premium_sign_up"],
      main span:has(> h1) + span button,

      /* x-hide-grok-ad */
      [role="complementary"]:has(> div > a[href^="/i/premium_sign_up?"][href*="chat%2Fbots"]),

      /* x-hide-grok-button */
      nav > a[href="/i/grok"],
      article [role="group"]:has([data-testid="reply"]) button:has(svg[data-icon="icon-logo-grok"]),
      article div:has(> [data-engagement-action="reply"]) button:has(svg[data-icon="icon-logo-grok"]),
      article div:not([data-zenscripts-header-slot]):has(> button:not([data-testid]) svg):has(+ div button[data-testid="caret"]),
      article span:not([data-zenscripts-header-slot]):has(> button svg[data-icon="icon-logo-grok"]):has(+ button[data-slot="xds-menu-trigger"]),

      /* x-hide-not-verified-banner */
      [data-testid="primaryColumn"] div:has(> div > a[href^="/i/premium_sign_up"]),
      main div:has(> [class*="callout"] a[href^="/i/premium_sign_up"]),

      /* x-hide-subscribe-button */
      [data-testid="sidebarColumn"] div:has(> aside a[href^="/i/premium_sign_up"]),
      aside section:has(a[href^="/i/premium_sign_up"]),

      /* x-hide-whats-happening */
      [data-testid="sidebarColumn"] div:has(> section[role="region"] > [aria-label="Timeline: Trending now"]),
      [data-testid="sidebarColumn"] div:has(> section[role="region"] [data-testid="trend"]),
      [data-testid="sidebarColumn"] div:has(> section[role="region"] a[href="/explore"]),
      [data-testid="sidebarColumn"] div:has(> section[role="region"] a[href^="/explore/"]),
      [data-testid="sidebarColumn"] div:has(> section[role="region"] a[href^="/i/trends"]),
      aside section:has(a[href*="vertical=trends"]),
      aside section:has(a[href="/explore"]),
      aside section:has(a[href^="/explore/"]),
      aside section:has(a[href^="/i/trends"]) {
        display: none !important;
      }
    `);

    // 2px round strokes on X's 24x24 grid.
    const IMAGE_PATHS = [
      'M20 11V7A2 2 0 0 0 18 5H6A2 2 0 0 0 4 7V17A2 2 0 0 0 6 19H12',
      'M9.5 8.5a1 1 0 1 1 -2 0 1 1 0 1 1 2 0z',
      'M7.25 15.5L9.5 13.25L11 14.75L14.125 11.625L15.5 13',
      'M18 15V21M15.5 18.5L18 21L20.5 18.5',
    ];
    const VIDEO_PATHS = [
      'M11.75 18H6A2 2 0 0 1 4 16V6A2 2 0 0 1 6 4H17A2 2 0 0 1 19 6V10',
      'M9 8L14 11L9 14Z',
      'M17.5 13V20M15 17.5L17.5 20L20 17.5',
    ];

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

    function gmGet(url, responseType) {
      return new Promise((resolve, reject) => {
        GM_xmlhttpRequest({
          method: 'GET',
          url,
          responseType,
          onload: (res) => {
            if (res.status >= 200 && res.status < 300) {
              resolve(responseType === 'blob' ? res.response : res.responseText);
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

    function buildButtonSlot(group, article, bookmark, opts) {
      const { bookmarkBtn, slot: templateSlot } = bookmark;
      const shareBtn =
        group.querySelector('button[aria-haspopup="menu"]:not([data-testid])') ||
        group.querySelector('button[aria-label*="Share"]');

      const cloneSlot = templateSlot.cloneNode(true);
      cloneSlot.setAttribute(opts.slotAttr, '1');
      const actionWrap = cloneSlot.querySelector('[data-engagement-action]');
      if (actionWrap) actionWrap.removeAttribute('data-engagement-action');
      if (cloneSlot.hasAttribute('data-engagement-action')) {
        cloneSlot.removeAttribute('data-engagement-action');
      }

      const btn = cloneSlot.querySelector('button');
      if (!btn) return null;

      btn.removeAttribute('id');
      btn.removeAttribute('data-base-ui-tooltip-trigger');
      btn.removeAttribute('aria-pressed');
      btn.setAttribute('data-testid', opts.testId);
      btn.setAttribute('type', 'button');
      btn.setAttribute('aria-label', opts.label);
      btn.setAttribute('title', opts.label);
      btn.removeAttribute('aria-expanded');
      btn.removeAttribute('aria-haspopup');

      if (btn.classList.contains('text-brand')) {
        btn.classList.remove('text-brand');
        btn.classList.add('text-secondary');
      }

      const inner = btn.querySelector('div[dir="ltr"]');
      if (inner) {
        if (bookmarkBtn.getAttribute('data-testid') === 'removeBookmark') {
          const neutralSource =
            (shareBtn && shareBtn.querySelector('div[dir="ltr"]')) ||
            group.querySelector('button[data-testid="reply"] div[dir="ltr"]');
          if (neutralSource && neutralSource.style.color) {
            inner.style.color = neutralSource.style.color;
          }
        }
        for (const child of Array.from(inner.children)) {
          if (!child.matches('svg') && !child.querySelector('svg')) child.remove();
        }
      }

      const svg = btn.querySelector('svg');
      if (svg) {
        const svgParent = svg.parentElement;
        if (svgParent && svgParent !== btn) {
          for (const child of Array.from(svgParent.children)) {
            if (child === svg) continue;
            if (child === svg.previousElementSibling && child.tagName === 'DIV' && !child.textContent.trim()) {
              child.setAttribute(opts.circleAttr, '1');
              continue;
            }
            child.remove();
          }
        }
        const g = svg.querySelector('g') || svg;
        while (g.firstChild) g.removeChild(g.firstChild);
        // X's clone is a filled icon; these are 2px strokes on the same 24x24 grid.
        svg.setAttribute('viewBox', '0 0 24 24');
        for (const d of opts.paths) {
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
          success = await opts.onClick(article);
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

    // Styles for both download buttons
    const IMG_TESTID = 'x-img-dl-btn';
    const IMG_SLOT_ATTR = 'data-x-img-dl-slot';
    const IMG_CIRCLE_ATTR = 'data-x-img-dl-circle';
    const VID_TESTID = 'x-vid-dl-btn';
    const VID_SLOT_ATTR = 'data-x-vid-dl-slot';
    const VID_CIRCLE_ATTR = 'data-x-vid-dl-circle';

    GM_addStyle(`
      button[data-testid="${IMG_TESTID}"]:hover > div,
      button[data-testid="${IMG_TESTID}"]:focus-visible > div,
      button[data-testid="${VID_TESTID}"]:hover > div,
      button[data-testid="${VID_TESTID}"]:focus-visible > div {
        color: rgb(29, 155, 240) !important;
      }
      button[data-testid="${IMG_TESTID}"]:hover [${IMG_CIRCLE_ATTR}],
      button[data-testid="${IMG_TESTID}"]:focus-visible [${IMG_CIRCLE_ATTR}],
      button[data-testid="${VID_TESTID}"]:hover [${VID_CIRCLE_ATTR}],
      button[data-testid="${VID_TESTID}"]:focus-visible [${VID_CIRCLE_ATTR}] {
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

    // x-download-images-button helpers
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

    async function downloadTweetImages(article) {
      const { username, tweetId } = getTweetMeta(article);
      const images = getOwnImages(article, tweetId);
      if (!images.length) return;

      try {
        const idPart = tweetId || String(Date.now());
        for (let i = 0; i < images.length; i++) {
          const { url, ext } = images[i];
          const filename = `${username}_${idPart}_${i + 1}.${ext}`;
          const blob = await gmGet(url, 'blob');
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

    // x-download-videos-button helpers
    function countOwnVideos(article) {
      // A live broadcast has no file to save. Its player lies under an empty link to it.
      const live = article.querySelectorAll('a[href^="/i/broadcasts/"]');
      if (Array.from(live).some((a) => !a.textContent && !isInsideQuote(a, article))) return 0;

      const raw = Array.from(
        article.querySelectorAll(
          'video, [data-testid="videoComponent"], [data-testid="videoPlayer"], img[src*="video_thumb"]'
        )
      ).filter((el) => !isInsideQuote(el, article));

      const kept = [];
      for (const el of raw) {
        if (kept.some((other) => other === el || other.contains(el) || el.contains(other))) {
          continue;
        }
        kept.push(el);
      }
      return kept.length;
    }

    function getDirectVideoUrls(article) {
      const videos = article.querySelectorAll('video');
      const seen = new Set();
      const out = [];
      for (const v of videos) {
        if (isInsideQuote(v, article)) continue;
        const src = v.currentSrc || v.src || '';
        if (!/^https:\/\/.*\.mp4(\?|$)/i.test(src)) continue;
        let key;
        try {
          key = new URL(src).pathname;
        } catch {
          continue;
        }
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ url: src, ext: 'mp4' });
      }
      return out;
    }

    function resolutionArea(url) {
      const m = String(url).match(/\/(\d{2,5})x(\d{2,5})\//);
      return m ? Number(m[1]) * Number(m[2]) : 0;
    }

    function pickBestMp4(variants) {
      if (!Array.isArray(variants)) return null;
      const mp4s = variants
        .filter((v) => v && v.url && (v.content_type === 'video/mp4' || /\.mp4(\?|$)/i.test(v.url)))
        .map((v) => ({
          url: v.url,
          bitrate: typeof v.bitrate === 'number' ? v.bitrate : -1,
          area: resolutionArea(v.url),
        }));
      mp4s.sort((a, b) => b.bitrate - a.bitrate || b.area - a.area);
      return mp4s[0] ? mp4s[0].url : null;
    }

    async function fetchVideosFromSyndication(tweetId) {
      const token = ((Number(tweetId) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, '');
      const url = `https://cdn.syndication.twimg.com/tweet-result?id=${tweetId}&token=${token}`;
      const text = await gmGet(url, 'text');
      const data = JSON.parse(text);

      const mediaList = Array.isArray(data.mediaDetails)
        ? data.mediaDetails
        : data.extended_entities && Array.isArray(data.extended_entities.media)
          ? data.extended_entities.media
          : [];

      const out = [];
      const seen = new Set();
      for (const [index, m] of mediaList.entries()) {
        if (!m || !m.video_info || !Array.isArray(m.video_info.variants)) continue;
        const best = pickBestMp4(m.video_info.variants);
        if (!best || seen.has(best)) continue;
        seen.add(best);
        out.push({ url: best, ext: 'mp4', n: index + 1 });
      }
      if (!out.length && data.video && Array.isArray(data.video.variants)) {
        const best = pickBestMp4(data.video.variants);
        if (best) out.push({ url: best, ext: 'mp4', n: 1 });
      }
      return out;
    }

    async function fetchVideosFromFxTwitter(tweetId) {
      const text = await gmGet(`https://api.fxtwitter.com/status/${tweetId}`, 'text');
      const data = JSON.parse(text);
      const videos = data && data.tweet && data.tweet.media && data.tweet.media.videos;
      if (!Array.isArray(videos)) return [];
      const out = [];
      const seen = new Set();
      for (const v of videos) {
        if (!v || typeof v.url !== 'string' || seen.has(v.url)) continue;
        seen.add(v.url);
        const n = (data.tweet.media.all || videos).findIndex((m) => m.url === v.url) + 1;
        out.push({ url: v.url, ext: 'mp4', n });
      }
      return out;
    }

    async function resolveTweetVideos(article, tweetId) {
      const direct = getDirectVideoUrls(article);
      if (direct.length) return direct;
      return tweetId ? fetchTweetVideos(tweetId) : [];
    }

    async function fetchTweetVideos(tweetId) {
      try {
        const synd = await fetchVideosFromSyndication(tweetId);
        if (synd.length) return synd;
      } catch (err) {
        console.warn('[X video download] Syndication lookup failed, trying fallback:', err);
      }

      return fetchVideosFromFxTwitter(tweetId);
    }

    async function downloadTweetVideos(article) {
      const { username, tweetId } = getTweetMeta(article);

      try {
        const videos = await resolveTweetVideos(article, tweetId);
        if (!videos.length) {
          console.error('[X video download] No downloadable video URL found for tweet', tweetId);
          return;
        }
        const idPart = tweetId || String(Date.now());
        for (let i = 0; i < videos.length; i++) {
          const { url, ext } = videos[i];
          const filename = `${username}_${idPart}_${i + 1}.${ext}`;
          const blob = await gmGet(url, 'blob');
          if (!blob?.size) throw new Error('Empty download');
          triggerBlobDownload(blob, filename);
          if (i + 1 < videos.length) {
            await new Promise((r) => setTimeout(r, 150));
          }
        }
        return true;
      } catch (err) {
        console.error('[X video download]', err);
      }
    }

    const fetchImageBlob = (url) => gmGet(url, 'blob');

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
      const json = await fetchImageBlob(`https://cdn.syndication.twimg.com/tweet-result?id=${tweetId}&token=${token}`);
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
        triggerBlobDownload(await fetchImageBlob(image.url), `${username}_${tweetId}_${image.index}.${image.ext}`);
      } catch (err) {
        console.error('[X image download]', err);
      } finally {
        viewerImageBusy = false;
      }
    }

    let viewerVideoBusy = false;

    async function downloadViewerVideo({ username, tweetId, kind, n }) {
      if (viewerVideoBusy) return;
      viewerVideoBusy = true;
      try {
        let videos = await fetchVideosFromSyndication(tweetId).catch(() => null);
        // An open photo needs no second service; a failed or empty answer for a video does.
        if (!videos || (kind === 'video' && !videos.length)) videos = await fetchVideosFromFxTwitter(tweetId);
        // n counts all of the post's media, photos included; no match means a photo is open.
        const i = videos.findIndex((v) => v.n === n);
        if (i < 0) return;
        triggerBlobDownload(await gmGet(videos[i].url, 'blob'), `${username}_${tweetId}_${i + 1}.${videos[i].ext}`);
      } catch (err) {
        console.error('[X video download]', err);
      } finally {
        viewerVideoBusy = false;
      }
    }

    function processArticle(article) {
      if (!article || !article.isConnected) return;
      const group = getActionBar(article);
      if (!group) return;

      const { tweetId } = getTweetMeta(article);
      const images = getOwnImages(article, tweetId);
      const videoCount = countOwnVideos(article);

      const existingImgSlot = group.querySelector(`[${IMG_SLOT_ATTR}]`);
      const existingVidSlot = group.querySelector(`[${VID_SLOT_ATTR}]`);

      if (!images.length && existingImgSlot) existingImgSlot.remove();
      if (!videoCount && existingVidSlot) existingVidSlot.remove();
      if (!images.length && !videoCount) return;

      const bookmark = bookmarkSlotOf(group);
      if (!bookmark || !bookmark.slot) return;

      let imgSlot = existingImgSlot;
      if (images.length) {
        const label = images.length > 1 ? 'Download images' : 'Download image';
        imgSlot =
          existingImgSlot ||
          buildButtonSlot(group, article, bookmark, {
            slotAttr: IMG_SLOT_ATTR,
            testId: IMG_TESTID,
            circleAttr: IMG_CIRCLE_ATTR,
            paths: IMAGE_PATHS,
            label,
            onClick: downloadTweetImages,
          });
        if (imgSlot) {
          syncDownload(imgSlot, tweetId);
          if (existingImgSlot) {
            const btn = existingImgSlot.querySelector(`button[data-testid="${IMG_TESTID}"]`);
            if (btn && btn.getAttribute('aria-label') !== label) {
              btn.setAttribute('aria-label', label);
              btn.setAttribute('title', label);
            }
          }
          if (bookmark.slot.nextElementSibling !== imgSlot) {
            bookmark.slot.insertAdjacentElement('afterend', imgSlot);
          }
        }
      }

      if (videoCount) {
        const label = videoCount > 1 ? 'Download videos' : 'Download video';
        const vidSlot =
          existingVidSlot ||
          buildButtonSlot(group, article, bookmark, {
            slotAttr: VID_SLOT_ATTR,
            testId: VID_TESTID,
            circleAttr: VID_CIRCLE_ATTR,
            paths: VIDEO_PATHS,
            label,
            onClick: downloadTweetVideos,
          });
        if (vidSlot) {
          syncDownload(vidSlot, tweetId);
          if (existingVidSlot) {
            const btn = existingVidSlot.querySelector(`button[data-testid="${VID_TESTID}"]`);
            if (btn && btn.getAttribute('aria-label') !== label) {
              btn.setAttribute('aria-label', label);
              btn.setAttribute('title', label);
            }
          }
          const anchor = imgSlot && imgSlot.parentElement === bookmark.slot.parentElement ? imgSlot : bookmark.slot;
          if (anchor.nextElementSibling !== vidSlot) {
            anchor.insertAdjacentElement('afterend', vidSlot);
          }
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
          downloadViewerVideo(viewer);
          return;
        }
        const post = selectedPost();
        if (!post) return;
        for (const testid of [IMG_TESTID, VID_TESTID]) {
          const btn = post.querySelector(`button[data-testid="${testid}"]`);
          if (!btn) continue;
          e.preventDefault();
          btn.click();
        }
      },
      true
    );

    onReady(function initXDownloadButtons() {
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

      scanRoot(document.body);

      const observer = new MutationObserver((mutations) => {
        for (const m of mutations) {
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
        attributeFilter: ['src', 'poster', 'href'],
      });
    });

    // x-copy-link-button and x-copy-content-button: two buttons in each post's header, left of Grok.
    onReady(function initXCopyButtons() {
      const HEADER_SLOT_ATTR = 'data-zenscripts-header-slot';
      const SVG_NS = 'http://www.w3.org/2000/svg';
      const DONE_MS = 1500;
      // The clipboard takes one image, and chat apps upload it as a file, so a 2048px PNG is the
      // size that still fits their limits. Use 'orig' for the full-size file instead.
      const IMAGE_SIZE = 'large';

      // Outline icons on X's own 24x24 grid, drawn with a 2px round stroke like its other icons.
      // Space around the screenshot, in CSS pixels, from the post's visible edge on all four sides (the 12, 24, 48 scale).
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

      const ICONS = {
        screenshot: [
          'M4 9a2 2 0 0 1 2-2h1.5l1.2-2h6.6l1.2 2H18a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z',
          'M12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
        ],
        link: [
          'M11.576 7.05 L13.556 5.07 A3.8 3.8 0 0 1 18.93 10.444 L14.97 14.404 A3.4 3.4 0 0 1 10.162 14.404 L9.56 13.803',
          'M12.424 16.95L10.444 18.93A3.8 3.8 0 0 1 5.07 13.556L9.03 9.596A3.4 3.4 0 0 1 13.838 9.596L14.44 10.197',
        ],
        content: [
          'M8 7.5V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-2',
          'M6 7.5h8a2 2 0 0 1 2 2v8.5a2 2 0 0 1 -2 2H6a2 2 0 0 1 -2 -2V9.5a2 2 0 0 1 2 -2z',
          'M7.5 12h5m-5 3.5h5',
        ],
        done: ['M5 12.5l4.5 4.5L19 7.5'],
        warn: ['M12 3.5l9.5 16.5h-19z', 'M12 10v4.5', 'M12 17.5h.01'],
        error: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7.5v5.5', 'M12 16.5h.01'],
      };

      const SCREENSHOT = { id: 'screenshot', label: 'Screenshot', testid: 'x-screenshot-btn', slotAttr: 'data-x-screenshot-slot', circleAttr: 'data-x-screenshot-circle' };
      const LINK = { id: 'link', label: 'Copy link', testid: 'x-copy-link-btn', slotAttr: 'data-x-copy-link-slot', circleAttr: 'data-x-copy-link-circle' };
      const CONTENT = { id: 'content', label: 'Copy content', testid: 'x-copy-content-btn', slotAttr: 'data-x-copy-content-slot', circleAttr: 'data-x-copy-content-circle' };
      // Left to right, then Grok.
      const FEATURES = [SCREENSHOT, LINK, CONTENT];
      // Marks the button in a Trending story's header, which pictures the story instead of a post.
      const TRENDING_ATTR = 'data-x-screenshot-trending';
      // Marks the button in a profile's header, which pictures that header.
      const PROFILE_ATTR = 'data-x-screenshot-profile';
      const FLOW_ATTR = 'data-x-screenshot-flow';
      const MARGIN_ATTR = 'data-x-screenshot-margin';
      const TRENDING_PATH = /^\/i\/trending\/(\d+)/;

      GM_addStyle(
        FEATURES.map((f) => `
          button[data-testid="${f.testid}"]:not([${TRENDING_ATTR}]):not([${PROFILE_ATTR}]):hover div[dir="ltr"],
          button[data-testid="${f.testid}"]:not([${TRENDING_ATTR}]):not([${PROFILE_ATTR}]):focus-visible div[dir="ltr"],
          button[data-testid="${f.testid}"]:not([${TRENDING_ATTR}]):not([${PROFILE_ATTR}]):hover svg,
          button[data-testid="${f.testid}"]:not([${TRENDING_ATTR}]):not([${PROFILE_ATTR}]):focus-visible svg {
            color: rgb(29, 155, 240) !important;
          }
          button[data-testid="${f.testid}"]:not([${TRENDING_ATTR}]):not([${PROFILE_ATTR}]):hover [${f.circleAttr}],
          button[data-testid="${f.testid}"]:not([${TRENDING_ATTR}]):not([${PROFILE_ATTR}]):focus-visible [${f.circleAttr}] {
            background-color: rgba(29, 155, 240, 0.1) !important;
          }
          button[data-testid="${f.testid}"][data-state="done"] div[dir="ltr"],
          button[data-testid="${f.testid}"][data-state="done"] svg {
            color: rgb(0, 186, 124) !important;
          }
          button[data-testid="${f.testid}"][data-state="warn"] div[dir="ltr"],
          button[data-testid="${f.testid}"][data-state="warn"] svg {
            color: rgb(255, 173, 31) !important;
          }
          button[data-testid="${f.testid}"][data-state="error"] div[dir="ltr"],
          button[data-testid="${f.testid}"][data-state="error"] svg {
            color: rgb(244, 33, 46) !important;
          }
          button[data-testid="${f.testid}"][data-busy="1"] {
            opacity: 0.5;
            pointer-events: none;
          }
        `).join('')
      );

      // The post's own address, from its timestamp link. A quoted post's link does not count.
      function getPostUrl(article) {
        const links = article.querySelectorAll('a[href*="/status/"]');
        for (const a of links) {
          if (!a.querySelector('time') || isInsideQuote(a, article)) continue;
          const m = a.getAttribute('href').match(/^\/([^/]+)\/status\/(\d+)/);
          if (m) return { url: `https://x.com/${m[1]}/status/${m[2]}`, username: m[1], tweetId: m[2] };
        }
        // The new app has no time element: its timestamp link is the exact status address.
        for (const a of links) {
          if (isInsideQuote(a, article)) continue;
          const m = a.getAttribute('href').match(/^\/([^/]+)\/status\/(\d+)$/);
          if (m) return { url: `https://x.com/${m[1]}/status/${m[2]}`, username: m[1], tweetId: m[2] };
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
        const postMeta = getPostUrl(article);
        if (postMeta && /^[A-Za-z0-9_]+$/.test(postMeta.username)) {
          const handle = new RegExp('@' + postMeta.username + '([^A-Za-z0-9_]|$)');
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
        const header = getGrokSlot(article);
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

      // Own = not inside a quoted post.
      function ownOf(article, selector) {
        return Array.from(article.querySelectorAll(selector)).filter((el) => !isInsideQuote(el, article));
      }

      function readPost(article, tweetId) {
        // Old app by test id; new app by its pre-wrap text box, which no name or handle carries.
        // Translated posts have no lang, so the language mark alone would miss them.
        const textEl = ownOf(article, '[data-testid="tweetText"], div[dir="auto"][lang], div[dir="auto"].whitespace-pre-wrap:not([aria-hidden])')[0];
        return {
          text: textEl ? textOf(textEl).trim() : '',
          images: getOwnImages(article, tweetId).map(({ url }) => {
            const u = new URL(url);
            u.searchParams.set('name', IMAGE_SIZE);
            return u.toString();
          }),
          hasVideo: ownOf(article, '[data-testid="videoPlayer"], [data-testid="videoComponent"], video').length > 0,
          // A long post is cut in the timeline until it is opened.
          cutOff:
            ownOf(article, '[data-testid="tweet-text-show-more-link"]').length > 0 ||
            (textEl && textEl.querySelector('button') !== null),
        };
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

      function flash(btn, feature, state, title) {
        btn.dataset.state = state;
        btn.setAttribute('title', title);
        setIcon(btn, state);
        clearTimeout(resetTimers.get(btn));
        resetTimers.set(
          btn,
          setTimeout(() => {
            delete btn.dataset.state;
            btn.setAttribute('title', feature.label);
            setIcon(btn, feature.id);
          }, feature === CONTENT ? DONE_MS * 2 : DONE_MS)
        );
      }

      async function copyLink(btn) {
        const article = btn.closest('article');
        const post = article && getPostUrl(article);
        if (!post) return flash(btn, LINK, 'error', 'No link found');
        try {
          await navigator.clipboard.writeText(post.url);
        } catch {
          try {
            GM_setClipboard(post.url, 'text');
          } catch (err) {
            console.error('[X copy link]', err);
            return flash(btn, LINK, 'error', 'Could not copy');
          }
        }
        flash(btn, LINK, 'done', 'Copied');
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
        const meta = article && getPostUrl(article);
        return meta && {
          name: `${meta.username}_${meta.tweetId}.png`,
          parts: [{ node: article, hidden: () => getHiddenNodes(article), end: (hidden) => buttonsEnd(article, hidden) }],
        };
      }

      // The picture is saved to the downloads folder and copied to the clipboard.
      async function takeScreenshot(btn) {
        if (btn.dataset.busy === '1') return;
        const job = shotOf(btn);
        if (!job) return flash(btn, SCREENSHOT, 'error', 'No post found');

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
          triggerBlobDownload(await png, job.name);
          const lost = report.missing ? ` (${report.missing} picture${report.missing > 1 ? 's' : ''} missing)` : '';
          if (await copied) flash(btn, SCREENSHOT, lost ? 'error' : 'done', `Saved and copied${lost}`);
          else flash(btn, SCREENSHOT, 'error', `Saved, but the clipboard refused it${lost}`);
        } catch (err) {
          console.error('[X screenshot]', err);
          flash(btn, SCREENSHOT, 'error', 'Could not take the screenshot');
        } finally {
          delete btn.dataset.busy;
        }
      }

      // Text and image go on the clipboard together: a chat app takes the image, a text field takes
      // the text, a rich editor (Gmail, Docs, Word) takes both from the HTML.
      async function copyContent(btn) {
        if (btn.dataset.busy === '1') return;
        const article = btn.closest('article');
        const meta = article && getPostUrl(article);
        const post = meta && readPost(article, meta.tweetId);
        if (!post || (!post.text && !post.images.length)) return flash(btn, CONTENT, 'error', 'Nothing to copy');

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
              items['image/png'] = await toPng(await gmGet(post.images[0], 'blob'));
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
            if (!post.text) return flash(btn, CONTENT, 'error', 'Could not copy');
            await navigator.clipboard.writeText(post.text);
            missing.push('only the text was copied');
          }
          if (missing.length) flash(btn, CONTENT, 'warn', `Copied, but ${missing.join('; ')}`);
          else flash(btn, CONTENT, 'done', 'Copied');
        } catch (err) {
          console.error('[X copy content]', err);
          flash(btn, CONTENT, 'error', 'Could not copy');
        } finally {
          delete btn.dataset.busy;
        }
      }

      // A copy of the header anchor slot, so size, spacing and colours match whatever X renders.
      function buildSlot(feature, grok) {
        let slot;
        if (grok.slot.tagName === 'BUTTON') {
          slot = document.createElement('span');
          slot.className = 'flex';
          slot.appendChild(grok.slot.cloneNode(true));
        } else {
          slot = grok.slot.cloneNode(true);
        }
        slot.setAttribute(HEADER_SLOT_ATTR, '1');
        slot.setAttribute(feature.slotAttr, '1');
        for (const el of slot.querySelectorAll('[id]')) el.removeAttribute('id');

        const btn = slot.querySelector('button');
        for (const attr of Array.from(btn.attributes)) {
          if (attr.name !== 'class' && attr.name !== 'role') btn.removeAttribute(attr.name);
        }
        // The clone must not look like Grok's button to the next scan or the hide rules.
        const svg = btn.querySelector('svg');
        if (svg) svg.removeAttribute('data-icon');
        btn.setAttribute('type', 'button');
        btn.setAttribute('data-testid', feature.testid);
        btn.setAttribute('aria-label', feature.label);
        btn.setAttribute('title', feature.label);
        const circle = btn.querySelector('div:empty');
        if (circle) circle.setAttribute(feature.circleAttr, '1');
        setIcon(btn, feature.id);

        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (feature === SCREENSHOT) takeScreenshot(btn);
          else if (feature === LINK) copyLink(btn);
          else copyContent(btn);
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
        const grok = getGrokSlot(article);
        const hasPost = grok && getPostUrl(article);
        const slots = [];
        for (const feature of FEATURES) {
          const existing = article.querySelector(`[${feature.slotAttr}]`);
          if (!hasPost) {
            if (existing) existing.remove();
            continue;
          }
          const slot = existing || buildSlot(feature, grok);

          // Follow Grok's colour when X changes theme.
          const inner = slot.querySelector('div[dir="ltr"]');
          const grokInner = grok.btn.querySelector('div[dir="ltr"]');
          if (inner && grokInner && inner.style.color !== grokInner.style.color) {
            inner.style.color = grokInner.style.color;
          }
          slots.push(slot);
        }

        // X re-renders the header at times; put the buttons back before Grok, in order.
        slots.forEach((slot, i) => {
          const next = slots[i + 1] || (grok && grok.slot);
          if (next && slot.nextElementSibling !== next) next.insertAdjacentElement('beforebegin', slot);
        });
      }

      // A button in one of X's headers, made this script's own.
      function headerButton(btn, attr) {
        for (const a of Array.from(btn.attributes)) {
          if (a.name !== 'class' && a.name !== 'style') btn.removeAttribute(a.name);
        }
        btn.setAttribute(attr, '1');
        btn.setAttribute('type', 'button');
        btn.setAttribute('data-testid', SCREENSHOT.testid);
        btn.setAttribute('aria-label', SCREENSHOT.label);
        btn.setAttribute('title', SCREENSHOT.label);
        setIcon(btn, SCREENSHOT.id);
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
    });
  }

  // ---------------------------------------------------------------------------
  // reddit-screenshot-button
  // ---------------------------------------------------------------------------
  if (host === 'www.reddit.com') {
    onReady(function redditScreenshotButton() {
      'use strict';

      // Only the new design: the old one, which some accounts get on the same address, has no shreddit-app.
      if (!document.querySelector('shreddit-app')) return;

      const POSTS = 'shreddit-post, shreddit-ad-post';
      const BTN_ATTR = 'data-reddit-screenshot-btn';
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
      // What is left out of the picture: this button, Join, the menus, the arrows of a gallery, and, for
      // a comment, its thread lines and its replies. Below, "post" is the post or comment being pictured.
      const DROPPED =
        `[${BTN_ATTR}], shreddit-join-button, shreddit-post-overflow-menu, shreddit-overflow-menu, ` +
        '[slot="prevButton"], [slot="nextButton"], ' +
        '.threadline-strip, .ssr-thread-line, .comment-body-hl, .comment-action-row-hl, .collapse-container, ' +
        '#comment-children, .fold-more';
      // The back arrow of a post's own page sits before the author, so the page itself closes the gap.
      const CLOSED_UP = 'pdp-back-button';
      // Marks, while a picture is taken, what the underlay paints instead of the render.
      const UNDER_ATTR = 'data-reddit-screenshot-under';
      // Marks, while a picture is taken, the boxes as big as the post, whose colour stays out of it.
      const WASH_ATTR = 'data-reddit-screenshot-wash';
      // Marks, while a picture is taken, a one-line box inside a line and the boxes in it, whose widths follow their text there.
      const FIT_ATTR = 'data-reddit-screenshot-fit';
      const MARGIN_ATTR = 'data-reddit-screenshot-margin';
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
        'object-position transform transform-origin translate rotate scale fill stroke stroke-width direction ' +
        'unicode-bidi aspect-ratio clip-path mask-image mask-size mask-position mask-repeat filter mix-blend-mode ' +
        'isolation clip scrollbar-width border-collapse border-spacing table-layout list-style-type list-style-position'
      ).split(' ');

      // Outline icons on a 24x24 grid, drawn with a 2px round stroke: the X button's.
      const ICONS = {
        idle: [
          'M4 9a2 2 0 0 1 2-2h1.5l1.2-2h6.6l1.2 2H18a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z',
          'M12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
        ],
        done: ['M5 12.5l4.5 4.5L19 7.5'],
        error: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7.5v5.5', 'M12 16.5h.01'],
      };
      const COLORS = { done: 'rgb(0, 186, 124)', error: 'rgb(244, 33, 46)' };

      // A post is built from shadow roots and slots, so what is drawn on screen is walked as the browser
      // composes it: a shadow root instead of the element's own children, and a slot's assigned nodes, or
      // its fallback, instead of the slot.
      function childrenOf(el) {
        return [...(el.shadowRoot || el).children].flatMap((child) =>
          child.localName === 'slot'
            ? child.assignedNodes({ flatten: true }).filter((node) => node.nodeType === Node.ELEMENT_NODE)
            : [child]
        );
      }

      // Every element the picture draws inside a post, in order, each with the element it is drawn in.
      function drawnTree(el, parent = null, tree = new Map()) {
        tree.set(el, parent);
        for (const child of childrenOf(el)) {
          if (!/^(script|style|template)$/.test(child.localName) && !child.matches(DROPPED)) drawnTree(child, el, tree);
        }
        return tree;
      }

      // The renderer takes a slot's assigned nodes only one level deep and drops a slot's fallback, which
      // is where Reddit keeps its Share button. While it works, every slot in the post answers flattened.
      function flattenSlots(post) {
        const slots = [];
        const visit = (root) => {
          for (const el of root.querySelectorAll('*')) {
            if (el.localName === 'slot') slots.push(el);
            if (el.shadowRoot) visit(el.shadowRoot);
          }
        };
        visit(post);
        if (post.shadowRoot) visit(post.shadowRoot);
        for (const slot of slots) {
          const assigned = slot.assignedNodes;
          Object.defineProperty(slot, 'assignedNodes', {
            configurable: true,
            value: () => assigned.call(slot, { flatten: true }),
          });
        }
        return () => slots.forEach((slot) => delete slot.assignedNodes);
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
        for (const get of [pageBlob, managerBlob]) {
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
          return { dataUrl, image };
        }
        return null;
      }

      // The boxes that clip a picture on screen (its own and every ancestor that hides overflow), with
      // their rounded corners, from the picture outwards.
      function clipBoxes(img, tree) {
        const boxes = [];
        for (let node = img; node; node = tree.get(node)) {
          const style = getComputedStyle(node);
          if (node !== img && (style.overflowX === 'visible' || style.display === 'contents')) continue;
          boxes.push({ rect: node.getBoundingClientRect(), radius: parseFloat(style.borderTopLeftRadius) || 0 });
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
      function looks(node, tree, scale) {
        const filters = [];
        let opacity = 1;
        for (; node; node = tree.get(node)) {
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

      // A colour over the whole post, such as the tint under the pointer or the highlight of a linked
      // comment (data-hl), stays out of the picture, so the post sits on the same page colour as the space
      // around it.
      function markWashes(post, tree, height) {
        const { width } = post.getBoundingClientRect();
        for (const node of tree.keys()) {
          const box = node.getBoundingClientRect();
          if (node.hasAttribute('data-hl') || (box.width >= width - 1 && box.height >= height - 1)) {
            node.setAttribute(WASH_ATTR, '');
          }
        }
      }

      // What paints under the post's pictures, in the page's painting order: each picture and video
      // still, and every background colour that paints before one and overlaps it. Each element is
      // tagged, so its copy in the render can leave that part out; whatever paints after a picture
      // (play buttons, labels, warnings) stays in the render, on top. Every place is measured here, at
      // once and relative to the post, so scrolling while pictures load cannot move them.
      function underlayItems(post, tree, scale) {
        const origin = post.getBoundingClientRect();
        const local = (rect) => ({
          left: rect.left - origin.left,
          top: rect.top - origin.top,
          width: rect.width,
          height: rect.height,
        });
        const nodes = [...tree.keys()].filter((node) => node.localName !== 'video');
        const items = [];
        const pictures = [];
        for (const [order, node] of nodes.entries()) {
          const style = getComputedStyle(node);
          let item = null;
          if (node.localName === 'img') {
            const url = node.currentSrc || node.src;
            if (url) item = { url, fit: style.objectFit, position: style.objectPosition };
          } else if (node.localName === 'canvas') {
            item = { still: node, fit: style.objectFit, position: style.objectPosition };
          } else {
            const url = /url\("?(.*?)"?\)/.exec(style.backgroundImage)?.[1];
            if (url) item = { url, fit: firstLayer(style.backgroundSize), position: firstLayer(style.backgroundPosition) };
          }
          const box = node.getBoundingClientRect();
          // A gallery keeps its other pictures beside the one shown, or unloaded and without a box.
          if (!item || style.visibility === 'hidden' || !box.width || !box.height) continue;
          const look = looks(node, tree, scale);
          if (look.opacity > 0) pictures.push({ node, order, rect: box, item: { ...item, ...look } });
        }
        const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        for (const [order, node] of nodes.entries()) {
          const { backgroundColor: color, visibility } = getComputedStyle(node);
          const rect = node.getBoundingClientRect();
          const under =
            visibility !== 'hidden' &&
            !isClear(color) &&
            !node.hasAttribute(WASH_ATTR) &&
            pictures.some((p) => p.order >= order && overlaps(rect, p.rect));
          const own = pictures.find((p) => p.node === node);
          if (under || own) {
            const place = {
              box: local(rect),
              clips: clipBoxes(node, tree).map(({ rect: clip, radius }) => ({ rect: local(clip), radius })),
            };
            if (under) items.push({ color, ...looks(node, tree, scale), ...place });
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

      // The same frame from a copy of the video's file that may be read, or null. GIFs are plain files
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

      // A still of a video: its current frame, else its poster, which Reddit's player may hold.
      async function videoStill(video) {
        if (video.readyState >= 2) {
          const frame = frameOf(video) || (await frameFromFile(video.currentSrc, video.currentTime));
          if (frame) return frame;
        }
        const url = video.poster || video.getRootNode().host?.getAttribute('poster');
        if (!url) return null;
        const poster = new Image();
        poster.src = url;
        return poster;
      }

      // The renderer hangs on streamed videos, so a still takes each one's place while it works.
      // Returns the function that puts the videos back.
      const STILL_PROPS = [
        'display', 'position', 'top', 'right', 'bottom', 'left', 'width', 'height', 'max-width', 'max-height',
        'margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'transform', 'translate', 'object-fit',
        'object-position',
      ];

      async function standInForVideos(post) {
        const undo = [];
        const videos = [...drawnTree(post).keys()].filter((node) => node.localName === 'video');
        // Every video's time is read now, before any wait.
        const stills = await Promise.all(videos.map(videoStill));
        for (const [i, video] of videos.entries()) {
          const still = stills[i];
          if (!still) continue;
          const display = video.style.display;
          still.className = video.className;
          still.style.cssText = video.style.cssText;
          // The player styles its video by tag name, which a canvas does not match: it takes the video's own box.
          const shown = getComputedStyle(video);
          for (const prop of STILL_PROPS) still.style.setProperty(prop, shown.getPropertyValue(prop), 'important');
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
      function keepTextWhole(tree) {
        const loose = [];
        const fitted = [];
        // Everything is measured before anything changes.
        for (const el of tree.keys()) {
          // Skips inline text, empty boxes and what the screen already cuts.
          if (!el.clientHeight || !el.textContent.trim()) continue;
          const style = getComputedStyle(el);
          // Tall letters overflow a line by a pixel or so; a cut line overflows by far more.
          const spare = parseFloat(style.fontSize) / 2;
          if (el.scrollWidth > el.clientWidth || el.scrollHeight - el.clientHeight > spare) continue;
          const oneLine = el.clientHeight < parseFloat(style.fontSize) * 2;
          // Text that keeps its spaces keeps them; only wrapping stops.
          const nowrap = /^(pre|pre-wrap|break-spaces)$/.test(style.whiteSpace) ? 'pre' : 'nowrap';
          // A rounded box keeps clipping, or its corners would be lost.
          const clips = /hidden|clip/.test(style.overflowX) && style.borderTopLeftRadius === '0px';
          const fit = oneLine && style.display.startsWith('inline');
          if (oneLine || clips) loose.push({ el, oneLine, nowrap, fit, clips, css: el.getAttribute('style') });
        }
        for (const { el, oneLine, nowrap, fit, clips } of loose) {
          if (oneLine) el.style.setProperty('white-space', nowrap, 'important');
          // The boxes with text inside it are pinned to their screen widths too; a picture's box keeps its size,
          // and so does the 1px box that holds a screen reader's text.
          if (fit) {
            for (const node of drawnTree(el).keys()) {
              if (node.textContent.trim() && node.clientWidth !== 1) {
                node.setAttribute(FIT_ATTR, '');
                fitted.push(node);
              }
            }
          }
          if (clips) {
            // A grid or flex item that clips may shrink below its text; one that no longer clips must still,
            // or its column grows to the longest cut line inside it.
            const { minWidth, minHeight } = getComputedStyle(el);
            if (minWidth === 'auto') el.style.setProperty('min-width', '0', 'important');
            if (minHeight === 'auto') el.style.setProperty('min-height', '0', 'important');
            el.style.setProperty('overflow', 'visible', 'important');
            el.style.setProperty('text-overflow', 'clip', 'important');
          }
        }
        return () => {
          for (const node of fitted) node.removeAttribute(FIT_ATTR);
          for (const { el, css } of loose) {
            if (css === null) el.removeAttribute('style');
            else el.setAttribute('style', css);
          }
        };
      }

      // Hides what sits before the author on the page itself while it is measured and cloned, so the
      // pictures move along with the text. Returns the function that shows it again.
      function hideOnPage(nodes) {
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

      // Loads the pictures the page has not loaded yet, without waiting for ever.
      function loadImages(post) {
        const loads = [...drawnTree(post).keys()]
          .filter((node) => node.localName === 'img' && node.getAttribute('src'))
          .map((img) => {
            img.loading = 'eager';
            return img.decode().catch(() => {});
          });
        return Promise.race([Promise.all(loads), new Promise((resolve) => setTimeout(resolve, MEDIA_WAIT_MS))]);
      }

      // The renderer reads the default styles of an about:blank iframe, which Firefox still has in quirks
      // mode, so a real margin of 0 on a heading or a paragraph looks like the default there and is not
      // copied: the picture then gives it a margin and pushes the text down. These tags carry their margins
      // to the clone in an attribute (the library clears part of a clone's inline style).
      const MARGIN_TAGS = 'p, ul, ol, dl, dd, blockquote, pre, h1, h2, h3, h4, h5, h6, figure, hr, fieldset, address';

      // A post's row is inside its shadow root; a comment's is an element of its own, before its replies.
      const rowOf = (post) =>
        post.shadowRoot?.querySelector('[data-testid="action-row"]') || post.querySelector('shreddit-comment-action-row');

      // One post drawn without what is left out of it, down to the end of its row of buttons.
      async function drawPost(post, background, scale, picture, report) {
        const restoreVideos = await standInForVideos(post);
        let restoreSlots = () => {};
        let restoreHidden = () => {};
        let restoreText = () => {};
        let tree = new Map();
        try {
          await loadImages(post);
          restoreSlots = flattenSlots(post);
          restoreHidden = hideOnPage([...drawnTree(post).keys()].filter((node) => node.matches(CLOSED_UP)));
          tree = drawnTree(post);
          restoreText = keepTextWhole(tree);
          for (const el of tree.keys()) {
            if (!el.matches(MARGIN_TAGS)) continue;
            const style = getComputedStyle(el);
            el.setAttribute(MARGIN_ATTR, `${style.marginTop} ${style.marginRight} ${style.marginBottom} ${style.marginLeft}`);
          }
          const box = post.getBoundingClientRect();
          // Under the buttons come a comment's replies, or the panels of a post's own page: the picture
          // ends at the buttons.
          const end = rowOf(post).getBoundingClientRect().bottom - box.top;
          // Pictures are drawn straight onto the canvas, under a render of the post without them:
          // some Firefox setups leave pictures blank inside the renderer's drawing.
          markWashes(post, tree, end);
          const items = underlayItems(post, tree, scale);
          const context = await modernScreenshot.createContext(post, {
            autoDestruct: true,
            scale,
            width: box.width,
            height: end,
            timeout: MEDIA_WAIT_MS,
            fetchFn: (url) => picture(url).then((pic) => (pic ? pic.dataUrl : false)),
            // Copying only the styles that show keeps it quick.
            includeStyleProperties: STYLE_PROPS,
            filter: (node) =>
              node.nodeType !== Node.ELEMENT_NODE ||
              !(/^(video|style|script|template)$/i.test(node.tagName) || node.matches(DROPPED)),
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
              if (clone.hasAttribute(MARGIN_ATTR)) clone.style.setProperty('margin', clone.getAttribute(MARGIN_ATTR), 'important');
              // The copied styles skip what equals a link without an address, so the renderer's browser would
              // give a plain link its own underline and colour. A skipped value is what the link inherits.
              if (clone.tagName === 'A') {
                if (!clone.style.getPropertyValue('text-decoration-line')) clone.style.setProperty('text-decoration-line', 'none', 'important');
                if (!clone.style.getPropertyValue('color')) clone.style.setProperty('color', 'inherit', 'important');
              }
            },
            onCreateForeignObjectSvg: () => {
              context.drawImageCount = Math.min(context.drawImageCount, MAX_REDRAWS);
            },
          });
          const [page, [under, lost]] = await Promise.all([
            modernScreenshot.domToCanvas(context),
            (async () => {
              const under = document.createElement('canvas');
              // Sized as the renderer sizes its canvas, so neither is stretched to fit the other.
              under.width = Math.floor(box.width * scale);
              under.height = Math.floor(end * scale);
              const ctx = under.getContext('2d');
              ctx.fillStyle = background;
              ctx.fillRect(0, 0, under.width, under.height);
              return [under, await drawUnderlay(ctx, items, scale, picture)];
            })(),
          ]);
          const ctx = under.getContext('2d');
          ctx.drawImage(page, 0, 0, under.width, under.height);
          report.missing += lost;
          return under;
        } finally {
          for (const node of tree.keys()) {
            node.removeAttribute(UNDER_ATTR);
            node.removeAttribute(WASH_ATTR);
            node.removeAttribute(MARGIN_ATTR);
          }
          restoreText();
          restoreHidden();
          restoreSlots();
          restoreVideos();
        }
      }

      // The colour behind the post: the first one painted under it.
      function pageColor(post) {
        for (let el = post.parentElement; el; el = el.parentElement) {
          const color = getComputedStyle(el).backgroundColor;
          if (!isClear(color)) return color;
        }
        return 'rgb(255, 255, 255)';
      }

      // A picture of the post in the page's own theme, with the same space on every side.
      async function renderShot(post, report) {
        // Let the button show it is busy before the heavy work starts.
        await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
        const background = pageColor(post);
        const scale = Math.max(2, window.devicePixelRatio || 1);
        // Each picture is loaded once.
        const loaded = new Map();
        const picture = (url) => {
          if (!loaded.has(url)) loaded.set(url, loadPicture(url));
          return loaded.get(url);
        };

        const shot = await drawPost(post, background, scale, picture, report);
        // The first pixel is empty card padding, so it holds the page colour as the canvas reads it.
        const rgb = shot.getContext('2d').getImageData(0, 0, 1, 1).data;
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
        // Reddit follows link clicks itself; this one is only a download.
        a.addEventListener('click', (e) => e.stopPropagation());
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      }

      function setIcon(btn, name) {
        const svg = btn.querySelector('svg');
        svg.replaceChildren();
        for (const d of ICONS[name]) {
          const path = document.createElementNS(SVG_NS, 'path');
          path.setAttribute('d', d);
          svg.appendChild(path);
        }
      }

      const resetTimers = new WeakMap();

      function flash(btn, state, title) {
        btn.dataset.state = state;
        btn.title = title;
        btn.style.color = COLORS[state];
        setIcon(btn, state);
        clearTimeout(resetTimers.get(btn));
        resetTimers.set(
          btn,
          setTimeout(() => {
            delete btn.dataset.state;
            btn.title = LABEL;
            btn.style.color = '';
            setIcon(btn, 'idle');
          }, DONE_MS)
        );
      }

      function setBusy(btn, busy) {
        btn.dataset.busy = busy ? '1' : '';
        btn.style.opacity = busy ? '0.5' : '';
        btn.style.pointerEvents = busy ? 'none' : '';
      }

      // The picture is saved to the downloads folder and copied to the clipboard.
      async function takeScreenshot(btn) {
        if (btn.dataset.busy === '1') return;
        const post = btn.closest('shreddit-comment') || btn.getRootNode().host;
        const id = (post?.getAttribute('thingid') || post?.id || '').replace(/^t[13]_/, '');
        if (!id) return flash(btn, 'error', 'No post found');
        const author = (post.getAttribute('author') || '').replace(/[^\w-]/g, '') || 'deleted';

        setBusy(btn, true);
        const report = { missing: 0 };
        const png = renderShot(post, report);
        // The clipboard is asked inside the click, with the picture still to come, or the browser refuses.
        const copied = (async () => navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]))().then(
          () => true,
          (err) => {
            console.error('[Reddit screenshot]', err);
            return false;
          }
        );
        try {
          saveFile(await png, `${author}_${id}.png`);
          const lost = report.missing ? ` (${report.missing} picture${report.missing > 1 ? 's' : ''} missing)` : '';
          if (await copied) flash(btn, lost ? 'error' : 'done', `Saved and copied${lost}`);
          else flash(btn, 'error', `Saved, but the clipboard refused it${lost}`);
        } catch (err) {
          console.error('[Reddit screenshot]', err);
          flash(btn, 'error', 'Could not take the screenshot');
        } finally {
          setBusy(btn, false);
        }
      }

      // A button dressed as a neighbour in the row, so size, colour and hover match.
      function buildButton(model) {
        const btn = document.createElement('button');
        btn.className = model.className;
        btn.setAttribute('style', model.getAttribute('style') || '');
        btn.style.flexShrink = '0';
        btn.style.cursor = 'pointer';
        btn.type = 'button';
        btn.setAttribute(BTN_ATTR, '1');
        btn.setAttribute('aria-label', LABEL);
        btn.title = LABEL;
        const svg = document.createElementNS(SVG_NS, 'svg');
        for (const [name, value] of Object.entries({
          viewBox: '0 0 24 24',
          width: '16',
          height: '16',
          fill: 'none',
          stroke: 'currentColor',
          'stroke-width': '2',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
          'aria-hidden': 'true',
        })) {
          svg.setAttribute(name, value);
        }
        btn.appendChild(svg);
        setIcon(btn, 'idle');
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          takeScreenshot(btn);
        });
        return btn;
      }

      const watched = new WeakSet();
      const tries = new WeakMap();
      let scheduled = false;
      const observer = new MutationObserver(schedule);
      const watch = (node) => observer.observe(node, { childList: true, subtree: true });

      // A comment's row is filled in when it nears the screen. Its button joins Share's slot.
      function syncComments() {
        for (const row of document.querySelectorAll('shreddit-comment shreddit-comment-action-row')) {
          const share = row.querySelector(':scope > [slot="comment-share"]:not(button)');
          const model = share?.querySelector('button') || row.querySelector(':scope > [slot="comment-reply"] button');
          if (!model) continue;
          let btn = row.querySelector(`:scope > [${BTN_ATTR}]`);
          if (!btn) {
            btn = buildButton(model);
            btn.slot = 'comment-share';
          }
          if (share) {
            if (share.nextElementSibling !== btn) share.after(btn);
          } else if (btn.parentElement !== row) {
            row.append(btn);
          }
        }
      }

      // Keeps one button in each row, right after Share.
      function sync() {
        scheduled = false;
        syncComments();
        for (const post of document.querySelectorAll(POSTS)) {
          const root = post.shadowRoot;
          if (!root) {
            // A post drawn later gets its shadow root without any change the observer sees.
            const n = tries.get(post) || 0;
            if (n < 20) {
              tries.set(post, n + 1);
              setTimeout(schedule, 500);
            }
            continue;
          }
          if (!watched.has(root)) {
            watched.add(root);
            watch(root);
          }
          const row = root.querySelector('[data-testid="action-row"]');
          const model = row?.querySelector('[data-action-bar-action="comments"]');
          if (!model) continue;
          const btn = row.querySelector(`:scope > [${BTN_ATTR}]`) || buildButton(model);
          const share = row.querySelector(':scope > slot[name="share-button"]');
          if (share) {
            if (share.nextElementSibling !== btn) share.after(btn);
          } else if (btn.parentElement !== row) {
            row.append(btn);
          }
        }
      }

      function schedule() {
        if (!scheduled) {
          scheduled = true;
          requestAnimationFrame(sync);
        }
      }

      watch(document.body);
      schedule();
    });
  }

  // ---------------------------------------------------------------------------
  // old-reddit-screenshot-button
  // ---------------------------------------------------------------------------
  if (host === 'old.reddit.com' || host === 'www.reddit.com') {
    onReady(function oldRedditScreenshotButton() {
    'use strict';
    // www.reddit.com serves the old design to accounts that opted out of the redesign.
    if (!document.getElementById('sr-header-area')) return;

    const SLOT_ATTR = 'data-old-reddit-screenshot-slot';
    // Only posts and comments get a button: a "load more comments" stub is a .thing too, with the
    // parent's id and an empty button row, and a button there would save the stub under its name.
    const THING_SEL = '.thing.link, .thing.comment';
    const LABEL = 'Screenshot';
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const DONE_MS = 1500;
    // Space around the post or comment, in CSS pixels, from its visible edge on all four sides (the 12, 24, 48 scale).
    const PADDING = 24;
    // How far a pixel may differ from the background and still count as empty.
    const EMPTY_TOLERANCE = 6;
    // The longest wait for a picture or video that does not load.
    const MEDIA_WAIT_MS = 3000;
    // The renderer draws again, about 0.1 s apart, once for each picture, because Firefox can leave
    // pictures out of the first drawing. This many times is the most it needs to wait.
    const MAX_REDRAWS = 5;
    // Marks, while a picture is taken, what the underlay paints instead of the render.
    const UNDER_ATTR = 'data-old-reddit-screenshot-under';
    // Marks, while a picture is taken, the boxes as big as the entry, whose colour stays out of it.
    const WASH_ATTR = 'data-old-reddit-screenshot-wash';
    // Marks, while a picture is taken, a one-line box inside a line and the boxes in it, whose widths follow their text there.
    const FIT_ATTR = 'data-old-reddit-screenshot-fit';
    // Set on the thing while a picture is taken, so the capture style below can leave pseudo-elements out.
    const CAPTURE_ATTR = 'data-old-reddit-screenshot-capture';
    // Marks, while a picture is taken, listing boxes that keep their room in the render while staying
    // invisible there, so the kept text does not shift against the pictures drawn under it.
    const SPACE_ATTR = 'data-old-reddit-screenshot-space';
    const BLANK_PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    // The styles that change how a post or comment looks. Copying every computed style made the page stutter.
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
      'mask-image mask-size mask-position mask-repeat filter mix-blend-mode isolation clip'
    ).split(' ');

    // Outline icons on a 24x24 grid, drawn with a 2px round stroke.
    const ICONS = {
      idle: [
        'M4 9a2 2 0 0 1 2-2h1.5l1.2-2h6.6l1.2 2H18a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z',
        'M12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
      ],
      done: ['M5 12.5l4.5 4.5L19 7.5'],
      error: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7.5v5.5', 'M12 16.5h.01'],
    };

    GM_addStyle(`
      li[${SLOT_ATTR}] a svg {
        width: 14px;
        height: 14px;
        vertical-align: -2px;
        margin-right: 3px;
      }
      li[${SLOT_ATTR}] a[data-state="done"] svg {
        color: rgb(0, 186, 124) !important;
      }
      li[${SLOT_ATTR}] a[data-state="error"] svg {
        color: rgb(244, 33, 46) !important;
      }
      li[${SLOT_ATTR}] a[data-busy="1"] {
        opacity: 0.5;
        pointer-events: none;
      }
    `);

    // A post or comment's own entry: the title, author line, text and expanded media, and its button
    // row. Replies sit in a sibling .child, never inside it, so leaving that subtree out of the
    // picture leaves nested comments out, as a post picture leaves the reply list out on X.
    function ownEntry(thing) {
      return thing ? thing.querySelector(':scope > .entry') : null;
    }

    function fileUser(raw) {
      const clean = String(raw || '')
        .trim()
        .replace(/[^A-Za-z0-9_-]/g, '_')
        .replace(/^_+|_+$/g, '');
      return clean || 'deleted';
    }

    // The author and the base-36 id, for the file name: the username plus the id, as on X. A removed
    // comment carries no data-fullname, so the id then comes from its element id or report form.
    function getThingMeta(thing) {
      const entry = ownEntry(thing);
      if (!entry || !thing) return null;
      let full = thing.getAttribute('data-fullname') || (thing.id || '').replace(/^thing_/, '');
      if (!/^t[13]_/.test(full)) {
        const form = entry.querySelector('[class*="report-"]');
        const hit = form && (` ${form.className} `).match(/ report-(t[13]_[A-Za-z0-9]+) /);
        full = hit ? hit[1] : full;
      }
      const m = full.match(/^t[13]_([A-Za-z0-9]+)$/);
      if (!m) return null;
      const author = entry.querySelector('.tagline a.author');
      let name = author && author.textContent.trim();
      const href = author && (author.getAttribute('href') || '').match(/\/(?:user|u)\/([^/?#]+)/);
      if (href) {
        try {
          name = decodeURIComponent(href[1]);
        } catch (err) {
          name = href[1];
        }
      }
      return { username: fileUser(name), id: m[1], entry, thing };
    }

    // The button row sits directly in the entry on a comment and on a post's own page, and inside
    // .top-matter on a listing; the first row in the entry is the entry's own in every case.
    function buttonsList(entry) {
      return entry ? entry.querySelector('ul.flat-list.buttons') : null;
    }

    // What does not belong in the picture: our own button, the expando and comment-collapse controls,
    // the marks Reddit Enhancement Suite adds next to the author, and the thing's replies. The button
    // row itself stays, for its counts and links, as the action bar stays on X; the voting column and
    // the thumbnail stay too, for the score and the picture. The rank box keeps its room invisibly
    // (see SPACE_ATTR), and decorations anchored outside the thing are left out by
    // suppressing pseudo-elements during the capture, in renderPost: real positioned boxes (the
    // Enhancement Suite's inline media, a themed voting column) must stay, as they render correctly.
    function getHiddenNodes(thing, entry) {
      const hidden = new Set(
        entry.querySelectorAll(
          `[${SLOT_ATTR}], .expando-button, .expand, .RESUserTagImage, .RESUserTag, .userTag`
        )
      );
      // .parent is filtered out rather than kept invisible: kept, it takes a default paragraph
      // margin in the render's quirks-mode defaults and pushes all the text down against the underlay.
      for (const sel of ['.child', '.clearleft', '.parent']) {
        const node = thing.querySelector(`:scope > ${sel}`);
        if (node) hidden.add(node);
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

    function isHidden(node, hidden, root) {
      for (; node && node !== root; node = node.parentElement) {
        if (hidden.has(node)) return true;
      }
      return false;
    }

    // The boxes that clip a picture on screen (its own and every ancestor that hides overflow), with
    // their rounded corners, from the picture outwards.
    function clipBoxes(img, root) {
      const boxes = [];
      for (let node = img; node && node !== root.parentElement; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (node !== img && style.overflowX === 'visible') continue;
        boxes.push({ rect: node.getBoundingClientRect(), radius: parseFloat(style.borderTopLeftRadius) || 0 });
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

    // The filters and opacity the page gives a node, its own and its ancestors', up to the entry.
    function looks(node, root, scale) {
      const filters = [];
      let opacity = 1;
      for (; node && node !== root.parentElement; node = node.parentElement) {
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

    // A colour over the whole entry, such as a hover tint, stays out of the picture, so the entry sits
    // on the same page colour as the space around it.
    function markWashes(root) {
      const { width, height } = root.getBoundingClientRect();
      for (const node of [root, ...root.querySelectorAll('*')]) {
        const box = node.getBoundingClientRect();
        if (box.width >= width - 1 && box.height >= height - 1) node.setAttribute(WASH_ATTR, '');
      }
    }

    // What paints under the entry's pictures, in the page's painting order: each picture and video
    // still, and every background colour that paints before one and overlaps it. Each element is
    // tagged, so its copy in the render can leave that part out; whatever paints after a picture
    // (labels, warnings) stays in the render, on top. Every place is measured here, at once and
    // relative to the entry, so scrolling while pictures load cannot move them.
    function underlayItems(root, hidden, scale) {
      const origin = root.getBoundingClientRect();
      const local = (rect) => ({
        left: rect.left - origin.left,
        top: rect.top - origin.top,
        width: rect.width,
        height: rect.height,
      });
      const nodes = [root, ...root.querySelectorAll('*')].filter(
        (node) => node.tagName !== 'VIDEO' && !isHidden(node, hidden, root)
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
        const look = looks(node, root, scale);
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
            clips: clipBoxes(node, root).map(({ rect: clip, radius }) => ({ rect: local(clip), radius })),
          };
          if (under) items.push({ color, ...looks(node, root, scale), ...place });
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

    // The same frame from a copy of the video's file that may be read, or null. A video file from
    // another site can be shown by the page without letting it copy the frame.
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

    // The renderer hangs on streamed videos, so a still takes each one's place while it works.
    // Returns the function that puts the videos back.
    async function standInForVideos(root) {
      const undo = [];
      const videos = [...root.querySelectorAll('video')];
      // Every video's time is read now, before any wait.
      const stills = await Promise.all(videos.map(videoStill));
      for (const [i, video] of videos.entries()) {
        const still = stills[i];
        if (!still) continue;
        const display = video.style.display;
        still.className = video.className;
        still.style.cssText = video.style.cssText;
        // Reddit sizes the player with video tag rules, which a canvas does not match, so the still
        // takes the video's measured box and fills it, whatever its natural size.
        still.style.objectFit = 'fill';
        if (video.clientWidth && video.clientHeight) {
          still.style.setProperty('width', `${video.clientWidth}px`, 'important');
          still.style.setProperty('height', `${video.clientHeight}px`, 'important');
        }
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
    function keepTextWhole(root) {
      const loose = [];
      // Everything is measured before anything changes.
      for (const el of root.querySelectorAll('*')) {
        // Skips inline text, empty boxes and what the screen already cuts.
        if (!el.clientHeight || !el.textContent.trim()) continue;
        const style = getComputedStyle(el);
        // Tall letters overflow a line by a pixel or so; a cut line overflows by far more.
        const spare = parseFloat(style.fontSize) / 2;
        if (el.scrollWidth > el.clientWidth || el.scrollHeight - el.clientHeight > spare) continue;
        const oneLine = el.clientHeight < parseFloat(style.fontSize) * 2;
        // Text that keeps its spaces keeps them; only wrapping stops.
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
        for (const node of root.querySelectorAll(`[${FIT_ATTR}]`)) node.removeAttribute(FIT_ATTR);
        for (const { el, css } of loose) {
          if (css === null) el.removeAttribute('style');
          else el.setAttribute('style', css);
        }
      };
    }

    // The renderer reads the default styles of an about:blank iframe, still in quirks mode, so a real
    // margin of 0 on a paragraph looks like the default there and is not copied: the render then gives
    // the paragraph a 1em margin and pushes the last lines off the picture. Pin the computed margins
    // of the block tags that carry defaults on the entry, and restore them after.
    const MARGIN_TAGS = 'p, ul, ol, dl, dd, blockquote, pre, h1, h2, h3, h4, h5, h6, figure, hr, fieldset, address';

    function pinDefaultMargins(root) {
      const pinned = [];
      for (const el of root.querySelectorAll(MARGIN_TAGS)) {
        const style = getComputedStyle(el);
        pinned.push({
          el,
          css: el.getAttribute('style'),
          values: [style.marginTop, style.marginRight, style.marginBottom, style.marginLeft],
        });
      }
      const sides = ['margin-top', 'margin-right', 'margin-bottom', 'margin-left'];
      for (const { el, values } of pinned) {
        sides.forEach((side, i) => el.style.setProperty(side, values[i], 'important'));
      }
      return () => {
        for (const { el, css } of pinned) {
          if (css === null) el.removeAttribute('style');
          else el.setAttribute('style', css);
        }
      };
    }

    // Loads the pictures in the capture scope that have not loaded yet, without waiting for ever.
    function loadImages(root, hidden) {
      const loads = Array.from(root.querySelectorAll('img'))
        .filter((img) => !isHidden(img, hidden, root))
        .map((img) => {
          img.loading = 'eager';
          return img.decode().catch(() => {});
        });
      return Promise.race([Promise.all(loads), new Promise((resolve) => setTimeout(resolve, MEDIA_WAIT_MS))]);
    }

    // The colour behind the entry on screen, in the current theme: the first opaque background from
    // the entry up through its ancestors. The body's colour alone is wrong where a comment box or a
    // selection tint sits behind the entry, as Reddit Enhancement Suite's boxes do.
    function pageBackground(entry) {
      for (let node = entry; node; node = node.parentElement) {
        const background = getComputedStyle(node).backgroundColor;
        if (!isClear(background)) return background;
        if (node === document.documentElement) break;
      }
      return 'rgb(255, 255, 255)';
    }

    // A picture of the post or comment alone, in the page's own theme, with the same space on every side.
    // The capture root is the thing: the voting column, its score and the thumbnail belong to a post
    // as its header and media belong to a post on X, while the replies in .child are left out.
    async function renderPost(thing, entry, report) {
      // Let the button show it is busy before the heavy work starts.
      await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
      const hidden = getHiddenNodes(thing, entry);
      const background = pageBackground(entry);
      const scale = Math.max(2, window.devicePixelRatio || 1);
      let pseudoStyle = null;
      // Each picture is loaded once.
      const loaded = new Map();
      const picture = (url) => {
        if (!loaded.has(url)) loaded.set(url, loadPicture(url));
        return loaded.get(url);
      };

      // The rank box takes horizontal room on a listing: it stays in the render, invisible, so the
      // entry does not shift left against the thumbnail drawn under it.
      for (const node of thing.querySelectorAll(':scope > .rank')) {
        node.setAttribute(SPACE_ATTR, '');
      }
      const restoreVideos = await standInForVideos(entry);
      // Pseudo-elements anchored outside the thing (a subreddit's title bar) would be placed against
      // the thing in the render, so they stay out of the picture altogether for the capture's length.
      thing.setAttribute(CAPTURE_ATTR, '');
      pseudoStyle = document.createElement('style');
      pseudoStyle.textContent = `[${CAPTURE_ATTR}] ::before, [${CAPTURE_ATTR}] ::after { content: none !important; }`;
      document.head.append(pseudoStyle);
      let restoreText = () => {};
      let restoreMargins = () => {};
      let shot;
      let end;
      let right;
      try {
        await loadImages(thing, hidden);
        restoreMargins = pinDefaultMargins(entry);
        // The hidden nodes are all inline boxes sharing a line with kept text, so leaving them on the
        // page cannot move anything below them; the render leaves them out and their lines close up.
        restoreText = keepTextWhole(entry);
        // Pictures are drawn straight onto the canvas, under a render of the thing without them:
        // some Firefox setups leave pictures blank inside the renderer's drawing.
        markWashes(thing);
        const items = underlayItems(thing, hidden, scale);
        // Where the kept parts end and reach, from the thing's edges: the replies below the entry
        // and the rest of the thing's width stay out, so the canvas stops at the entry, the voting
        // column or the thumbnail, whichever reaches lowest and furthest.
        const thingBox = thing.getBoundingClientRect();
        const keptParts = [entry, ...thing.querySelectorAll(':scope > .midcol, :scope > a.thumbnail')].filter(
          (node) => !hidden.has(node)
        );
        end = Math.max(...keptParts.map((node) => node.getBoundingClientRect().bottom)) - thingBox.top;
        right = Math.max(...keptParts.map((node) => node.getBoundingClientRect().right)) - thingBox.left;
        const context = await modernScreenshot.createContext(thing, {
          autoDestruct: true,
          scale,
          timeout: MEDIA_WAIT_MS,
          fetchFn: (url) => picture(url).then((pic) => (pic ? pic.dataUrl : false)),
          // Copying only the styles that show keeps it quick.
          includeStyleProperties: STYLE_PROPS,
          // Videos are replaced by stills; embedded players cannot be drawn, so theirs stays blank.
          filter: (node) =>
            node.nodeType !== Node.ELEMENT_NODE || !(node.tagName === 'VIDEO' || isHidden(node, hidden, thing)),
          // The underlay holds the pictures and the backgrounds under them, so the render leaves them out.
          // Pictures keep their place; a canvas arrives here as a picture too.
          onCloneEachNode: (clone) => {
            if (clone.nodeType !== Node.ELEMENT_NODE) return;
            // The thing's own border and outline are the listing's, not the post's: left in, the
            // separator line counts as content and stretches the picture's right padding.
            if (clone.hasAttribute(CAPTURE_ATTR)) {
              clone.style.setProperty('border', 'none', 'important');
              clone.style.setProperty('outline', 'none', 'important');
            }
            if (clone.hasAttribute(SPACE_ATTR)) clone.style.setProperty('visibility', 'hidden', 'important');
            if (clone.tagName === 'IMG') {
              clone.removeAttribute('srcset');
              clone.src = BLANK_PIXEL;
              clone.style.setProperty('visibility', 'hidden', 'important');
            } else if (clone.tagName === 'IFRAME') {
              clone.removeAttribute('src');
              clone.style.setProperty('visibility', 'hidden', 'important');
            } else if (clone.hasAttribute(UNDER_ATTR)) {
              clone.style.setProperty('background-image', 'none', 'important');
              clone.style.setProperty('background-color', 'transparent', 'important');
            }
            if (clone.hasAttribute(WASH_ATTR)) clone.style.setProperty('background-color', 'transparent', 'important');
            // The text can come out a hair wider than on screen; its box widens with it instead of wrapping it.
            if (clone.hasAttribute(FIT_ATTR)) clone.style.setProperty('width', 'auto', 'important');
          },
          onCreateForeignObjectSvg: () => {
            context.drawImageCount = Math.min(context.drawImageCount, MAX_REDRAWS);
          },
        });
        const [page, [under, lost]] = await Promise.all([
          modernScreenshot.domToCanvas(context),
          (async () => {
            const under = document.createElement('canvas');
            // Cut at the kept parts' end and reach: the render keeps the thing's full size, so the
            // canvas crops it instead of squeezing it.
            under.width = Math.floor(right * scale);
            under.height = Math.floor(end * scale);
            const ctx = under.getContext('2d');
            ctx.fillStyle = background;
            ctx.fillRect(0, 0, under.width, under.height);
            return [under, await drawUnderlay(ctx, items, scale, picture)];
          })(),
        ]);
        const ctx = under.getContext('2d');
        // At natural size: the canvas is shorter and narrower than the render, so it crops the
        // replies and the rest of the thing's width away instead of squashing the picture.
        ctx.drawImage(page, 0, 0);
        shot = under;
        report.missing = lost;
      } finally {
        thing.removeAttribute(UNDER_ATTR);
        for (const node of thing.querySelectorAll(`[${UNDER_ATTR}]`)) node.removeAttribute(UNDER_ATTR);
        thing.removeAttribute(WASH_ATTR);
        for (const node of thing.querySelectorAll(`[${WASH_ATTR}]`)) node.removeAttribute(WASH_ATTR);
        for (const node of thing.querySelectorAll(`[${SPACE_ATTR}]`)) node.removeAttribute(SPACE_ATTR);
        restoreText();
        restoreMargins();
        restoreVideos();
        if (pseudoStyle) pseudoStyle.remove();
        thing.removeAttribute(CAPTURE_ATTR);
      }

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

    function setIcon(link, name) {
      const svg = link.querySelector('svg');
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

    function flash(link, state, title) {
      link.dataset.state = state;
      link.setAttribute('title', title);
      setIcon(link, state);
      clearTimeout(resetTimers.get(link));
      resetTimers.set(
        link,
        setTimeout(() => {
          delete link.dataset.state;
          link.setAttribute('title', LABEL);
          setIcon(link, 'idle');
        }, DONE_MS)
      );
    }

    // The picture is saved to the downloads folder and copied to the clipboard.
    async function takeScreenshot(link) {
      if (link.dataset.busy === '1') return;
      const thing = link.closest('.thing');
      const meta = thing && getThingMeta(thing);
      if (!meta) return flash(link, 'error', 'No post found');

      link.dataset.busy = '1';
      const report = { missing: 0 };
      const png = renderPost(meta.thing, meta.entry, report);
      // The clipboard is asked inside the click, with the picture still to come, or the browser refuses.
      const copied = (async () => navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]))().then(
        () => true,
        (err) => {
          console.error('[old-reddit screenshot]', err);
          return false;
        }
      );
      try {
        saveFile(await png, `${meta.username}_${meta.id}.png`);
        const lost = report.missing ? ` (${report.missing} picture${report.missing > 1 ? 's' : ''} missing)` : '';
        if (await copied) flash(link, lost ? 'error' : 'done', `Saved and copied${lost}`);
        else flash(link, 'error', `Saved, but the clipboard refused it${lost}`);
      } catch (err) {
        console.error('[old-reddit screenshot]', err);
        flash(link, 'error', 'Could not take the screenshot');
      } finally {
        delete link.dataset.busy;
      }
    }

    // A list item for the button row, in the row's own lowercase style, with an icon before the label.
    function buildSlot() {
      const li = document.createElement('li');
      li.setAttribute(SLOT_ATTR, '1');
      const link = document.createElement('a');
      link.href = '#';
      link.setAttribute('aria-label', LABEL);
      link.setAttribute('title', LABEL);
      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('width', '14');
      svg.setAttribute('height', '14');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');
      link.appendChild(svg);
      link.appendChild(document.createTextNode('screenshot'));
      setIcon(link, 'idle');
      link.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        takeScreenshot(link);
      });
      li.appendChild(link);
      return li;
    }

    function processThing(thing) {
      if (!thing || !thing.isConnected || !thing.matches(THING_SEL)) return;
      const entry = ownEntry(thing);
      const list = entry && buttonsList(entry);
      const existing = entry && entry.querySelector(`[${SLOT_ATTR}]`);
      if (!list || !getThingMeta(thing)) {
        if (existing) existing.remove();
        return;
      }
      const slot = existing || buildSlot();
      // Last in the row: Reddit Enhancement Suite and never-ending Reddit can add rows or items
      // after it, and putting it back on each pass keeps the row in one piece.
      if (slot.parentElement !== list || slot.nextElementSibling) list.appendChild(slot);
    }

    const pending = new Set();
    let scheduled = false;

    function flush() {
      scheduled = false;
      for (const thing of pending) processThing(thing);
      pending.clear();
    }

    function queueThing(thing) {
      if (!thing) return;
      pending.add(thing);
      if (!scheduled) {
        scheduled = true;
        requestAnimationFrame(flush);
      }
    }

    function scanRoot(root) {
      if (!root || root.nodeType !== 1) return;
      if (root.matches(THING_SEL)) queueThing(root);
      const closest = root.closest && root.closest(THING_SEL);
      if (closest) queueThing(closest);
      if (root.querySelectorAll) {
        for (const t of root.querySelectorAll(THING_SEL)) queueThing(t);
      }
    }

    scanRoot(document.body);

    // New posts and comments arrive without a reload: Reddit Enhancement Suite's never-ending Reddit
    // appends them, and its expandos insert their media the same way. Added nodes are batched into
    // one animation frame, so a long page loading at once cannot stutter.
    new MutationObserver((mutations) => {
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (node.nodeType === 1) scanRoot(node);
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
    });
    return;
  }
})();
