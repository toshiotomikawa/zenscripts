// ==UserScript==
// @name         old-reddit-screenshot-button
// @namespace    https://github.com/toshiotomikawa/zenscripts
// @version      1.0.5
// @description  Add a screenshot button to posts and comments on old Reddit, which saves a clean, evenly padded picture in the current theme to Downloads and copies it.
// @author       toshiotomikawa
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0Ij48cmVjdCB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHJ4PSI1IiBmaWxsPSIjZmZmIi8+PGcgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMDAwIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PHBhdGggZD0iTTYuMTUgNi4xNUM3LjY4IDQuNzQgOS43NyA0IDEyIDRDMTYuNDggNCAyMCA3LjU2IDIwIDEyQzIwIDE2LjQ4IDE2LjQzIDIwIDExLjkgMjBDNy40NSAyMCA0IDE2LjY1IDQgMTIuMThDNCAxMS4wOSA0LjE5IDEwLjA5IDQuNTUgOS4xNSIvPjxwYXRoIGQ9Ik0xMC43NSA5TDE0LjUgMTJMMTAuNzUgMTUiLz48L2c+PC9zdmc+
// @homepageURL  https://github.com/toshiotomikawa/zenscripts/tree/main/old-reddit-screenshot-button
// @supportURL   https://github.com/toshiotomikawa/zenscripts/issues
// @updateURL    https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/old-reddit-screenshot-button/old-reddit-screenshot-button.user.js
// @downloadURL  https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/old-reddit-screenshot-button/old-reddit-screenshot-button.user.js
// @license      MIT
// @match        https://old.reddit.com/*
// @match        https://www.reddit.com/*
// @require      https://cdn.jsdelivr.net/npm/modern-screenshot@4.7.0/dist/index.js#sha384-5Ua3TI0kiMYH8QdNy+vc5IWS3MTa2DzQEm/uKFDQ+/biJctek9hiSP6moIm2PVog
// @run-at       document-idle
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// @connect      i.redd.it
// @connect      preview.redd.it
// @connect      external-preview.redd.it
// @connect      b.thumbs.redditmedia.com
// @connect      thumbs.redditmedia.com
// @connect      redditmedia.com
// @connect      i.imgur.com
// ==/UserScript==

(function () {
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
})();
