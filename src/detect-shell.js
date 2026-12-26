import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

export function shellSuffix(file) {
  return file?.match(/\.(bash|zsh)$/i)?.[1].toLowerCase();
}

function shellName(command) {
  if (!command || /\s/.test(command)) return;
  const name = basename(command).replace(/^-/, ''); // Login shells can be named -zsh or -bash.
  if (name === 'bash' || name === 'zsh') return name;
}

// Query only the direct parent. A shell above an editor or script runner
// may be unrelated to the terminal where the prompt will be used.
function parentCommand() {
  const pid = process.ppid;
  if (!pid) return;
  try {
    if (process.platform === 'linux') return readFileSync(`/proc/${pid}/comm`, 'utf8').trim();
    if (process.platform === 'darwin') {
      const result = spawnSync('/bin/ps', ['-p', String(pid), '-o', 'comm='], {
        encoding: 'utf8', env: { LC_ALL: 'C' }, stdio: ['ignore', 'pipe', 'ignore'],
        timeout: 250, killSignal: 'SIGKILL', maxBuffer: 4096,
      });
      if (result.status === 0) return result.stdout.trim();
    }
  } catch {
    // Sandboxes can deny access to the process table. Fall back to $SHELL.
  }
}

export function resolveShell({ shell, out, from, parent = parentCommand, env = process.env } = {}) {
  if (shell !== undefined) {
    if (shell !== 'zsh' && shell !== 'bash') throw new Error('Choose --shell zsh or --shell bash.');
    return shell;
  }
  return shellSuffix(out) ?? shellSuffix(from) ?? shellName(parent()) ?? shellName(env.SHELL) ?? 'zsh';
}
