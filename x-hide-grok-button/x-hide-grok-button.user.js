// ==UserScript==
// @name         x-hide-grok-button
// @namespace    https://github.com/toshiotomikawa/zenscripts
// @version      1.1.2
// @description  Hide Grok from the left sidebar and from each post on X/Twitter.
// @author       toshiotomikawa
// @homepageURL  https://github.com/toshiotomikawa/zenscripts/tree/main/x-hide-grok-button
// @supportURL   https://github.com/toshiotomikawa/zenscripts/issues
// @updateURL    https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-hide-grok-button/x-hide-grok-button.user.js
// @downloadURL  https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-hide-grok-button/x-hide-grok-button.user.js
// @license      MIT
// @match        https://x.com/*
// @match        https://twitter.com/*
// @run-at       document-start
// @grant        GM_addStyle
// ==/UserScript==

(function () {
  'use strict';

  // Matched by the link's address, not its label, so it works in every language.
  // Covers both X's legacy header nav and the newer primary <nav> sidebar.
  GM_addStyle(`
    nav > a[href="/i/grok"],
    /* Each post's Grok button: the slot just before More, matched by position so it works in every language.
       The copy and screenshot buttons copy this slot; theirs carry data-zenscripts-header-slot and stay. */
    article div:not([data-zenscripts-header-slot]):has(> button:not([data-testid]) svg):has(+ div button[data-testid="caret"]) {
      display: none !important;
    }
    /* New app, timeline posts: Grok sits among the action bar's buttons. */
    article [role="group"]:has(> [data-engagement-action="reply"]) button:has(svg[data-icon="icon-logo-grok"]) {
      display: none !important;
    }
    /* New app: Grok's slot is the span holding its icon button, just before More, and only
       that tied slot hides: the reply box reuses this icon for its own button. The icon
       name is not a label, so it works in every language. */
    article span:not([data-zenscripts-header-slot]):has(> button svg[data-icon="icon-logo-grok"]):has(+ button[data-slot="xds-menu-trigger"]) {
      display: none !important;
    }
  `);
})();
