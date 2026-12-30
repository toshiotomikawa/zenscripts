import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { JSDOM, VirtualConsole } from 'jsdom';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const base = 'https://staticdelivery.nexusmods.com/mods/1/images/';

for (const script of ['nexus-download-gallery-button', 'zen-scripts-full']) {
  async function setup(t, thumbs) {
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
    if (thumbs) window.document.querySelector('.thumbgallery').innerHTML = thumbs;
    window.eval(read('../' + script + '/' + script + '.user.js'));
    const button = window.document.querySelector('[data-zen-nexus-gallery]');
    if (script === 'zen-scripts-full') assert.ok(window.document.querySelector('[data-zen-nexus-posts]'));
    assert.equal(button.title, button.getAttribute('aria-label'));
    button.click();
    return { button, calls };
  }

  test(script + ' downloads originals in order and continues after a failure', async t => {
    const { button, calls } = await setup(t);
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

  test(script + ' uses the first valid original for each slide', async t => {
    const { calls } = await setup(t, `
      <li class="thumb" data-download-url="false" href="/images/1" data-src="${base}first.png"></li>
      <li class="thumb" href="${base}second.jpg" data-src="${base}ignored.png"></li>`);
    assert.equal(calls[0].url, base + 'first.png');
    calls[0].onload();
    await new Promise(setImmediate);
    assert.equal(calls[1].url, base + 'second.jpg');
    calls[1].onload();
  });

  test(script + ' continues after a 30-second timeout', async t => {
    const { calls } = await setup(t);
    assert.equal(calls[0].timeout, 30000);
    calls[0].ontimeout();
    await new Promise(setImmediate);
    assert.equal(calls[1].name, '002-42-a.jpg');
    calls[1].onload();
  });

  test(script + ' ignores clones and repeated originals', async t => {
    const { calls } = await setup(t, `
      <li class="thumb clone" data-src="${base}clone.jpg"></li>
      <li class="thumb" data-src="${base}a.jpg"></li>
      <li class="thumb" data-src="${base}a.jpg"></li>`);
    assert.equal(calls[0].name, '001-42-a.jpg');
    calls[0].onload();
    await new Promise(setImmediate);
    assert.equal(calls.length, 1);
  });

  test(script + ' shows a busy cursor and singular success message', async t => {
    const { button, calls } = await setup(t, `<li class="thumb" data-src="${base}a.jpg"></li>`);
    assert.equal(button.style.cursor, 'wait');
    calls[0].onload();
    await new Promise(setImmediate);
    assert.equal(button.style.cursor, 'pointer');
    assert.equal(button.title, 'Downloaded 1 image. Download again');
  });
}
