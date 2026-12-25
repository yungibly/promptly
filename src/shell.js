import { spawnSync } from 'node:child_process';
import { compile } from './compile.js';
import { compileBash } from './bash.js';

export function compileFor(design, shell = 'zsh') {
  if (shell === 'bash') return compileBash(design);
  if (shell === 'zsh') return compile(design);
  throw new Error('Choose --shell zsh or --shell bash.');
}

// Preview, diagnostics and timing use the same isolated shell environment.
// Noninteractive Bash still reads BASH_ENV unless it is explicitly removed.
export function runShell(shell, input, { cwd, timeout = 10000 } = {}) {
  const env = { ...process.env, TERM: 'xterm-256color', COLORTERM: 'truecolor', LC_NUMERIC: 'C' };
  const bash = shell === 'bash';
  if (bash) {
    for (const name of Object.keys(env)) {
      if (name.startsWith('BASH_FUNC_') || ['BASH_ENV', 'ENV', 'SHELLOPTS', 'BASHOPTS', 'PROMPT_COMMAND', 'PS0', 'PS1'].includes(name)) delete env[name];
    }
  }
  return spawnSync(shell, bash ? ['--noprofile', '--norc'] : ['-f'], {
    input, cwd, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, timeout, env,
  });
}
