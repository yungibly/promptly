import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const env = { PATH: process.env.PATH, LC_ALL: process.platform === 'darwin' ? 'en_US.UTF-8' : 'C.UTF-8' };
const supported = spawnSync('bash', ['--noprofile', '--norc', '-c',
  '(( BASH_VERSINFO[0] > 5 || BASH_VERSINFO[0] == 5 && BASH_VERSINFO[1] >= 1 ))'], { env }).status === 0;
const native = { skip: supported ? false : 'Requires Bash 5.1 or later' };
const bash = ['--shell', 'bash'];

function cli(t) {
  const home = mkdtempSync(join(tmpdir(), 'promptly bash CLI '));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const startup = join(home, 'startup.bash');
  const marker = join(home, 'unexpected');
  // Even a noninteractive shell with --norc would normally read BASH_ENV.
  writeFileSync(startup, ': > "$HOME/unexpected"\nexit 77\n');
  const run = (args, status = 0, extra = {}) => {
    const result = spawnSync(process.execPath, [resolve('bin/promptly.js'), ...args], {
      cwd: home, encoding: 'utf8', timeout: 15000,
      env: { ...env, HOME: home, XDG_CONFIG_HOME: home, NO_COLOR: '1', USER: 'sam', BASH_ENV: startup,
        'BASH_FUNC_printf%%': '() { : > "$HOME/unexpected"; return 1; }', ...extra },
    });
    assert.ifError(result.error);
    assert.equal(existsSync(marker), false, 'A user startup file, imported function or recipe body ran');
    assert.equal(result.status, status, result.stderr || result.stdout);
    return result;
  };
  return { home, run };
}

test('Bash CLI rejects invalid targets and explains how to get a missing Bash', (t) => {
  const { home, run } = cli(t);
  for (const [args, message] of [
    [['--shell', 'fish'], /--shell zsh or --shell bash/],
    [[...bash, '--out', 'wrong.zsh'], /extension and --shell/],
    [[...bash, '--seed', 'tall', '--height', '2'], /one-row.*--height 1/],
  ]) {
    const result = run(args, 1);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, message);
  }
  assert.equal(existsSync(join(home, 'wrong.zsh')), false);
  assert.match(run(['doctor', ...bash], 1, { PATH: home }).stdout, /Install bash 5\.1 or later/);
});

test('Bash CLI infers the output then input suffix and converts saved prompts as data', (t) => {
  const { home, run } = cli(t);
  const original = run(['--seed', 'conversion', '--short', '--git', '--stash']).stdout;
  const extra = '\n: > "$HOME/unexpected"\nexit 77\ninvalid shell (\n';
  writeFileSync(join(home, 'saved.zsh'), original + extra);
  const saved = run(['export', '--from', 'saved.zsh', '--out', 'copy.bash']);
  assert.equal(saved.stdout, '');
  const converted = readFileSync(join(home, 'copy.bash'), 'utf8');
  assert.match(converted, /^# Promptly .*Bash/);
  assert.equal(converted.split('\n')[1], original.split('\n')[1]);
  assert.doesNotMatch(converted, /unexpected|invalid shell|\x1b/);
  writeFileSync(join(home, 'copy.bash'), converted + extra);
  const piped = run(['--from', 'copy.bash']);
  assert.equal(piped.stdout, converted);
  assert.equal(piped.stderr, '');
  assert.equal(run(['export', '--from', 'copy.bash', '--shell', 'zsh']).stdout, original);
});

test('Bash gallery and JSON fit render one row in the requested checkout with failure and stash context', native, (t) => {
  const { home, run } = cli(t);
  const cwd = join(home, 'deep parent', 'Documents');
  mkdirSync(join(cwd, '.git/logs/refs'), { recursive: true });
  writeFileSync(join(cwd, '.git/HEAD'), 'ref: refs/heads/topic\n');
  writeFileSync(join(cwd, '.git/logs/refs/stash'), 'private subject\nother subject\n');
  const args = [...bash, '--seed', 'fit', '--glyphs', 'ascii', '--short', '--git', '--stash', '--cwd', cwd, '--status', '42'];
  const frames = JSON.parse(run(['fit', ...args, '--json']).stdout);
  assert.deepEqual(frames.map((item) => item.columns), [40, 60, 80, 120]);
  for (const { columns, left, right, input, beforeHide, text } of frames) {
    assert.match(text, /^[^\n]*Documents[^\n]*! \n$/);
    assert.doesNotMatch(text, /deep parent|subject|\x1b/);
    assert.equal(text.length - 1, left);
    assert.equal(right, 0);
    assert.equal(input, columns - left - 1);
    assert.equal(beforeHide, input);
  }
  assert.doesNotMatch(frames[0].text, /exit 42|git topic|stash/);
  assert.match(frames.at(-1).text, /exit 42  git topic  stash 2  ! /);
  const gallery = run(['gallery', ...args, '--width', '120', '--count', '2']).stdout;
  assert.equal(gallery.match(/Documents.*exit 42  git topic  stash 2  ! \n/g)?.length, 2);
});

test('Bash doctor and bench isolate startup code and report timings for the selected shell', native, (t) => {
  const { run } = cli(t);
  assert.match(run(['doctor', ...bash]).stdout, /bash +.*Native preview, failure feedback and undo passed/);
  const report = JSON.parse(run(['bench', ...bash, '--seed', 'timing', '--widgets', 'dev', '--stash',
    '--width', '120', '--iterations', '20', '--json']).stdout);
  assert.equal(report.shell, 'bash');
  assert.deepEqual(report.widgets, ['status', 'git', 'duration', 'venv', 'jobs', 'stash']);
  assert.equal(report.columns, 120);
  assert.equal(report.iterations, 20);
  assert.equal(report.batchesUs.length, 5);
  assert.ok(report.batchesUs.every((time) => Number.isFinite(time) && time >= 0));
  assert.equal(report.medianUs, [...report.batchesUs].sort((a, b) => a - b)[2]);
});
