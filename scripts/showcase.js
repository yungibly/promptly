// Optional documentation captures. The samples use the same standalone zsh
// previews as the CLI. The example commands are editable text, never executed.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createDesign } from '../src/design.js';
import { readDesign } from '../src/cli-files.js';
import { preview } from '../src/preview.js';
import { quoteZsh } from '../src/compile.js';

const work = resolve('artifacts/showcase');
const home = resolve(work, 'home');
const cwd = resolve(home, 'Code/promptly');
mkdirSync(cwd, { recursive: true });
mkdirSync(resolve(cwd, '.git'), { recursive: true });
writeFileSync(resolve(cwd, '.git/HEAD'), 'ref: refs/heads/main\n');
writeFileSync(resolve(cwd, '.node-version'), '22\n');
const shell = resolve(work, 'zdot');
mkdirSync(shell, { recursive: true });
writeFileSync(resolve(shell, '.zshenv'), 'unsetopt GLOBAL_RCS\n');
writeFileSync(resolve(shell, '.zshrc'), 'PROMPT=""\nunset NO_COLOR\n');
const session = `promptly-docs-${process.pid}`;
const tui = (...args) => execFileSync(resolve(process.env.TUI_TEST_BIN || '.tools/tui-test'), ['--session', session, ...args], { timeout: 15000 });
const width = 74;
function sheet(name, designs, commands) {
  const file = resolve(work, name + '.ansi');
  // Only the preview shell needs the demonstration home. The test daemon
  // keeps its normal home directory throughout the capture session.
  const old = process.env.HOME;
  process.env.HOME = home;
  try {
    const lines = designs.map((design, i) => preview(design, {
      width: width - 4, cwd, status: commands && i === 3 ? 1 : 0, command: commands?.[i] ?? '',
    }));
    writeFileSync(file, '\n  ' + lines.join('\n  '));
  } finally {
    if (old === undefined) delete process.env.HOME;
    else process.env.HOME = old;
  }
  try {
    tui('open', '--shell', 'zsh', '--backend', 'ghostty', '--cols', String(width), '--rows', String(designs.length * 2 + 1),
      '--env', 'ZDOTDIR=' + shell, '--config', resolve('tui-test.toml'), '--no-wait-ready');
    tui('submit', `clear; cat ${quoteZsh(file)}`);
    tui('wait', 'idle');
    tui('screenshot', '--transparent', '--zoom', '1.5', resolve('docs', name + '.png'));
  } finally { tui('close'); }
}

const engines = ['field', 'growth', 'tiles', 'plot', 'surface', 'prompt', 'assembly', 'network', 'automaton'];
const example = (name) => createDesign(readDesign(resolve(`examples/${name}.json`)));
sheet('compact', [
  example('garden'), example('ticket'), example('tide'), example('workbench'),
  example('transit'), example('midnight'), example('prism'), example('paper'),
  createDesign({ seed: 'parade/3', engine: 'weave' }),
], ['git status', 'ls -la', 'npm test', 'git diff', 'pwd', 'cd src', 'ls', 'git log -1', 'make']);
sheet('defaults', Array.from({ length: 10 }, (_, i) => createDesign({ seed: 'slot-machine/' + (i + 1) })));
sheet('systems', engines.slice(0, 4).concat('automaton').flatMap((engine) =>
  ['sprig', 'nocturne'].map((seed) => createDesign({ seed, engine }))));

const peek = (...args) => execFileSync(resolve(process.env.TUIPEEK_BIN || '.tools/tuipeek'), ['-n', session, ...args], { timeout: 15000 });
const documents = resolve(home, 'Code/personal/Documents');
mkdirSync(documents, { recursive: true });
const bashExport = resolve(documents, 'prompt.bash');
writeFileSync(bashExport, execFileSync(process.execPath, ['bin/promptly.js', 'export', '--shell', 'bash',
  '--clock', '--seed', 'slot-machine/2']));
try {
  peek('run', '--size', '90x22', '--cwd', documents, '--env', 'HOME=' + home,
    process.execPath, resolve('bin/promptly.js'), 'edit', bashExport);
  peek('wait', 'Split pane');
  peek('look', '--png', resolve('docs/bash.png'));
  peek('press', 'q');
} finally { peek('stop'); }

try {
  peek('run', '--light', '--size', '84x29', '--cwd', cwd, '--env', 'HOME=' + home,
    process.execPath, resolve('bin/promptly.js'), '--shell', 'zsh', '--background', 'light', '--clock', '--seed', 'bells/2', '--engine', 'skyline');
  peek('wait', 'after exit 1');
  peek('look', '--png', resolve('docs/explorer.png'));
  peek('press', 'i');
  peek('wait', 'Widget editor');
  peek('look', '--png', resolve('docs/widgets.png'));
  peek('press', 'q');
} finally { peek('stop'); }

try {
  peek('run', '--size', '82x26', '--cwd', cwd, '--env', 'HOME=' + home,
    process.execPath, resolve('bin/promptly.js'), '--shell', 'zsh', '--clock', '--seed', 'ever');
  peek('wait', 'after exit 1');
  peek('press', 'a');
  peek('wait', 'Browse styles');
  peek('look', '--png', resolve('docs/styles.png'));
  peek('press', 'Esc');
  peek('wait', 'after exit 1');
  peek('press', 'g');
  peek('wait', 'Choose a prompt');
  peek('look', '--png', resolve('docs/chooser.png'));
  peek('press', 'q');
} finally { peek('stop'); }
