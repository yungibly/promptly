// Exercise Bash and Readline in a real Ghostty PTY, including the CLI export.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fromRecipe } from '../src/design.js';
import { previewFrame } from '../src/preview.js';

const binary = resolve(process.env.TUI_TEST_BIN || '.tools/tui-test');
const session = `promptly-bash-${process.pid}`;
const output = resolve('artifacts/terminal/bash');
const cwd = resolve(output, 'studio');
const options = { encoding: 'utf8', timeout: 15000 };
const tui = (...args) => execFileSync(binary, ['--session', session, ...args], options);
const press = (...keys) => tui('key', 'press', ...keys);
const snapshot = (name) => tui('screenshot', resolve(output, `${name}.png`));
const cells = (x, n) => JSON.parse(tui('cells', String(x), '0', String(n), '1', '--json')).data.cells;

mkdirSync(resolve(cwd, '.git'), { recursive: true });
writeFileSync(resolve(cwd, '.git/HEAD'), 'ref: refs/heads/main\n');
const source = execFileSync(process.execPath, [
  'bin/promptly.js', 'export', '--shell', 'bash', '--engine', 'ribbon', '--seed', 'atelier/33',
  '--no-user', '--short', '--widgets', 'status,git,pipeline',
], options);
writeFileSync(resolve(output, 'prompt.bash'), source);
const design = fromRecipe(JSON.parse(source.match(/^# Recipe: (.+)$/m)[1]));
const frame = (width, status = 0) => previewFrame(design, { shell: 'bash', cwd, width, status, color: false });

// A quiet screen can precede command completion. Wait for the actual row
// and cursor, and show both in diagnostics if Readline failed to repaint.
function expect(description, ready) {
  const deadline = Date.now() + 5000;
  let screen;
  do {
    screen = JSON.parse(tui('state', '--json')).data;
    if (ready(screen)) return screen;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25);
  } while (Date.now() < deadline);
  assert.fail(`${description} (cursor ${screen.cursor.x}, ${screen.cursor.y})\n${screen.text}`);
}

function prompt(width, status = 0, typed = '', offset = typed.length) {
  const expected = frame(width, status);
  const line = (expected.text.slice(0, -1) + typed).trimEnd();
  return expect(`Expected ${width} columns and ${JSON.stringify(line)}`, ({ cols, cursor, text }) =>
    cols === width && cursor.x === expected.cursor + offset && text.split('\n').at(-1) === line);
}

try {
  // Launch the program directly so the test runner adds no shell hooks.
  tui('run', '--backend', 'ghostty', '--cols', '80', '--rows', '8', '--cwd', cwd,
    '--config', resolve('tui-test.toml'), '--', '/usr/bin/env', '-i', `PATH=${process.env.PATH}`,
    `HOME=${output}`, 'HISTFILE=/dev/null', 'INPUTRC=/dev/null', 'TERM=xterm-256color',
    process.platform === 'darwin' ? 'LC_ALL=en_US.UTF-8' : 'LC_ALL=C.UTF-8',
    'PS1=before> ', 'bash', '--noprofile', '--norc', '-i');
  const restored = ({ text, cursor }) => text === 'before>' && cursor.x === 8 && cursor.y === 0;
  expect('Clean interactive Bash', restored);
  tui('submit', "PROMPT_COMMAND='seen=$?'; source ../prompt.bash; source ../prompt.bash");
  const active = prompt(80);
  assert.equal(active.cursor.y, 1, 'sourcing twice printed extra output');
  assert.match(active.text, /studio .*git main/);

  press('Ctrl+L');
  expect('Readline cleared the screen', ({ cursor, text }) => cursor.y === 0 && text.endsWith('❯'));
  const anchor = frame(80).cursor;
  assert.ok(new Set(cells(0, anchor).map((cell) => cell.fg)).size >= 3, 'missing prompt colors');
  press('e', 'c', 'h', 'o', 'Space', 'm', '0', 'o', 'n', 'Left', 'Left', 'Left');
  prompt(80, 0, 'echo m0on', 6);
  press('Ctrl+D', 'o', 'Ctrl+E');
  const edited = prompt(80, 0, 'echo moon');
  assert.ok(cells(anchor, 9).every((cell) => ['default', edited.colors.background].includes(cell.bg)),
    'prompt colors entered the command buffer');
  snapshot('editing');
  press('Enter');
  expect('Edited command executed', ({ text }) => text.includes('\nmoon\n'));
  press('e', 'c', 'h', 'o', 'Space', '.', '.', '/', 'p', 'r', 'o', 'm', 'Tab');
  prompt(80, 0, 'echo ../prompt.bash ');
  press('Enter');
  expect('Readline completed the filename', ({ text }) => text.includes('\n../prompt.bash\n'));

  tui('submit', '(exit 42)');
  const failure = prompt(80, 42);
  assert.match(failure.text, /exit 42  git main  !$/);
  snapshot('failure');
  tui('submit', 'echo "$?/$seen"');
  assert.ok(prompt(80).text.includes('\n42/42\n'), 'shell or existing hook lost the exit status');
  tui('submit', 'false | true');
  expect('Failed first pipeline stage', ({ text, cursor }) =>
    text.endsWith('git main  pipe 1|0  ❯') && cursor.x === anchor + 'pipe 1|0  '.length);
  tui('submit', 'true');
  prompt(80);

  // Readline can keep the old PS1 during SIGWINCH. The next prompt must
  // reflect the new width and the pending command must still execute.
  press('e', 'c', 'h', 'o', 'Space', 'k', 'e', 'e', 'p');
  prompt(80, 0, 'echo keep');
  tui('resize', '40', '8');
  expect('Input survived resize', ({ cols, text }) => cols === 40 && text.endsWith('echo keep'));
  press('Enter');
  const compact = prompt(40);
  assert.ok(compact.text.includes('\nkeep\n'));
  assert.doesNotMatch(compact.text.split('\n').at(-1), /git main/);
  tui('submit', 'false');
  assert.match(prompt(40, 1).text, /!$/);
  press('Ctrl+L');
  expect('Compact prompt at top', ({ cursor, text }) => cursor.y === 0 && text.endsWith('!'));
  const command = 'echo ' + 'x'.repeat(30);
  tui('type', command);
  press('Ctrl+E');
  const narrow = frame(40, 1);
  expect('Wrapped Readline input', ({ cursor, text }) => cursor.y === 1 &&
    cursor.x === (narrow.cursor + command.length) % 40 &&
    text.replace('\n', '') === narrow.text.slice(0, -1) + command);
  snapshot('wrapped');
  press('Enter');
  expect('Wrapped command executed', ({ text }) => text.includes('\n' + 'x'.repeat(30) + '\n'));

  tui('resize', '80', '8');
  tui('submit', 'echo wide');
  assert.match(prompt(80).text, /\nwide\n.*git main/);
  tui('submit', 'promptly_off; echo "$PROMPT_COMMAND"');
  expect('Original hook and prompt', ({ text }) => text.endsWith('\nseen=$?\nbefore>'));
  press('Ctrl+L');
  expect('Original cursor and prompt', restored);
  console.log(`PASS Bash activation, editing, completion, status, resizing, wrapping and restoration. Captures in ${output}`);
} catch (error) {
  try { snapshot('failure-screen'); } catch { /* Keep the original failure. */ }
  throw error;
} finally {
  try { tui('close'); } catch { /* Shell may have exited. */ }
}
