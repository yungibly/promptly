import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { compile } from '../src/compile.js';
import { createDesign } from '../src/design.js';
import { bench, fit } from '../src/diagnostics.js';
import { previewBatch, previewFrame } from '../src/preview.js';

function project(t) {
  const root = mkdtempSync(join(tmpdir(), 'promptly-fit-'));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  const cwd = join(root, 'a-very-long-project-name');
  mkdirSync(join(cwd, '.git'), { recursive: true });
  writeFileSync(join(cwd, '.git/HEAD'), 'ref: refs/heads/abcdefghijklmnop\n');
  writeFileSync(join(cwd, '.git/MERGE_HEAD'), 'active\n');
  writeFileSync(join(cwd, '.node-version'), 'v22.13.4\n');
  return cwd;
}

function cli(args, env = {}) {
  const r = spawnSync(process.execPath, ['bin/promptly.js', '--shell', 'zsh', ...args], {
    encoding: 'utf8', timeout: 15000, env: { ...process.env, ...env },
  });
  assert.ifError(r.error);
  return r;
}

test('batched comparisons match individual native previews across versions, resizes and hooks', (t) => {
  const cwd = project(t);
  const requests = [];
  for (const [version, widgets] of [[11, 'ops'], [11, 'workbench'], [10, 'dev'], [9, 'status'], [11, 'quiet']]) {
    const design = createDesign({ version, widgets, seed: 'batch', glyphs: 'ascii' });
    for (const width of [40, 80, 160]) requests.push({ design, width, status: width === 40 ? 0 : 42, color: width === 80 });
  }
  assert.deepEqual(previewBatch(requests, { cwd }), requests.map(({ design, ...options }) => previewFrame(design, { cwd, ...options })));
  assert.deepEqual(previewBatch([]), []);
  assert.throws(() => previewBatch([{ ...requests[0], width: '42; false' }]), /Width/);
  assert.throws(() => previewBatch([{ ...requests[0], status: 256 }]), /Status/);
});

test('one picker redraw can visit another checkout and come back without stale context', (t) => {
  const cwd = project(t), other = join(cwd, "Clara's $(false)");
  mkdirSync(join(other, '.git'), { recursive: true });
  writeFileSync(join(other, '.git/HEAD'), 'ref: refs/heads/next\n');
  const design = createDesign({ seed: 'frame', widgets: 'status,git', pathDepth: 1 });
  const requests = [
    { width: 100 }, { width: 40, command: 'pwd' },
    { width: 100, status: 1, cwd: other, command: 'ls -la' }, { width: 100 },
  ].map((settings) => ({ design, color: false, ...settings }));
  const frames = previewBatch(requests, { cwd });
  assert.deepEqual(frames, requests.map((settings) => previewFrame(design, { cwd, ...settings })));
  assert.match(frames[2].text, /Clara's \$\(false\).*exit 1  git next/);
  assert.deepEqual(frames[0], frames[3]);
});

test('fit counts the input budget and the point at which ZLE hides the right prompt', (t) => {
  const cwd = project(t);
  const design = createDesign({ seed: 'transfer', engine: 'transit', widgets: 'status,git,runtime,operation' });
  for (const row of fit(design, [20, 40, 60, 80, 120], { cwd, color: false, status: 42 })) {
    assert.equal(row.input + row.left + 1, row.columns);
    assert.ok(row.beforeHide <= row.input);
    assert.match(row.text, /! /);
    if (row.columns <= 40) assert.equal(row.right, 0);
    if (row.columns === 120) assert.match(row.text, /exit 42  git abcdefghijklmnop  node v22\.13\.4  merge/);
    if (row.right) {
      const frame = (n) => previewFrame(design, { cwd, width: row.columns, status: 42, command: 'x'.repeat(n) });
      assert.equal(frame(row.beforeHide).right, row.right);
      assert.equal(frame(row.beforeHide + 1).right, 0);
    }
  }
});

test('a rich right prompt may exceed the 96-cell art ruler without wrapping a preview', (t) => {
  const cwd = project(t);
  const args = ['fit', '--seed', 'audit', '--cwd', cwd, '--json', '--glyphs', 'ascii', '--status', '255',
    '--widgets', 'status,host,history,level,git,venv,ssh,operation,project,runtime,env,container,date,seconds'];
  const r = cli(args.concat('--width', '320'), { VIRTUAL_ENV: '/tmp/abcdefghijklmnop', DIRENV_DIR: '/tmp', SSH_TTY: 'yes', container: 'containername' });
  assert.equal(r.status, 0, r.stderr);
  const [row] = JSON.parse(r.stdout);
  assert.ok(row.right > 96);
  assert.equal(row.text.length, 320);
  assert.doesNotMatch(row.text, /\x1b/);
  assert.equal(row.beforeHide, row.input - row.right - 1);
  const compact = cli(['fit', '--seed', 'x', '--cwd', cwd, '--git', '--json']);
  const frames = JSON.parse(compact.stdout);
  assert.deepEqual(frames.map((f) => f.columns), [40, 60, 80, 120]);
  assert.match(frames.at(-1).text, /git abcdefghijklmnop/);
});

test('ambient widgets do not displace an already visible failure on wider panes', (t) => {
  const cwd = project(t);
  const widths = Array.from({ length: 71 }, (_, i) => i + 60);
  const design = createDesign({ seed: 'audit', glyphs: 'ascii', widgets: 'workbench' });
  const frames = fit(design, widths, { cwd, color: false, status: 1 });
  for (const [i, row] of frames.entries()) {
    assert.match(row.text, /exit 1/);
    assert.ok(row.right >= (frames[i - 1]?.right ?? 0), row.columns + ' ' + row.text);
  }
  writeFileSync(join(cwd, '.git/HEAD'), 'ref: refs/heads/main\n');
  assert.match(fit(design, [80], { cwd, color: false })[0].text, /git main  merge/);
});

test('sample commands use native cell widths with literal prompt and shell syntax', () => {
  const design = createDesign({ seed: 'width', widgets: 'status', glyphs: 'ascii' });
  const requests = ["界界e\u0301 '%n' $(print fail)", 'a', '界界'].map((command) =>
    ({ design, command, status: 1, width: 120, color: false }));
  const rows = previewBatch(requests, { cwd: '/' });
  for (const [i, extra] of [1, 0, 2].entries()) {
    assert.equal([...rows[i].text].length + extra, 120);
    assert.ok(rows[i].text.includes(requests[i].command));
    assert.match(rows[i].text, /exit 1\n$/);
  }
});

test('bench reports the real export size and median of five warm batches', (t) => {
  const cwd = project(t);
  for (const widgets of ['workbench', 'ops', 'quiet']) {
    const design = createDesign({ seed: 'warm', widgets });
    const result = bench(design, { iterations: 21, cwd });
    assert.equal(result.iterations, 21);
    assert.equal(result.bytes, Buffer.byteLength(compile(design)));
    assert.equal(result.batchesUs.length, 5);
    assert.equal(result.medianUs, [...result.batchesUs].sort((a, b) => a - b)[2]);
    assert.ok(result.medianUs >= 0);
  }
  const r = cli(['bench', '--from', 'examples/ribbon.zsh', '--widgets', 'workbench', '--json', '--iterations', '20']);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(JSON.parse(r.stdout).widgets.includes('pipeline'));
  for (const args of [['fit', '--iterations', '50'], ['bench', '--iterations', '19'], ['bench', '--status', '1'],
    ['preview', '--json'], ['export', '--cwd', cwd]]) assert.equal(cli(args).status, 1);
});

test('exports handle strict zsh options and reject incompatible indexing before activation', () => {
  for (const widgets of ['ops', 'workbench', 'essentials']) {
    const code = compile(createDesign({ seed: 'strict', widgets }));
    const result = spawnSync('zsh', ['-f'], { encoding: 'utf8', input: `
setopt nounset errexit errreturn
unset COLUMNS PS2 RPROMPT
PROMPT='original'
${code}
print -rnP -- "$PROMPT$RPROMPT" >/dev/null
promptly_off
print -r -- "$PROMPT"
` });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, 'original\n');
  }
  const code = compile(createDesign({ seed: 'strict' }));
  const r = spawnSync('zsh', ['-f'], { encoding: 'utf8', input: 'setopt ksharrays\n' + code });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /native zsh indexing/);
});
