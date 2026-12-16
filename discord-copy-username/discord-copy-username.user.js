// ==UserScript==
// @name         discord-copy-username
// @namespace    https://github.com/toshiotomikawa/zenscripts
// @version      1.0.2
// @description  Add a copy button after the account username in Discord's moderator view (English or Portuguese).
// @author       toshiotomikawa
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0Ij48cmVjdCB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHJ4PSI1IiBmaWxsPSIjZmZmIi8+PGcgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMDAwIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PHBhdGggZD0iTTYuMTUgNi4xNUM3LjY4IDQuNzQgOS43NyA0IDEyIDRDMTYuNDggNCAyMCA3LjU2IDIwIDEyQzIwIDE2LjQ4IDE2LjQzIDIwIDExLjkgMjBDNy40NSAyMCA0IDE2LjY1IDQgMTIuMThDNCAxMS4wOSA0LjE5IDEwLjA5IDQuNTUgOS4xNSIvPjxwYXRoIGQ9Ik0xMC43NSA5TDE0LjUgMTJMMTAuNzUgMTUiLz48L2c+PC9zdmc+
// @homepageURL  https://github.com/toshiotomikawa/zenscripts/tree/main/discord-copy-username
// @supportURL   https://github.com/toshiotomikawa/zenscripts/issues
// @updateURL    https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/discord-copy-username/discord-copy-username.user.js
// @downloadURL  https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/discord-copy-username/discord-copy-username.user.js
// @license      MIT
// @match        https://discord.com/*
// @run-at       document-idle
// @grant        GM_addStyle
// @grant        GM_setClipboard
// ==/UserScript==

(function () {
  'use strict';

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
})();
