// ==UserScript==
// @name         x-hide-whats-happening
// @namespace    https://github.com/toshiotomikawa/zenscripts
// @version      1.1.2
// @description  Hide only the "What's happening" trending card in the right sidebar on X/Twitter.
// @author       toshiotomikawa
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0Ij48cmVjdCB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHJ4PSI1IiBmaWxsPSIjZmZmIi8+PGcgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMDAwIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PHBhdGggZD0iTTYuMTUgNi4xNUM3LjY4IDQuNzQgOS43NyA0IDEyIDRDMTYuNDggNCAyMCA3LjU2IDIwIDEyQzIwIDE2LjQ4IDE2LjQzIDIwIDExLjkgMjBDNy40NSAyMCA0IDE2LjY1IDQgMTIuMThDNCAxMS4wOSA0LjE5IDEwLjA5IDQuNTUgOS4xNSIvPjxwYXRoIGQ9Ik0xMC43NSA5TDE0LjUgMTJMMTAuNzUgMTUiLz48L2c+PC9zdmc+
// @homepageURL  https://github.com/toshiotomikawa/zenscripts/tree/main/x-hide-whats-happening
// @supportURL   https://github.com/toshiotomikawa/zenscripts/issues
// @updateURL    https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-hide-whats-happening/x-hide-whats-happening.user.js
// @downloadURL  https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-hide-whats-happening/x-hide-whats-happening.user.js
// @license      MIT
// @match        https://x.com/*
// @match        https://twitter.com/*
// @run-at       document-start
// @grant        GM_addStyle
// ==/UserScript==

(function () {
  'use strict';

  // Matched by trend links and the card's "Show more" Explore/Trends link, not its label,
  // so it works in every language and even when X renders an empty card with no trend rows.
  GM_addStyle(`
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
})();
