// Behaviour of nexus-download-posts-button, on the standalone and the bundle: a made-up mod page
// whose comment pages are served by a fake XMLHttpRequest.   node --test tests/nexus-posts.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { JSDOM, VirtualConsole } from 'jsdom';

const here = import.meta.dirname;
const read = (file) => fs.readFileSync(path.join(here, file), 'utf8');
const PAGE = read('fixtures/nexus-posts.html');
const SCRIPTS = {
  standalone: read('../nexus-download-posts-button/nexus-download-posts-button.user.js'),
  bundle: read('../zen-scripts-full/zen-scripts-full.user.js'),
};

const comment = (id, text, { replies = [], classes = '', locked, author = 'user' + id } = {}) => `
  <li class="comment ${classes}" id="comment-${id}">
    <div class="comment-head"><span class="comment-name"><a>${author}</a></span></div>
    <div class="comment-content">
      ${locked ? `<div class="locked" style="${locked === 'yes' ? '' : 'display:none;'}">Locked</div>` : ''}
      <time data-date="1700000000">x</time>
      <div class="comment-content-text">${text}</div>
    </div>
    ${replies.length ? `<ol class="comment-kids">${replies.join('')}</ol>` : ''}
  </li>`;

const listing = (page, total, shown, comments) => `
  <div id="comment-container">
    <h2 id="comment-count" data-comment-count="${shown}">${shown} comments</h2>
    ${total > 1 ? `<div class="pagination"><ul>${Array.from({ length: total }, (_, i) => i + 1).map((n) => n === page
      ? `<li><a class="page-selected">${n}</a></li>`
      : `<li><a onclick="return window.RH_CommentContainer.Send('page', '${n}');">${n}</a></li>`).join('')}</ul></div>` : ''}
    <ol>${comments.join('')}</ol>
  </div>`;

const sticky = comment(1, 'Pinned note', { classes: 'comment-sticky', locked: 'yes' });
const RICH = [
  '  Line one<br><br># not a heading<br>&gt; not a reply',
  '<pre><code>a = 1<br>  b = `2`</code></pre>',
  '<figure class="quote"><svg></svg><blockquote>quoted<br>words</blockquote></figure>',
  '<div class="bbc_spoiler">Spoiler: <div class="bbc_spoiler_show">Show</div><div class="bbc_spoiler_content">hidden part</div></div>',
  '<a href="/examplegame/mods/7">the patch</a> <a href="https://example.com/x">https://example.com/x</a>',
  '<div class="img-wrapper"><img src="https://example.com/shot.png"></div> <img class="emoticon" src="/assets/images/emoticons/dark/happy.gif">',
  '<ul class="content_list content_list_ordered"><li>first</li><li>second</li></ul>',
].join('<br>');

// Three pages, the sticky on each; comment 3 repeats on page 2 after shifting down.
const PAGES = {
  1: [sticky, comment(2, RICH, { replies: [comment(21, 'reply', { replies: [comment(211, 'deeper', { locked: 'no' })] })] }), comment(3, 'three')],
  2: [sticky, comment(3, 'three'), comment(4, 'four')],
  3: [sticky, comment(5, 'five')],
};
// Seven comments, one of them pinned, which Nexus leaves out of its count.
const ALL = 6;

async function run(src, { shown = ALL, serve, stopAt } = {}) {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('error', (...a) => errors.push(a.join(' ')));
  const dom = new JSDOM(PAGE, { url: 'https://www.nexusmods.com/examplegame/mods/42?tab=posts', runScripts: 'outside-only', virtualConsole });
  const { window } = dom;
  const requests = [];
  const delays = [];
  const saved = [];
  const realTimeout = window.setTimeout.bind(window);
  window.setTimeout = (fn, ms) => { delays.push(ms); return realTimeout(fn, ms / 1000); };
  window.GM_addStyle = () => {};
  window.URL.createObjectURL = (blob) => { saved.push({ blob }); return 'blob:test'; };
  window.URL.revokeObjectURL = () => {};
  window.HTMLAnchorElement.prototype.click = function () { saved.at(-1).name = this.download; };
  window.XMLHttpRequest = class {
    headers = {};
    open(method, url) { this.method = method; this.url = url; }
    setRequestHeader(k, v) { this.headers[k] = v; }
    abort() { this.aborted = true; this.onabort(); }
    send() {
      const page = Number(this.url.match(/,page:(\d+)$/)[1]);
      const times = requests.filter((r) => r.page === page).length;
      const says = window.document.querySelector('[data-zen-nexus-posts]').getAttribute('aria-label');
      requests.push({ page, method: this.method, url: this.url, headers: this.headers, says });
      const reply = serve?.(page, times) || { status: 200, body: listing(page, 3, shown, PAGES[page]) };
      if (page === stopAt?.[0] && times === stopAt[1]) return void realTimeout(() => window.document.querySelector('[data-zen-nexus-posts]').click(), 1);
      realTimeout(() => { if (this.aborted) return; this.status = reply.status; this.responseText = reply.body; this.onload(); }, 1);
    }
  };
  try {
    window.eval(src);
    await new Promise((r) => realTimeout(r, 30));
    const button = window.document.querySelector('[data-zen-nexus-posts]');
    assert.ok(button, 'no button');
    assert.equal(button.getAttribute('aria-label'), 'Save all posts as Markdown');
    button.click();
    for (let i = 0; i < 300 && !saved.length; i++) await new Promise((r) => realTimeout(r, 5));
    assert.equal(saved.length, 1, 'no file saved: ' + errors.join('; '));
    const text = await new Promise((resolve) => {
      const reader = new window.FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsText(saved[0].blob);
    });
    await new Promise((r) => realTimeout(r, 30));
    const says = window.document.querySelector('[data-zen-nexus-posts]').getAttribute('aria-label');
    return { text, says, name: saved[0].name, requests, delays };
  } finally {
    window.close();
  }
}

const ids = (text) => [...text.matchAll(/^(?:> )*### .* #(\d+)$/gm)].map((m) => m[1]);

for (const [which, src] of Object.entries(SCRIPTS)) {
  test(`${which}: every comment once, replies nested, text kept`, async () => {
    const { text, name, requests, delays } = await run(src);
    assert.match(name, /^nexus-examplegame-42-posts-\d{4}-\d\d-\d\d\.md$/);
    assert.deepEqual(ids(text), ['1', '2', '21', '211', '3', '4', '5']);
    assert.match(text, /^- Status: complete$/m);
    assert.match(text, /^- Version: 1\.2\.3$/m);
    assert.match(text, /^- Comments Nexus counts: 6\n- Comments saved: 7 \(1 pinned, which Nexus does not count\)\n- Pages read: 3 of 3$/m);
    assert.match(text, /^### user1 · 2023-11-14 22:13 UTC · sticky · locked · #1$/m);
    assert.match(text, /^> ### user21 /m);
    assert.match(text, /^> > ### user211 · 2023-11-14 22:13 UTC · #211$/m);
    for (const part of ['Line one\n\n\\# not a heading\n\\> not a reply', '```\na = 1\n  b = `2`\n```', '> quoted\n> words', 'hidden part',
      '[the patch](https://www.nexusmods.com/examplegame/mods/7) https://example.com/x', '![](https://example.com/shot.png)', ':happy:', '1. first', '2. second']) {
      assert.ok(text.includes(part), 'missing: ' + part + '\n' + text);
    }
    assert.ok(!text.includes('Show'));
    assert.deepEqual(requests.map((r) => r.page), [1, 2, 3]);
    assert.equal(requests[0].url, '/Core/Libs/Common/Widgets/CommentContainer?RH_CommentContainer=game_id:1,object_id:42,object_type:1,thread_id:777,tabbed:1,skip_opening_post:0,page_size:10,page:1');
    assert.ok(requests.every((r) => r.method === 'GET' && r.headers['X-Requested-With'] === 'XMLHttpRequest'));
    assert.equal(delays.filter((ms) => ms === 1000).length, 3, 'a second after every request');
  });

  test(`${which}: a comment that jumped to page 1 is found`, async () => {
    const { text, requests } = await run(src, {
      shown: ALL + 1,
      serve: (page, times) => page === 1 && times ? { status: 200, body: listing(1, 3, ALL + 1, [sticky, comment(6, 'bumped')]) } : null,
    });
    assert.ok(ids(text).includes('6'));
    assert.match(text, /^- Status: complete$/m);
    assert.deepEqual(requests.map((r) => r.page), [1, 2, 3, 1]);
  });

  test(`${which}: a comment that jumped to page 1 during the second read is found`, async () => {
    const { text, says, requests } = await run(src, {
      shown: ALL + 1,
      serve: (page, times) => page === 1 && times === 2 ? { status: 200, body: listing(1, 3, ALL + 1, [sticky, comment(6, 'bumped')]) } : null,
    });
    assert.ok(ids(text).includes('6'));
    assert.match(text, /^- Status: complete$/m);
    assert.doesNotMatch(text, /counter says/);
    assert.equal(says, 'Saved 8 of 8');
    assert.deepEqual(requests.map((r) => r.page), [1, 2, 3, 1, 2, 3, 1]);
  });

  test(`${which}: one refusal is retried`, async () => {
    const { text, delays } = await run(src, { serve: (page, times) => page === 2 && !times ? { status: 429, body: '' } : null });
    assert.match(text, /^- Status: complete$/m);
    assert.ok(delays.includes(5000));
  });

  for (const [what, reply, why] of [
    ['HTTP 403', { status: 403, body: '' }, 'HTTP 403'],
    ['a challenge page', { status: 200, body: '<title>Just a moment...</title>' }, 'no comment list in the reply'],
  ]) {
    test(`${which}: gives up on ${what} and says what is missing`, async () => {
      const { text, requests, delays } = await run(src, { serve: (page) => (page === 2 ? reply : null) });
      assert.ok(text.includes(`- Status: INCOMPLETE, pages not read: 2-3 (gave up at page 2: ${why}); 2 fewer comments than Nexus counts`), text);
      assert.match(text, /^- Pages read: 1 of 3$/m);
      assert.equal(requests.filter((r) => r.page === 2).length, 3);
      assert.ok(delays.includes(5000) && delays.includes(20000));
    });
  }

  test(`${which}: a second click stops and saves what it has`, async () => {
    const { text, requests } = await run(src, { stopAt: [2, 0] });
    assert.ok(text.includes('- Status: INCOMPLETE, pages not read: 2-3 (stopped by the button); 2 fewer'), text);
    assert.deepEqual(ids(text), ['1', '2', '21', '211', '3']);
    assert.deepEqual(requests.map((r) => r.page), [1, 2]);
  });

  test(`${which}: a counter higher than every page shows is complete after a second read`, async () => {
    const { text, says, requests } = await run(src, { shown: ALL + 2 });
    assert.match(text, /^- Status: complete$/m);
    assert.match(text, /^- Comments saved: 7 \(1 pinned, which Nexus does not count\)\n- Nexus's counter says 2 more, on none of its pages\n- Pages read: 3 of 3$/m);
    assert.equal(says, 'Saved 7, all Nexus shows');
    assert.deepEqual(requests.map((r) => r.page), [1, 2, 3, 1, 2, 3, 1]);
    assert.deepEqual(requests.slice(3).map((r) => r.says), [1, 2, 3, 1].map((n) => `Stop and save (Checking ${n}/3)`));
  });

  test(`${which}: a comment moved back by a deletion during the read is found`, async () => {
    const list = (page, ...ids) => ({ status: 200, body: listing(page, 3, 6, [sticky, ...ids.map((id) => comment(id, 'c' + id))]) });
    // Comment 4 goes after page 2 is read, so 5 moves back from page 3 onto page 2.
    const { text, says } = await run(src, {
      serve: (page, times) => page === 1 ? list(1, 2, 3)
        : page === 2 ? (times ? list(2, 5) : list(2, 4))
          : list(3, 7),
    });
    assert.ok(ids(text).includes('5'), text);
    assert.match(text, /^- Status: complete$/m);
    assert.match(text, /^- Nexus's counter says 1 more, on none of its pages$/m);
    assert.equal(says, 'Saved 6, all Nexus shows');
  });

  const growing = (shown, asking, extra, grown = false) => (page, times) => {
    grown ||= page === 1 && times >= asking;
    if (page === 4) return { status: 200, body: listing(4, 4, shown, [sticky, comment(7, 'new page')]) };
    if (page === 1 && times >= asking) return { status: 200, body: listing(1, 4, shown, [sticky, ...(extra ? [comment(6, 'bumped')] : PAGES[1].slice(1))]) };
    return { status: 200, body: listing(page, grown ? 4 : 3, shown, PAGES[page]) };
  };

  for (const [when, asking, extra] of [['the second read', 1, false], ['the look at page 1', 2, false], ['the look at page 1 that closes the gap', 2, true]]) {
    test(`${which}: a page that appears during ${when} is read before complete`, async () => {
      // One comment on the new page, plus the bumped one when page 1 brings it.
      const shown = ALL + (extra ? 1 : 2);
      const { text, requests } = await run(src, { shown, serve: growing(shown, asking, extra) });
      assert.ok(requests.some((r) => r.page === 4), text);
      assert.ok(ids(text).includes('7'), text);
      assert.match(text, /^- Status: complete$/m);
      assert.match(text, /^- Pages read: 4 of 4$/m);
    });
  }

  for (const [when, asking] of [['the second read', 1], ['the look at page 1', 2]]) {
    test(`${which}: a stop just after the pages grew during ${when} is not complete`, async () => {
      const { text, says } = await run(src, { shown: ALL + 1, serve: growing(ALL + 1, asking, true), stopAt: [4, 0] });
      assert.ok(text.includes('- Status: INCOMPLETE, pages not read: 4 (stopped by the button)'), text);
      assert.match(text, /^- Pages read: 3 of 4$/m);
      assert.match(says, /^Saved, incomplete/);
    });
  }

  test(`${which}: a look at page 1 that runs out of pages with the gap open is not complete`, async () => {
    const { text, requests } = await run(src, {
      shown: ALL + 10,
      serve: (page, times) => times >= 2 ? { status: 200, body: listing(page, 3, ALL + 10, [sticky, comment(60 + page, 'new')]) } : null,
    });
    assert.deepEqual(requests.map((r) => r.page), [1, 2, 3, 1, 2, 3, 1, 2, 3]);
    assert.match(text, /^- Status: INCOMPLETE, 7 fewer comments than Nexus counts$/m);
    assert.doesNotMatch(text, /counter says/);
  });

  test(`${which}: fewer pages at the end never reads as more pages read than there are`, async () => {
    const { text } = await run(src, {
      serve: (page, times) => times ? { status: 200, body: listing(page, 2, ALL + 2, PAGES[page]) } : { status: 200, body: listing(page, 3, ALL + 2, PAGES[page]) },
    });
    assert.match(text, /^- Pages read: 2 of 2$/m);
  });

  for (const [when, failing, at] of [['the second read', [2, 1], 'page 2'], ['the look at page 1 after it', [1, 2], 'page 1']]) {
    test(`${which}: a failure in ${when} is not complete`, async () => {
      const { text, says } = await run(src, {
        shown: ALL + 2,
        serve: (page, times) => page === failing[0] && times >= failing[1] ? { status: 403, body: '' } : null,
      });
      assert.ok(text.includes(`- Status: INCOMPLETE, every page was read once, but the check was not finished (gave up at ${at}: HTTP 403); 2 fewer comments than Nexus counts`), text);
      assert.doesNotMatch(text, /counter says/);
      assert.equal(says, 'Saved, incomplete: 7 of 9');
    });
  }

  test(`${which}: a stop during the second read is not complete`, async () => {
    const { text, says, requests } = await run(src, { shown: ALL + 2, stopAt: [2, 1] });
    assert.ok(text.includes('- Status: INCOMPLETE, every page was read once, but the check was not finished (stopped by the button); 2 fewer comments than Nexus counts'), text);
    assert.match(text, /^- Pages read: 3 of 3$/m);
    assert.equal(says, 'Saved, incomplete: 7 of 9');
    assert.deepEqual(requests.map((r) => r.page), [1, 2, 3, 1, 2]);
  });

  for (const shown of ['', 'many']) {
    test(`${which}: a count of "${shown}" never reads as complete`, async () => {
      const { text } = await run(src, { shown });
      assert.match(text, /^- Status: INCOMPLETE, Nexus showed no comment count$/m);
      assert.match(text, /^- Comments Nexus counts: not shown$/m);
    });
  }

  test(`${which}: the mod author's pinned posts carry the mark`, async () => {
    const pinned = (id, author) => comment(id, 'pin', { classes: 'comment-sticky', author });
    const posts = [pinned(1, 'Uploader'), pinned(2, 'Helper'), pinned(3, 'Someone'),
      comment(4, 'hi', { replies: [comment(41, 'yes', { classes: 'comment-author', author: 'Helper' })] })];
    const { text } = await run(src, { shown: 2, serve: () => ({ status: 200, body: listing(1, 1, 2, posts) }) });
    assert.match(text, /^### Uploader · .* · mod author · sticky · #1$/m);
    assert.match(text, /^### Helper · .* · mod author · sticky · #2$/m);
    assert.match(text, /^### Someone · [^·]* · sticky · #3$/m);
    assert.match(text, /^### user4 · [^·]* · #4$/m);
  });

  test(`${which}: a first line cannot pass for a heading, nor a name split one`, async () => {
    const posts = [comment(1, '   # not a heading', { author: 'two\n   lines' })];
    const { text } = await run(src, { shown: 1, serve: () => ({ status: 200, body: listing(1, 1, 1, posts) }) });
    assert.match(text, /^\\# not a heading$/m);
    assert.match(text, /^### two lines · .* · #1$/m);
  });
}
