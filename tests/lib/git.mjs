// The previous version of a file: HEAD when the file has uncommitted changes,
// otherwise the commit before HEAD.
import { spawnSync } from 'node:child_process';

function git(root, args) {
  const r = spawnSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return { ok: r.status === 0, out: r.stdout || '', err: r.stderr || '' };
}

export function hasGit(root) {
  return git(root, ['rev-parse', '--verify', 'HEAD']).ok;
}

export function previousVersion(root, path) {
  const dirty = !git(root, ['diff', '--quiet', 'HEAD', '--', path]).ok;
  const base = process.env.CHECK_BASE;
  // A newly created ref has no previous tree.
  if (base === '0'.repeat(40)) return { added: true, ref: 'new ref' };
  if (base && !/^[0-9a-f]{40}$/.test(base)) return { missing: 'invalid comparison SHA' };
  const ref = base || (dirty ? 'HEAD' : 'HEAD~1');
  if (!git(root, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]).ok) {
    return { missing: `no ${ref} commit to compare with` };
  }
  const shown = git(root, ['show', `${ref}:${path}`]);
  if (!shown.ok) return { added: true, ref };
  return { src: shown.out, ref };
}
