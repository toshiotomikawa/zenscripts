import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { JSDOM, VirtualConsole } from 'jsdom';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const base = 'https://staticdelivery.nexusmods.com/mods/1/images/';

for (const script of ['nexus-download-gallery-button', 'zen-scripts-full']) {
  test(script + ' downloads originals in order and continues after a failure', async t => {
    const virtualConsole = new VirtualConsole();
    virtualConsole.on('jsdomError', assert.fail);
    const dom = new JSDOM(read('fixtures/nexus-posts.html'), {
      virtualConsole,
      url: 'https://www.nexusmods.com/examplegame/mods/42?tab=posts', runScripts: 'outside-only',
    });
    const { window } = dom;
    t.after(() => {
      // The Posts observer also fires while jsdom tears down the document.
      virtualConsole.off('jsdomError', assert.fail);
      window.close();
    });
    const calls = [];
    window.GM_download = request => calls.push(request);
    await new Promise(resolve => window.addEventListener('load', resolve));
    window.eval(read('../' + script + '/' + script + '.user.js'));
    const button = window.document.querySelector('[data-zen-nexus-gallery]');
    if (script === 'zen-scripts-full') assert.ok(window.document.querySelector('[data-zen-nexus-posts]'));
    assert.equal(button.title, button.getAttribute('aria-label'));
    button.click();
    button.click();
    assert.equal(calls.length, 1);
    calls[0].onerror();
    await new Promise(setImmediate);
    calls[1].onload();
    await new Promise(setImmediate);
    assert.deepEqual(calls.map(({ url, name }) => [url, name]), [
      [base + '42/z.png', '001-42-z.png'],
      [base + 'a.jpg', '002-42-a.jpg'],
    ]);
    assert.match(button.title, /1 of 2 failed/);
    assert.equal(button.disabled, false);
  });
}
