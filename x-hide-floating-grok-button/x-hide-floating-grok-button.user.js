// ==UserScript==
// @name         x-hide-floating-grok-button
// @namespace    https://github.com/toshiotomikawa/zenscripts
// @version      1.0.2
// @description  Hide the floating Grok button on X/Twitter.
// @author       toshiotomikawa
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0Ij48cmVjdCB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHJ4PSI1IiBmaWxsPSIjZmZmIi8+PGcgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMDAwIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PHBhdGggZD0iTTYuMTUgNi4xNUM3LjY4IDQuNzQgOS43NyA0IDEyIDRDMTYuNDggNCAyMCA3LjU2IDIwIDEyQzIwIDE2LjQ4IDE2LjQzIDIwIDExLjkgMjBDNy40NSAyMCA0IDE2LjY1IDQgMTIuMThDNCAxMS4wOSA0LjE5IDEwLjA5IDQuNTUgOS4xNSIvPjxwYXRoIGQ9Ik0xMC43NSA5TDE0LjUgMTJMMTAuNzUgMTUiLz48L2c+PC9zdmc+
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
    /* New app: the collapsed button in its dock window, matched by icon name, not label.
       An open panel's window has no data-closed, so the panel itself stays openable. */
    [data-slot="xds-dock-window"][data-closed]:has(> button[data-slot="xds-dock-launcher"] svg[data-icon="icon-logo-grok"]),
    button[data-slot="xds-dock-launcher"]:has(svg[data-icon="icon-logo-grok"]) {
      display: none !important;
    }
  `);
})();
