// Finding each script's copy in the bundle.
//
// The bundle marks a script's section with a three-line banner:
//   // ----------------------------------------------------------------
//   // script-name
//   // ----------------------------------------------------------------
// followed by `if (<host test>) { ... }`. A section runs to the next banner.
const RULE = /^ {2}\/\/ -{20,}$/;

export function sections(bundleSrc) {
  const lines = bundleSrc.split(/\r?\n/);
  const found = [];
  for (let i = 0; i + 2 < lines.length; i++) {
    if (RULE.test(lines[i]) && RULE.test(lines[i + 2])) {
      found.push({ name: lines[i + 1].replace(/^\s*\/\/\s*/, '').trim(), start: i + 3, line: i + 2 });
    }
  }
  return found.map((s, k) => {
    const last = k + 1 === found.length;
    const end = last ? lines.length : found[k + 1].start - 3;
    return { name: s.name, line: s.line, last, text: lines.slice(s.start, end).join('\n') };
  });
}
