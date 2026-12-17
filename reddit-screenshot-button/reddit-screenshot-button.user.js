// ==UserScript==
// @name         reddit-screenshot-button
// @namespace    https://github.com/toshiotomikawa/zenscripts
// @version      1.0.0
// @description  Add a native-styled screenshot button to each post and comment on Reddit's new design, which saves a clean, evenly padded picture of it in the current theme to Downloads and copies it.
// @author       toshiotomikawa
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0Ij48cmVjdCB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHJ4PSI1IiBmaWxsPSIjZmZmIi8+PGcgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMDAwIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PHBhdGggZD0iTTYuMTUgNi4xNUM3LjY4IDQuNzQgOS43NyA0IDEyIDRDMTYuNDggNCAyMCA3LjU2IDIwIDEyQzIwIDE2LjQ4IDE2LjQzIDIwIDExLjkgMjBDNy40NSAyMCA0IDE2LjY1IDQgMTIuMThDNCAxMS4wOSA0LjE5IDEwLjA5IDQuNTUgOS4xNSIvPjxwYXRoIGQ9Ik0xMC43NSA5TDE0LjUgMTJMMTAuNzUgMTUiLz48L2c+PC9zdmc+
// @homepageURL  https://github.com/toshiotomikawa/zenscripts/tree/main/reddit-screenshot-button
// @supportURL   https://github.com/toshiotomikawa/zenscripts/issues
// @updateURL    https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/reddit-screenshot-button/reddit-screenshot-button.user.js
// @downloadURL  https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/reddit-screenshot-button/reddit-screenshot-button.user.js
// @license      MIT
// @match        https://www.reddit.com/*
// @require      https://cdn.jsdelivr.net/npm/modern-screenshot@4.7.0/dist/index.js#sha384-5Ua3TI0kiMYH8QdNy+vc5IWS3MTa2DzQEm/uKFDQ+/biJctek9hiSP6moIm2PVog
// @run-at       document-idle
// @grant        GM_xmlhttpRequest
// @connect      redd.it
// @connect      redditmedia.com
// @connect      redditstatic.com
// @connect      imgur.com
// ==/UserScript==

(function () {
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
})();
