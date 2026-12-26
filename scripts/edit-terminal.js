// Exercise the real foreground shell and the editor together in Ghostty.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { quoteZsh } from '../src/compile.js';

const binary = resolve(process.env.TUI_TEST_BIN || '.tools/tui-test');
const cli = process.env.PROMPTLY_BIN ? quoteZsh(resolve(process.env.PROMPTLY_BIN))
  : `${quoteZsh(process.execPath)} ${quoteZsh(resolve('bin/promptly.js'))}`;
const output = resolve('artifacts/terminal/edit');
mkdirSync(output, { recursive: true });

function recipe(source, shell) {
  const [header, line] = source.toString('utf8').split('\n', 2);
  assert.match(header, new RegExp(`^# Promptly .* ${shell} prompt`, 'i'));
  return JSON.parse(line.match(/^# Recipe: (.+)$/)[1]);
}

for (const shell of ['bash', 'zsh']) {
  const other = shell === 'bash' ? 'zsh' : 'bash';
  const session = `promptly-edit-${shell}-${process.pid}`;
  const home = mkdtempSync(resolve(output, `${shell}-`));
  const cwd = resolve(home, 'Documents');
  const config = resolve(home, 'config');
  const file = resolve(config, 'promptly', `prompt.${shell}`);
  mkdirSync(cwd);
  const tui = (...args) => execFileSync(binary, ['--session', session, ...args], { encoding: 'utf8', timeout: 15000 });
  const snapshot = (name) => tui('screenshot', resolve(output, `${shell}-${name}.png`));
  const read = () => readFileSync(file);

  function expect(description, ready) {
    const deadline = Date.now() + 10000;
    let screen;
    do {
      screen = JSON.parse(tui('state', '--json')).data;
      if (ready(screen)) return;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25);
    } while (Date.now() < deadline);
    assert.fail(`${shell} expected ${description}\n${screen.text}`);
  }

  // A second restore can look just like the first. Wait for a fresh exit
  // status and the shell prompt before reading the resulting file.
  let run = 0;
  function command(args, { seed, clock, quit } = {}) {
    run++;
    tui('submit', `promptly ${args}`);
    if (seed) {
      expect(`editor for ${seed} with a readable split pane`, ({ modes, text }) =>
        modes.alternate_screen && text.includes(`seed ${seed} |`) && /Documents.*pwd/.test(text));
      if (clock) {
        expect('backup reminder', ({ text }) => text.includes('promptly restore'));
        if (quit) snapshot('editing');
        tui('key', 'press', 't');
        expect('updated preview', ({ text }) => text.includes('24-hour clock'));
      }
      if (!quit) snapshot(clock ? 'edited-' + seed : 'setup');
      tui('key', 'press', quit ? 'q' : 'e');
    }
    expect(`success from promptly ${args}`, ({ modes, text }) =>
      !modes.alternate_screen && text.endsWith(`\nrun ${run} returned 0\nready>`));
  }

  try {
    // Simulate a user who launched this shell from a different login shell.
    tui('run', '--backend', 'ghostty', '--cols', '110', '--rows', '26', '--cwd', cwd,
      '--config', resolve('tui-test.toml'), '--', '/usr/bin/env', '-i', `PATH=${process.env.PATH}`,
      `HOME=${home}`, `XDG_CONFIG_HOME=${config}`, `SHELL=/bin/${other}`, 'HISTFILE=/dev/null',
      'INPUTRC=/dev/null', 'TERM=xterm-256color', 'PS1=ready> ',
      process.platform === 'darwin' ? 'LC_ALL=en_US.UTF-8' : 'LC_ALL=C.UTF-8',
      shell, ...(shell === 'bash' ? ['--noprofile', '--norc', '-i'] : ['-f', '-i']));
    expect('interactive prompt', ({ text }) => text === 'ready>');
    tui('submit', `promptly() { n=$((n+1)); ${cli} "$@"; printf '\\nrun %d returned %d\\n' "$n" "$?"; }; echo "$SHELL"`);
    expect('different login shell', ({ text }) => text.endsWith(`\n/bin/${other}\nready>`));
    tui('key', 'press', 'Ctrl+L');

    const seed = 'edit-' + shell;
    command(`setup --seed ${seed} --short --widgets status`, { seed });
    const original = read();
    const initial = recipe(original, shell);
    assert.equal(existsSync(resolve(config, 'promptly', `prompt.${other}`)), false);
    command('edit', { seed, clock: true, quit: true });
    assert.ok(read().equals(original), 'quitting changed the prompt');
    assert.equal(existsSync(file + '.promptly-backup'), false, 'quitting left a backup');
    command('edit', { seed, clock: true });
    const edited = read();
    assert.deepEqual(recipe(edited, shell), { ...initial, widgets: ['status', 'clock'] });
    command('restore');
    assert.ok(read().equals(original), 'restore did not recover the exact original');
    command('restore');
    assert.ok(read().equals(edited), 'restore was not reversible');
    snapshot('restored');

    const path = `second prompt.${other}`;
    command(`export --seed custom --widgets status --out ${quoteZsh(path)}`);
    const before = readFileSync(resolve(cwd, path));
    command(`edit ${quoteZsh(path)}`, { seed: 'custom', clock: true });
    const custom = readFileSync(resolve(cwd, path));
    assert.deepEqual(recipe(custom, other).widgets, ['status', 'clock']);
    command(`restore ${quoteZsh(path)}`);
    assert.ok(readFileSync(resolve(cwd, path)).equals(before), 'restore missed the explicit path');
    assert.ok(read().equals(edited), 'editing another file changed the configured prompt');
    for (const rc of ['.bashrc', '.zshrc']) assert.equal(existsSync(resolve(home, rc)), false);
    console.log(`PASS ${shell} detection, setup, cancel, edit, reversible restore and explicit path. Captures in ${output}`);
  } catch (error) {
    try { snapshot('failure'); } catch { /* Keep the original failure. */ }
    throw error;
  } finally {
    try { tui('close'); } catch { /* Shell may have exited. */ }
  }
}
