import { realpath, stat } from 'node:fs/promises';
import path from 'node:path';

export class WorkspaceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WorkspaceError';
  }
}

/**
 * Confines every tool to one directory. Agents follow instructions found in files
 * they read, so a prompt-injected "scan /etc" or "patch ../../.ssh" must be refused here,
 * not trusted to the model.
 */
export class Workspace {
  private constructor(readonly root: string) {}

  static async open(root: string): Promise<Workspace> {
    const resolved = await realpath(path.resolve(root)).catch(() => {
      throw new WorkspaceError(`Workspace root does not exist: ${root}`);
    });
    if (!(await stat(resolved)).isDirectory()) throw new WorkspaceError(`Workspace root is not a directory: ${root}`);
    return new Workspace(resolved);
  }

  /** Resolve a user/model supplied path; reject absolute paths and anything escaping the root (incl. via symlinks). */
  async resolve(relativePath: string): Promise<string> {
    if (relativePath.includes('\0')) throw new WorkspaceError('Path contains a NUL byte');
    if (path.isAbsolute(relativePath)) throw new WorkspaceError('Absolute paths are not allowed; pass a path relative to the workspace root');

    const candidate = path.resolve(this.root, relativePath);
    this.assertInside(candidate, relativePath);

    // Follow symlinks for existing targets so a link pointing outside is caught too
    const real = await realpath(candidate).catch((err: NodeJS.ErrnoException) => {
      if (err.code === 'ENOENT') throw new WorkspaceError(`Path not found: ${relativePath}`);
      throw err;
    });
    this.assertInside(real, relativePath);
    return real;
  }

  relative(absolutePath: string): string {
    return path.relative(this.root, absolutePath).split(path.sep).join('/') || '.';
  }

  private assertInside(absolutePath: string, original: string): void {
    const rel = path.relative(this.root, absolutePath);
    if (rel.startsWith('..') || path.isAbsolute(rel)) {
      throw new WorkspaceError(`Path escapes the workspace root: ${original}`);
    }
  }
}