// ==UserScript==
// @name         nexus-download-gallery-button
// @namespace    https://github.com/toshiotomikawa/zenscripts
// @version      1.0.1
// @description  Downloads full-size Nexus Mods gallery images in order.
// @author       toshiotomikawa
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0Ij48cmVjdCB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHJ4PSI1IiBmaWxsPSIjZmZmIi8+PGcgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMDAwIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PHBhdGggZD0iTTYuMTUgNi4xNUM3LjY4IDQuNzQgOS43NyA0IDEyIDRDMTYuNDggNCAyMCA3LjU2IDIwIDEyQzIwIDE2LjQ4IDE2LjQzIDIwIDExLjkgMjBDNy40NSAyMCA0IDE2LjY1IDQgMTIuMThDNCAxMS4wOSA0LjE5IDEwLjA5IDQuNTUgOS4xNSIvPjxwYXRoIGQ9Ik0xMC43NSA5TDE0LjUgMTJMMTAuNzUgMTUiLz48L2c+PC9zdmc+
// @homepageURL  https://github.com/toshiotomikawa/zenscripts/tree/main/nexus-download-gallery-button
// @supportURL   https://github.com/toshiotomikawa/zenscripts/issues
// @updateURL    https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/nexus-download-gallery-button/nexus-download-gallery-button.user.js
// @downloadURL  https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/nexus-download-gallery-button/nexus-download-gallery-button.user.js
// @license      MIT
// @match        https://www.nexusmods.com/*/mods/*
// @run-at       document-idle
// @grant        GM_download
// @connect      staticdelivery.nexusmods.com
// ==/UserScript==

(function () {
  'use strict';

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
})();
