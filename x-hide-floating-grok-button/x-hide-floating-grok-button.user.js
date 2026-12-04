// ==UserScript==
// @name         x-hide-floating-grok-button
// @namespace    https://github.com/toshiotomikawa/zenscripts
// @version      1.0.0
// @description  Hide the floating Grok button on X/Twitter.
// @author       toshiotomikawa
// @homepageURL  https://github.com/toshiotomikawa/zenscripts/tree/main/x-hide-floating-grok-button
// @supportURL   https://github.com/toshiotomikawa/zenscripts/issues
// @updateURL    https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-hide-floating-grok-button/x-hide-floating-grok-button.user.js
// @downloadURL  https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-hide-floating-grok-button/x-hide-floating-grok-button.user.js
// @license      MIT
// @match        https://x.com/*
// @match        https://twitter.com/*
// @run-at       document-start
// @grant        GM_addStyle
// ==/UserScript==

(function () {
  'use strict';

  // Only the round button, fresh or after minimizing the panel: the panel itself
  // still opens from the Grok buttons on posts. No labels, so any language works.
  GM_addStyle(`
    [data-testid="GrokDrawer"]:has(> button[data-testid="GrokDrawerHeader"]),
    [data-testid="GrokDrawer"]:has([data-testid="GrokDrawerHeader"] > :is(button, [role="button"])) {
      display: none !important;
    }
  `);
})();
