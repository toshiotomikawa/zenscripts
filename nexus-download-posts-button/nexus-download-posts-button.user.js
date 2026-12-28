// ==UserScript==
// @name         nexus-download-posts-button
// @namespace    https://github.com/toshiotomikawa/zenscripts
// @version      1.0.3
// @description  Adds a button to a Nexus Mods page's Posts tab that saves every comment as one Markdown file.
// @author       toshiotomikawa
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0Ij48cmVjdCB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHJ4PSI1IiBmaWxsPSIjZmZmIi8+PGcgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMDAwIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PHBhdGggZD0iTTYuMTUgNi4xNUM3LjY4IDQuNzQgOS43NyA0IDEyIDRDMTYuNDggNCAyMCA3LjU2IDIwIDEyQzIwIDE2LjQ4IDE2LjQzIDIwIDExLjkgMjBDNy40NSAyMCA0IDE2LjY1IDQgMTIuMThDNCAxMS4wOSA0LjE5IDEwLjA5IDQuNTUgOS4xNSIvPjxwYXRoIGQ9Ik0xMC43NSA5TDE0LjUgMTJMMTAuNzUgMTUiLz48L2c+PC9zdmc+
// @homepageURL  https://github.com/toshiotomikawa/zenscripts/tree/main/nexus-download-posts-button
// @supportURL   https://github.com/toshiotomikawa/zenscripts/issues
// @updateURL    https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/nexus-download-posts-button/nexus-download-posts-button.user.js
// @downloadURL  https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/nexus-download-posts-button/nexus-download-posts-button.user.js
// @license      MIT
// @match        https://www.nexusmods.com/*/mods/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const BUTTON = 'data-zen-nexus-posts';
  const GAP_MS = 1000;
  const RETRY_MS = [5000, 20000];
  const TIMEOUT_MS = 30000;
  const PAGE_SIZE = 10;
  const SVG = (path) =>
    '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:middle"><path d="' + path + '"/></svg>';
  const DOWNLOAD = SVG('M12 3v12m0 0l-5-5m5 5l5-5M4 21h16');
  const STOP = SVG('M6 6h12v12H6z');

  // The save in progress, if any. It outlives the button, which Nexus redraws on every page change.
  let job = null;
  let notice = '';

  // ---------------------------------------------------------------------------
  // The page
  // ---------------------------------------------------------------------------

  // What the Posts tab asks Nexus for, read from the tab's own link.
  function target() {
    const mod = location.pathname.match(/^\/([^/]+)\/mods\/(\d+)/);
    const tab = document.querySelector('#mod-page-tab-posts a[data-target*="CommentContainer"]');
    if (!mod || !tab) return null;
    const query = new URL(tab.getAttribute('data-target'), location.origin).searchParams;
    const ids = ['game_id', 'object_id', 'object_type', 'thread_id'].map((key) => [key, query.get(key)]);
    if (ids.some(([, value]) => !/^\d+$/.test(value || ''))) return null;
    const text = (selector) => (document.querySelector(selector)?.textContent || '').trim();
    return {
      game: mod[1],
      mod: mod[2],
      name: text('#pagetitle h1') || document.title,
      version: text('li.stat-version .stat'),
      uploader: text('#fileinfo .sideitem a[href*="/users/"]'),
      query: ids.concat([['tabbed', 1], ['skip_opening_post', 0], ['page_size', PAGE_SIZE]])
        .map(([key, value]) => key + ':' + value).join(','),
    };
  }

  // ---------------------------------------------------------------------------
  // Markdown
  // ---------------------------------------------------------------------------

  // A comment's HTML as Markdown. Code and quotes are set aside while the rest is tidied,
  // and a line the writer began like a heading or a quote is escaped, so it cannot pass for one.
  function toMarkdown(root) {
    const kept = [];
    const keep = (s) => '\n\n\u0000' + (kept.push(s) - 1) + '\u0000\n\n';

    function children(el, pre) {
      let out = '';
      for (const child of el.childNodes) out += render(child, pre);
      return out;
    }

    function render(node, pre) {
      if (node.nodeType === 3) {
        const s = node.data.replace(/[\u0000\uFEFF]/g, '');
        return pre ? s : s.replace(/[\s\u00a0]+/g, ' ');
      }
      if (node.nodeType !== 1) return '';
      const tag = node.localName;
      const has = (c) => node.classList.contains(c);
      if (tag === 'br') return '\n';
      if (tag === 'script' || tag === 'style' || tag === 'svg' || has('bbc_spoiler_show')) return '';
      if (pre) return children(node, true);
      if (tag === 'pre' || tag === 'code') {
        const code = children(node, true).replace(/^\n+|\n+$/g, '');
        const ticks = Math.max(0, ...(code.match(/`+/g) || []).map((t) => t.length));
        if (tag === 'code' && !code.includes('\n') && !ticks) return '`' + code + '`';
        const fence = '`'.repeat(Math.max(3, ticks + 1));
        return keep(fence + '\n' + code + '\n' + fence);
      }
      if (tag === 'img') {
        const src = node.getAttribute('src') || '';
        const face = src.match(/\/emoticons\/(?:[^/]+\/)*(\w+)\.\w+$/);
        return face ? ':' + face[1] + ':' : src ? '![](' + absolute(src) + ')' : '';
      }
      if (tag === 'iframe' || tag === 'video') {
        const src = node.getAttribute('src') || node.querySelector('source')?.getAttribute('src');
        return src ? ' ' + absolute(src) + ' ' : '';
      }
      if (tag === 'a') {
        const href = node.getAttribute('href');
        const label = children(node).trim();
        if (!href || href.startsWith('javascript:') || href === '#') return label;
        const url = absolute(href);
        return !label || label === href || label === url ? url : '[' + label + '](' + url + ')';
      }
      if (tag === 'blockquote') {
        return keep(finish(children(node)).replace(/^/gm, '> '));
      }
      if (tag === 'li') {
        const list = node.parentElement;
        const ordered = list.localName === 'ol' || list.classList.contains('content_list_ordered');
        const n = [...list.children].filter((c) => c.localName === 'li').indexOf(node) + 1;
        return '\n' + (ordered ? n + '. ' : '- ') + children(node).trim();
      }
      if (has('wbbtab')) return '\t';
      const inner = children(node);
      return /^(div|p|ul|ol|figure|table|tr|h[1-6])$/.test(tag) ? '\n' + inner + '\n' : inner;
    }

    function finish(s) {
      return s
        .replace(/ *\n */g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
        .replace(/^(#|>|```|~~~)/gm, '\\$1')
        .replace(/\u0000(\d+)\u0000/g, (_, i) => kept[i]);
    }

    return root ? finish(children(root)) : '';
  }

  function absolute(url) {
    try {
      return new URL(url, 'https://www.nexusmods.com/').href;
    } catch {
      return url;
    }
  }

  // ---------------------------------------------------------------------------
  // Reading the pages
  // ---------------------------------------------------------------------------

  // Adds the comments not seen yet, by ID, and says how many there were.
  function collect(doc, comments) {
    let added = 0;
    for (const li of doc.querySelectorAll('li.comment[id^="comment-"]')) {
      const id = li.id.slice(8);
      if (comments.has(id)) continue;
      const own = (selector) => li.querySelector(':scope > ' + selector);
      const locked = own('.comment-content > .locked');
      const time = own('.comment-content > time[data-date]');
      const parent = li.parentElement.closest('li.comment');
      comments.set(id, {
        id,
        parent: parent ? parent.id.slice(8) : null,
        author: (own('.comment-head .comment-name')?.textContent || 'unknown').replace(/\s+/g, ' ').trim(),
        date: time ? new Date(time.dataset.date * 1000).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : 'no date',
        marks: [
          li.classList.contains('comment-author') && 'mod author',
          li.classList.contains('comment-sticky') && 'sticky',
          locked && locked.style.display !== 'none' && 'locked',
        ].filter(Boolean),
        text: toMarkdown(own('.comment-content > .comment-content-text')),
      });
      added++;
    }
    return added;
  }

  // One page, or why it could not be read. A challenge or sign-in page has no comment list.
  function request(url, page, run) {
    return new Promise((resolve) => {
      const xhr = new XMLHttpRequest();
      run.xhr = xhr;
      xhr.open('GET', url);
      xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
      xhr.timeout = TIMEOUT_MS;
      xhr.onload = () => {
        if (xhr.status !== 200) return resolve({ error: 'HTTP ' + xhr.status });
        const doc = new DOMParser().parseFromString(xhr.responseText, 'text/html');
        if (!doc.querySelector('#comment-container')) return resolve({ error: 'no comment list in the reply' });
        const shown = doc.querySelector('.page-selected');
        if (shown && Number(shown.textContent) !== page) return resolve({ error: 'Nexus sent another page' });
        resolve({ doc });
      };
      xhr.onerror = () => resolve({ error: 'network error' });
      xhr.ontimeout = () => resolve({ error: 'timed out' });
      xhr.onabort = () => resolve({ error: 'stopped' });
      xhr.send();
    });
  }

  function sleep(ms, run) {
    return new Promise((resolve) => {
      if (run.stopped) return resolve();
      const timer = setTimeout(resolve, ms);
      run.wake = () => {
        clearTimeout(timer);
        resolve();
      };
    });
  }

  // A page, asked again after a refusal; null once it is given up or the run is stopped.
  async function read(run, page) {
    const url = '/Core/Libs/Common/Widgets/CommentContainer?RH_CommentContainer=' + run.query + ',page:' + page;
    for (let attempt = 0; !run.stopped; attempt++) {
      const reply = await request(url, page, run);
      await sleep(GAP_MS, run);
      if (reply.doc) return reply.doc;
      if (run.stopped) break;
      if (attempt === RETRY_MS.length) {
        run.failure = 'page ' + page + ': ' + reply.error;
        break;
      }
      await sleep(RETRY_MS[attempt], run);
    }
    return null;
  }

  function take(run, doc) {
    const count = doc.querySelector('#comment-count[data-comment-count]');
    if (count) run.shown = /^\d+$/.test(count.dataset.commentCount) ? Number(count.dataset.commentCount) : null;
    // The pager links the last page, and the page it is on has its number as text.
    run.total = Math.max(1, ...[...doc.querySelectorAll('.pagination a')].map((link) =>
      Number((link.getAttribute('onclick') || '').match(/'page',\s*'(\d+)'/)?.[1] || link.textContent) || 0));
    return collect(doc, run.comments);
  }

  // Nexus leaves pinned posts out of its count, so they are left out when checking against it.
  function pinned(run) {
    return [...run.comments.values()].filter((c) => !c.parent && c.marks.includes('sticky')).length;
  }

  // How many comments Nexus counts and the pages have not given.
  function missing(run) {
    return run.shown === null ? 0 : run.shown - (run.comments.size - pinned(run));
  }

  async function save(info) {
    const run = { query: info.query, comments: new Map(), read: new Set(), total: 1, shown: null, failure: '', stopped: false, checking: false, checked: false };
    job = run;
    notice = '';
    try {
      for (let page = 1; page <= run.total; page++) {
        run.page = page;
        label();
        const doc = await read(run, page);
        if (!doc) break;
        run.read.add(page);
        take(run, doc);
      }
      if (run.read.size >= run.total && missing(run) > 0) await check(run);
      const complete = download(info, run);
      const expected = run.shown === null ? '?' : run.shown + pinned(run);
      notice = complete && missing(run) > 0
        ? 'Saved ' + run.comments.size + ', all Nexus shows'
        : (complete ? 'Saved ' : 'Saved, incomplete: ') + run.comments.size + ' of ' + expected;
    } catch (error) {
      console.error('nexus-download-posts-button', error);
      notice = 'Save failed: ' + error.message;
    } finally {
      job = null;
      label();
    }
  }

  // A comment deleted during the read moves later threads back, onto pages already read, so every
  // page is read once more. Then a comment that got a reply, and jumped to page 1 behind the reader,
  // is looked for there until a page adds nothing. Both end once nothing is missing, but pages that
  // appeared meanwhile are still read. run.checked says the look for the missing ones finished.
  async function check(run) {
    run.checking = true;
    const visit = async (page) => {
      run.page = page;
      label();
      const doc = await read(run, page);
      if (!doc) return null;
      run.read.add(page);
      return take(run, doc);
    };
    for (let page = 1; page <= run.total && missing(run) > 0; page++) {
      if ((await visit(page)) === null) return;
    }
    let added = 1;
    for (let page = 1; page <= run.total && missing(run) > 0 && added; page++) {
      added = await visit(page);
      if (added === null) return;
    }
    for (let page = 1; page <= run.total; page++) {
      if (!run.read.has(page) && (await visit(page)) === null) return;
    }
    run.checked = !added;
  }

  // ---------------------------------------------------------------------------
  // The file
  // ---------------------------------------------------------------------------

  function ranges(numbers) {
    const out = [];
    for (let i = 0; i < numbers.length; i++) {
      const from = numbers[i];
      while (numbers[i + 1] === numbers[i] + 1) i++;
      out.push(from === numbers[i] ? String(from) : from + '-' + numbers[i]);
    }
    return out.join(', ');
  }

  function write(info, run, saved) {
    const unread = [];
    for (let page = 1; page <= run.total; page++) if (!run.read.has(page)) unread.push(page);
    const why = [];
    const short = missing(run);
    const cause = run.failure ? ' (gave up at ' + run.failure + ')' : ' (stopped by the button)';
    if (unread.length) {
      why.push('pages not read: ' + (run.read.size ? ranges(unread) : 'all') + cause);
    } else if (short > 0 && !run.checked && (run.failure || run.stopped)) {
      why.push('every page was read once, but the check was not finished' + cause);
    }
    if (run.shown === null) why.push('Nexus showed no comment count');
    else if (short > 0 && !run.checked) why.push(short + ' fewer comments than Nexus counts');

    const lines = [
      '# ' + info.name + ': Nexus posts',
      '',
      '- Status: ' + (why.length ? 'INCOMPLETE, ' + why.join('; ') : 'complete'),
      '- Mod: https://www.nexusmods.com/' + info.game + '/mods/' + info.mod,
      '- Version: ' + (info.version || 'not shown'),
      '- Saved: ' + saved,
      '- Comments Nexus counts: ' + (run.shown ?? 'not shown'),
      '- Comments saved: ' + run.comments.size + ' (' + pinned(run) + ' pinned, which Nexus does not count)',
      ...(run.checked && short > 0 ? ["- Nexus's counter says " + short + ' more, on none of its pages'] : []),
      '- Pages read: ' + (run.total - unread.length) + ' of ' + (run.read.size ? run.total : 'unknown'),
      '',
    ];

    const replies = new Map();
    for (const comment of run.comments.values()) {
      const key = run.comments.has(comment.parent) ? comment.parent : null;
      if (!replies.has(key)) replies.set(key, []);
      replies.get(key).push(comment);
    }
    // A pinned post carries no author mark, so the uploader's name and names marked elsewhere stand in.
    const authors = new Set([info.uploader, ...[...run.comments.values()]
      .filter((c) => c.marks.includes('mod author')).map((c) => c.author)].filter(Boolean));
    for (const comment of run.comments.values()) {
      if (comment.marks.includes('sticky') && !comment.marks.includes('mod author') && authors.has(comment.author)) {
        comment.marks.unshift('mod author');
      }
    }

    const add = (comment, depth) => {
      const quote = '> '.repeat(depth);
      const head = '### ' + [comment.author, comment.date, ...comment.marks, '#' + comment.id].join(' · ');
      const block = [head, '', ...(comment.text || '(no text)').split('\n')];
      lines.push(...block.map((line) => (quote + line).trimEnd()), '');
      for (const reply of replies.get(comment.id) || []) add(reply, depth + 1);
    };
    for (const comment of replies.get(null) || []) add(comment, 0);
    return { text: lines.join('\n'), complete: !why.length };
  }

  function download(info, run) {
    const now = new Date();
    const two = (n) => String(n).padStart(2, '0');
    const date = now.getFullYear() + '-' + two(now.getMonth() + 1) + '-' + two(now.getDate());
    const file = write(info, run, date + ' ' + two(now.getHours()) + ':' + two(now.getMinutes()));
    const url = URL.createObjectURL(new Blob([file.text], { type: 'text/markdown;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'nexus-' + info.game + '-' + info.mod + '-posts-' + date + '.md';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return file.complete;
  }

  // ---------------------------------------------------------------------------
  // The button
  // ---------------------------------------------------------------------------

  function label() {
    const button = document.querySelector('[' + BUTTON + ']');
    if (!button) return;
    const progress = !job ? '' : (job.checking ? 'Checking ' : '') + job.page + '/' + (job.checking || job.page > 1 ? job.total : '…');
    const title = job ? 'Stop and save (' + progress + ')' : notice || 'Save all posts as Markdown';
    const html = job ? STOP + ' ' + progress : DOWNLOAD + (notice ? ' ' + notice : '');
    if (button.title !== title) {
      button.title = title;
      button.setAttribute('aria-label', title);
      button.innerHTML = html;
    }
  }

  function click(event) {
    event.preventDefault();
    event.stopPropagation();
    if (job) {
      job.stopped = true;
      job.wake?.();
      job.xhr?.abort();
      return;
    }
    const info = target();
    if (info) save(info);
  }

  function place() {
    const heading = document.querySelector('#comment-container #comment-count');
    if (!heading || heading.querySelector('[' + BUTTON + ']') || heading.closest('.mfp-content') || !target()) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute(BUTTON, '');
    button.style.cssText = 'margin:0 0 0 12px;padding:0;border:0;background:none;color:inherit;font:inherit;line-height:24px;vertical-align:middle;cursor:pointer';
    button.addEventListener('click', click);
    heading.appendChild(button);
    label();
  }

  place();
  new MutationObserver(place).observe(document.documentElement, { childList: true, subtree: true });
})();
