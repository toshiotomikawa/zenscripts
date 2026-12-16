// ==UserScript==
// @name         youtube-no-translate-button
// @namespace    https://github.com/toshiotomikawa/zenscripts
// @version      2.3
// @description  Removes the translate button from YouTube comments, leaving no gap.
// @author       toshiotomikawa
// @homepageURL  https://github.com/toshiotomikawa/zenscripts/tree/main/youtube-no-translate-button
// @supportURL   https://github.com/toshiotomikawa/zenscripts/issues
// @updateURL    https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/youtube-no-translate-button/youtube-no-translate-button.user.js
// @downloadURL  https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/youtube-no-translate-button/youtube-no-translate-button.user.js
// @license      MIT
// @match        https://www.youtube.com/*
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0Ij48cmVjdCB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHJ4PSI1IiBmaWxsPSIjZmZmIi8+PGcgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMDAwIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PHBhdGggZD0iTTYuMTUgNi4xNUM3LjY4IDQuNzQgOS43NyA0IDEyIDRDMTYuNDggNCAyMCA3LjU2IDIwIDEyQzIwIDE2LjQ4IDE2LjQzIDIwIDExLjkgMjBDNy40NSAyMCA0IDE2LjY1IDQgMTIuMThDNCAxMS4wOSA0LjE5IDEwLjA5IDQuNTUgOS4xNSIvPjxwYXRoIGQ9Ik0xMC43NSA5TDE0LjUgMTJMMTAuNzUgMTUiLz48L2c+PC9zdmc+
// @grant        none
// @run-at       document-end
// ==/UserScript==

(function() {
    'use strict';

    // Remove any translate button from the DOM
    function removeTranslateButtons() {
        document.querySelectorAll('ytd-tri-state-button-view-model.translate-button')
            .forEach(el => el.remove());
    }

    // Initial cleanup
    removeTranslateButtons();

    // Watch for new comments (infinite scroll, navigation)
    const observer = new MutationObserver(mutations => {
        for (const mutation of mutations) {
            for (const node of mutation.addedNodes) {
                if (node.nodeType === Node.ELEMENT_NODE) {
                    // Remove buttons inside the added node
                    if (node.querySelectorAll) {
                        node.querySelectorAll('ytd-tri-state-button-view-model.translate-button')
                            .forEach(el => el.remove());
                    }
                    // In case the added node itself is the button
                    if (node.matches && node.matches('ytd-tri-state-button-view-model.translate-button')) {
                        node.remove();
                    }
                }
            }
        }
    });

    observer.observe(document.body, { childList: true, subtree: true });
})();