# Checks

```sh
node tests/run.mjs                 # Stage 1, plus Stage 2 when jsdom is installed
npm ci --prefix tests              # once, for Stage 2
node tests/run.mjs --dom           # Stage 2 required
node tests/mutate.mjs              # proves each check can fail
node --test tests/nexus-posts.test.mjs  # what nexus-download-posts-button saves (needs jsdom)
```

Use Node 22 or later. Stage 1 needs only Node. For every `<name>/<name>.user.js` and for the bundle it checks:

1. syntax, with `node --check`;
2. the script's copy in the bundle equals the standalone body (see below);
3. when the body changed since the previous version, `@version` rose;
4. `@name` and `@namespace` did not change;
5. no `@match` or `@include` was widened, and no `@exclude` removed.

"Previous version" is the last commit (`HEAD`) when the file has uncommitted changes, and the commit
before it (`HEAD~1`) otherwise. CI checks the full push against its previous SHA or the pull request against its base SHA.
A new ref has no previous version. CI passes `--require-history`.

How each script sits in the bundle is listed in `bundle-map.json`:

- `section`: a banner (`// ----` / `// name` / `// ----`) opens the script's own `if (host ...)` block.
  The block, with its `onReady(...)` wrapper removed, must equal the standalone body inside its
  `(function () { ... })();`, token for token. Comments, indentation, quote style, `(x) =>` against
  `x =>` and trailing commas are ignored.
- `css`: the X hide scripts are one merged hide rule in the bundle, each script's selectors under a
  `/* name */` label. The two selector sets must be equal.
- `merged`: folded into the bundle's shared X code with no delimiter; the copy is not compared.
- `none`: not in the bundle.

A new script must be added to `bundle-map.json`, or the run fails.

`known-differences.json` accepts a recorded difference between a standalone body and its bundle
section. Each entry holds the hashes of both copies, so it stops applying when either copy changes.

Stage 2 runs each page-hooking script, and the bundle, in jsdom on a fictional page in `fixtures/`
(structure only). The script must act on its hook the expected number of times, leave elements marked
`data-keep` alone, and do nothing once the hook is removed. CSS checks keep the target and change its identifying attributes. They check the hide or background declaration. Since jsdom does no layout, a fixture
gives a box its size with `data-rect="left,top,width,height"`; a `<template data-shadow>` becomes its
parent's open shadow root.

`mutations.json` lists the mutations `mutate.mjs` commits in a throwaway copy; each must turn red.
