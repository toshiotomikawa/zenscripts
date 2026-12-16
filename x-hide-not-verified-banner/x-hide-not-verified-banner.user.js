// ==UserScript==
// @name         x-hide-not-verified-banner
// @namespace    https://github.com/toshiotomikawa/zenscripts
// @version      1.1.1
// @description  Hide the "You aren't verified yet" banner on X/Twitter profiles.
// @author       toshiotomikawa
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0Ij48cmVjdCB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHJ4PSI1IiBmaWxsPSIjZmZmIi8+PGcgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMDAwIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PHBhdGggZD0iTTYuMTUgNi4xNUM3LjY4IDQuNzQgOS43NyA0IDEyIDRDMTYuNDggNCAyMCA3LjU2IDIwIDEyQzIwIDE2LjQ4IDE2LjQzIDIwIDExLjkgMjBDNy40NSAyMCA0IDE2LjY1IDQgMTIuMThDNCAxMS4wOSA0LjE5IDEwLjA5IDQuNTUgOS4xNSIvPjxwYXRoIGQ9Ik0xMC43NSA5TDE0LjUgMTJMMTAuNzUgMTUiLz48L2c+PC9zdmc+
// @homepageURL  https://github.com/toshiotomikawa/zenscripts/tree/main/x-hide-not-verified-banner
// @supportURL   https://github.com/toshiotomikawa/zenscripts/issues
// @updateURL    https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-hide-not-verified-banner/x-hide-not-verified-banner.user.js
// @downloadURL  https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-hide-not-verified-banner/x-hide-not-verified-banner.user.js
// @license      MIT
// @match        https://x.com/*
// @match        https://twitter.com/*
// @run-at       document-start
// @grant        GM_addStyle
// ==/UserScript==

(function () {
  'use strict';

  // Matched by the banner's "Get verified" sign-up link, not its text, so it works in every language.
  // Covers both X's legacy primaryColumn card and the newer semantic <main> callout wrapper.
  GM_addStyle(`
    [data-testid="primaryColumn"] div:has(> div > a[href^="/i/premium_sign_up"]),
    main div:has(> [class*="callout"] a[href^="/i/premium_sign_up"]) {
      display: none !important;
    }
  `);
})();
