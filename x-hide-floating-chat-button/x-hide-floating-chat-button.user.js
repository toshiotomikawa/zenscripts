// ==UserScript==
// @name         x-hide-floating-chat-button
// @namespace    https://github.com/toshiotomikawa/zenscripts
// @version      1.0.0
// @description  Hide the floating Chat button on X/Twitter.
// @author       toshiotomikawa
// @homepageURL  https://github.com/toshiotomikawa/zenscripts/tree/main/x-hide-floating-chat-button
// @supportURL   https://github.com/toshiotomikawa/zenscripts/issues
// @updateURL    https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-hide-floating-chat-button/x-hide-floating-chat-button.user.js
// @downloadURL  https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-hide-floating-chat-button/x-hide-floating-chat-button.user.js
// @license      MIT
// @match        https://x.com/*
// @match        https://twitter.com/*
// @run-at       document-start
// @grant        GM_addStyle
// ==/UserScript==

(function () {
  'use strict';

  // The whole floating drawer: once Messages has been visited, X draws the
  // round button inside it instead of as its own element.
  GM_addStyle(`
    [data-testid="chat-drawer-root"] {
      display: none !important;
    }
  `);
})();
