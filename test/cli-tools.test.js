import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { activation } from '../src/cli-files.js';
import { createDesign, LATEST, recipe } from '../src/design.js';
import { widgetList } from '../src/widgets.js';

function cli(t) {
  const dir = mkdtempSync(join(tmpdir(), 'promptly config '));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const run = (args, { status = 0, env } = {}) => {
    const result = spawnSync(process.execPath, [resolve('bin/promptly.js'), ...args], {
      cwd: dir, env: { ...process.env, HOME: dir, XDG_CONFIG_HOME: dir, SHELL: '/bin/zsh', ...env },
      encoding: 'utf8', timeout: 15000,
    });
    assert.ifError(result.error);
    assert.equal(result.status, status, result.stderr);
    return result;
  };
  const inspect = (...args) => JSON.parse(run(['inspect', ...args]).stdout);
  return { run, dir, inspect };
}

test('piping emits plain source, and saved prompts and diagnostic JSON are editable as data', (t) => {
  const { run, dir, inspect } = cli(t);
  const args = ['--seed', 'edit', '--short', '--clock', '--git', '--duration'];
  const piped = run(args);
  assert.match(piped.stdout, /^# Promptly/);
  assert.doesNotMatch(piped.stdout, /\x1b/);
  assert.equal(piped.stderr, '');
  assert.equal(run(['export', ...args]).stdout, piped.stdout);
  const saved = join(dir, "Clara's shell.zsh");
  writeFileSync(saved, piped.stdout + '\nexit 77\nthis is deliberately invalid zsh (\n');
  assert.equal(run(['--from', saved]).stdout, piped.stdout);
  const design = inspect('--from', saved);
  assert.equal(design.pathDepth, 1);
  assert.equal(design.user, false);
  assert.deepEqual(design.widgets, ['status', 'jobs', 'git', 'duration', 'clock']);
  assert.deepEqual(inspect('--from', saved, '--widgets', 'dev', '--clock').widgets, [...widgetList('dev'), 'clock']);
  run(['inspect', '--from', saved, '--program', '--out', 'report.json']);
  assert.deepEqual(inspect('--from', 'report.json'), design);
  assert.match(activation(saved), /Clara'\\''s shell\.zsh'/);
  assert.doesNotMatch(activation('bad\nname'), /bad/);
});

test('older exports round-trip unchanged until requesting an opt-in newer feature', (t) => {
  const { inspect, run } = cli(t);
  for (const file of ['relations', 'folds', 'midnight']) {
    const path = resolve(`examples/${file}.zsh`);
    assert.equal(run(['--from', path]).stdout, readFileSync(path, 'utf8'));
    const updated = inspect('--from', path, '--short', '--widgets', 'workbench');
    assert.equal(updated.version, LATEST);
    assert.ok(updated.widgets.includes('git'));
    assert.equal(updated.user, false);
  }
  assert.equal(inspect('--from', resolve('examples/clock.zsh'), '--engine', 'lunar').engine, 'lunar');
});

test('widget presets are explicit and leave older formats unchanged', () => {
  assert.deepEqual(widgetList('essentials'), ['status', 'jobs']);
  assert.deepEqual(widgetList('quiet'), []);
  assert.deepEqual(widgetList('remote'), ['status', 'ssh', 'root', 'level', 'jobs']);
  assert.deepEqual(widgetList('dev'), ['status', 'git', 'duration', 'venv', 'jobs']);
  for (const invalid of ['dev', 'git', 'root']) assert.throws(() => widgetList(invalid, 9), /Widgets/);
  for (const invalid of ['git,git', 'root,unknown', 'clock12,clock']) assert.throws(() => widgetList(invalid));
  assert.deepEqual(recipe(createDesign({ widgets: 'dev' })).widgets, widgetList('dev'));
});

test('setup uses the config directory, requires a terminal and preserves existing files', (t) => {
  const { run, dir } = cli(t);
  const destination = join(dir, 'promptly', 'prompt.zsh');
  const original = run(['--seed', 'first']).stdout;
  run(['--seed', 'first', '--out', destination]);
  const rejected = (args) => run(args, { status: 1 }).stderr;
  assert.match(rejected(['setup']), /already exists.*promptly edit/);
  assert.match(rejected(['setup', '--force']), /interactive terminal/);
  assert.equal(readFileSync(destination, 'utf8'), original);
  writeFileSync(join(dir, 'other.zsh'), '# unrelated file');
  assert.match(rejected(['setup', '--force', '--out', 'other.zsh']), /Expected a JSON recipe/);
  assert.equal(readFileSync(join(dir, 'other.zsh'), 'utf8'), '# unrelated file');
});

test('doctor reports working expansion and gives an actionable missing-zsh error', (t) => {
  const { run } = cli(t);
  assert.match(run(['doctor']).stdout, /Native preview, failure feedback and undo passed/);
  const missing = run(['doctor'], { status: 1, env: { PATH: '/no-external-runtime', LANG: 'C', LC_ALL: 'C' } });
  assert.match(missing.stdout, /Install zsh/);
  assert.match(missing.stdout, /--glyphs ascii/);
  assert.match(run(['styles']).stdout, /skyline.*Rooflines/);
});
