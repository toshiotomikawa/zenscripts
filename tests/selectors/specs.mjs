// One entry per page a script hooks.
//   fixture  a fictional, trimmed page in tests/fixtures
//   url      the address the page pretends to have
//   hook     what the script hooks; the "without hook" run removes it
//   found    how many times the script acted on the page
//   expect   how many times it should act
//   bundle   also run the bundle on the same page
// Elements marked data-keep must survive untouched; data-expect marks what a style sheet should hit.

const X_HIDE = [
  'x-clean-left-sidebar',
  'x-hide-analytics-banner',
  'x-hide-creator-subscribe-button',
  'x-hide-floating-chat-button',
  'x-hide-floating-grok-button',
  'x-hide-get-verified-button',
  'x-hide-grok-ad',
  'x-hide-grok-button',
  'x-hide-not-verified-banner',
  'x-hide-subscribe-button',
  'x-hide-whats-happening',
];

// Keep the marked element in place, changing just the attributes that identify the hook.
function disableXHook(target) {
  target.querySelector('svg[data-icon="icon-logo-grok"]')?.removeAttribute('data-icon');
  for (const node of [target, ...target.querySelectorAll('[href], [data-testid]')]) {
    if (node.hasAttribute('href')) node.setAttribute('href', '/unrelated');
    if (node.hasAttribute('data-testid')) node.setAttribute('data-testid', 'unrelated');
  }
}

const sheetHits = (name, effect = 'hides') => (doc, rec, ctx) => ctx.expected(doc, effect).filter((n) => n.dataset.expect === name).length;

export const specs = [
  {
    script: 'discord-copy-username',
    fixture: 'discord-mod-view.html',
    url: 'https://discord.com/channels/100/200',
    hook: 'h2',
    expect: 1,
    bundle: true,
    found: (doc) => [...doc.querySelectorAll('button[data-zenscripts-copy-username]')]
      .filter((b) => b.parentElement.textContent.trim() === 'sample_user').length,
  },
  {
    script: 'nexus-download-gallery-button',
    fixture: 'nexus-posts.html',
    url: 'https://www.nexusmods.com/examplegame/mods/42',
    hook: '#sidebargallery',
    expect: 1,
    bundle: true,
    found: (doc) => doc.querySelectorAll('#sidebargallery button[data-zen-nexus-gallery]').length,
  },
  {
    script: 'nexus-download-posts-button',
    fixture: 'nexus-posts.html',
    url: 'https://www.nexusmods.com/examplegame/mods/42?tab=posts',
    hook: '#comment-count',
    expect: 1,
    bundle: true,
    found: (doc) => doc.querySelectorAll('button[data-zen-nexus-posts]').length,
  },
  {
    script: 'youtube-no-translate-button',
    fixture: 'youtube-comments.html',
    url: 'https://www.youtube.com/watch?v=00000000000',
    hook: 'ytd-tri-state-button-view-model.translate-button',
    expect: 2,
    bundle: true,
    found: (doc, rec, ctx) => ctx.initial - doc.querySelectorAll('ytd-tri-state-button-view-model.translate-button').length,
  },
  {
    script: 'wikipedia-seamless-background',
    fixture: 'wikipedia-article.html',
    url: 'https://en.wikipedia.org/wiki/Fictional_article',
    hook: '[data-expect]',
    expect: 4,
    bundle: true,
    disableHook: (el) => {
      el.removeAttribute('class');
      el.removeAttribute('typeof');
    },
    found: sheetHits('wikipedia-seamless-background', 'canvas'),
  },
  ...X_HIDE.map((name) => ({
    script: name,
    fixture: 'x-page-chrome.html',
    url: 'https://x.com/home',
    hook: `[data-expect="${name}"]`,
    expect: name === 'x-hide-grok-button' ? 2 : 1,
    bundle: true,
    disableHook: disableXHook,
    found: sheetHits(name),
  })),
];

// Buttons in light DOM and in open shadow roots.
function deepAll(root, selector) {
  const out = [...root.querySelectorAll(selector)];
  for (const el of root.querySelectorAll('*')) if (el.shadowRoot) out.push(...deepAll(el.shadowRoot, selector));
  return out;
}

specs.push(
  {
    script: 'whatsapp-toggle-sidebar',
    fixture: 'whatsapp-chat.html',
    url: 'https://web.whatsapp.com/',
    hook: '#side',
    expect: 1,
    bundle: true,
    found: (doc) => [...doc.querySelectorAll('button[aria-label$="chat list"]')]
      .filter((b) => b.isConnected && b.style.getPropertyValue('display') !== 'none').length,
  },
  {
    script: 'instagram-download-images-button',
    fixture: 'instagram-post.html',
    url: 'https://www.instagram.com/',
    hook: 'img.post-photo',
    expect: 1,
    bundle: true,
    found: (doc) => doc.querySelectorAll('section [data-ig-img-dl-btn="1"]').length,
  },
  {
    script: 'reddit-screenshot-button',
    fixture: 'reddit-post.html',
    url: 'https://www.reddit.com/r/example/comments/aaaaaa/fictional_title/',
    hook: 'shreddit-post, shreddit-comment-action-row',
    expect: 3,
    bundle: true,
    found: (doc) => deepAll(doc, 'button[data-reddit-screenshot-btn]').length,
  },
  {
    script: 'old-reddit-screenshot-button',
    fixture: 'old-reddit-thread.html',
    url: 'https://old.reddit.com/r/example/comments/aaaaaa/fictional_title/',
    hook: 'ul.flat-list.buttons',
    expect: 3,
    bundle: true,
    found: (doc) => doc.querySelectorAll('ul.flat-list.buttons > [data-old-reddit-screenshot-slot]').length,
  },
  ...[
    ['x-copy-link-button', 'button[data-testid="x-copy-link-btn"]', 'button[data-testid="caret"]', 2],
    ['x-copy-content-button', 'button[data-testid="x-copy-content-btn"]', 'button[data-testid="caret"]', 2],
    ['x-screenshot-button', 'button[data-testid="x-screenshot-btn"]', 'button[data-testid="caret"]', 2],
    ['x-download-images-button', 'button[data-testid="x-img-dl-btn"]', '[data-testid="tweetPhoto"]', 1],
    ['x-download-videos-button', 'button[data-testid="x-vid-dl-btn"]', '[data-testid="videoComponent"]', 1],
  ].map(([script, button, hook, expect]) => ({
    script,
    fixture: 'x-posts.html',
    url: 'https://x.com/home',
    hook,
    expect,
    bundle: true,
    found: (doc) => doc.querySelectorAll(`article ${button}`).length,
  })),
);
