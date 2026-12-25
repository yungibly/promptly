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
  example('ribbon'), example('midnight'), createDesign({ seed: 'parade/3', engine: 'weave' }), example('developer'),
  example('city'), createDesign({ seed: 'quartz/8', engine: 'network', widgets: 'status,clock' }),
  example('braid'), createDesign({ seed: 'quartz/5', engine: 'surface', widgets: 'status,git,clock', colorSeed: 'parade/12' }),
  createDesign({ seed: 'parade/14', engine: 'lunar', user: false, pathDepth: 1, widgets: 'status,clock12' }),
], ['git status', 'ls -la', 'npm test', 'git diff', 'pwd', 'cd src', 'ls', 'git log -1', 'make']);
sheet('defaults', Array.from({ length: 10 }, (_, i) => createDesign({ seed: 'slot-machine/' + (i + 1) })));
sheet('systems', engines.slice(0, 4).concat('automaton').flatMap((engine) =>
  ['sprig', 'nocturne'].map((seed) => createDesign({ seed, engine }))));

const peek = (...args) => execFileSync(resolve(process.env.TUIPEEK_BIN || '.tools/tuipeek'), ['-n', session, ...args], { timeout: 15000 });
try {
  peek('run', '--light', '--size', '82x21', '--cwd', cwd, '--env', 'HOME=' + home,
    process.execPath, resolve('bin/promptly.js'), '--background', 'light', '--clock', '--seed', 'bells/2', '--engine', 'skyline');
  peek('wait', 'after exit 1');
  peek('look', '--png', resolve('docs/explorer.png'));
  peek('press', 'i');
  peek('wait', 'Widget editor');
  peek('look', '--png', resolve('docs/widgets.png'));
  peek('press', 'q');
} finally { peek('stop'); }

try {
  peek('run', '--size', '78x23', '--cwd', cwd, '--env', 'HOME=' + home,
    process.execPath, resolve('bin/promptly.js'), '--clock');
  peek('wait', 'after exit 1');
  peek('press', 'g');
  peek('wait', 'Choose a prompt');
  peek('look', '--png', resolve('docs/chooser.png'));
  peek('press', 'q');
} finally { peek('stop'); }
