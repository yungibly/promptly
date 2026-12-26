import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { engineNames } from '../src/engines.js';
import { compile } from '../src/compile.js';
import { createDesign, recipe, fromRecipe } from '../src/design.js';
import { previewFrame, preview } from '../src/preview.js';
import { createExplorerState, explorerAction } from '../src/exploration.js';
import { explorerFrame } from '../src/explorer.js';
import { contrastRatio, DARK_REFERENCE, LIGHT_REFERENCE } from '../src/chromatic.js';
import { palettes } from '../src/palettes.js';

test('one-row sampling protects the command buffer with and without a full label', () => {
  const engines = new Set();
  for (let i = 0; i < 500; i++) {
    for (const label of ['', '12345678901234567890']) {
      const design = createDesign({ seed: `in-place/${i}`, label });
      assert.equal(design.scene.rows, 1);
      assert.equal(design.scene.runs.filter((r) => r.flow).length, 1);
      const markers = design.scene.runs.filter((r) => r.purpose === 'input');
      assert.equal(markers.length, 1);
      assert.equal(markers[0].x.offset, design.cursor - 2);
      assert.ok(design.cursor <= (label ? 47 : 40));
      engines.add(design.engine);
    }
  }
  assert.equal(engines.size, engineNames().length);
});

test('every width uses one row, releases spare cells and reacts to the previous command', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'promptly-inline-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const cwd = join(dir, 'deeply-nested-project-name');
  mkdirSync(cwd);
  for (const engine of engineNames()) {
    const d = createDesign({ seed: 'inline', engine, widgets: 'status,jobs,clock' });
    for (const width of [10, 27, 28, 40, 48, 55, 60, 79, 80, 120]) {
      const options = { width, cwd, color: false };
      const ok = previewFrame(d, options);
      const error = previewFrame(d, { ...options, status: 42 });
      assert.equal(error.cursor, ok.cursor, engine);
      assert.ok(error.cursor <= width - Math.min(10, width - 2), `${engine} at ${width}`);
      for (const { text } of [ok, error]) {
        assert.equal(text.split('\n').length, 2);
        assert.ok([...text].length <= width);
      }
      assert.doesNotMatch(ok.text, /exit /);
      assert.match(error.text.slice(0, error.cursor), /! $/);
      if (width < 48) assert.match(error.text, /! \n$/);
      if (width >= 79) assert.match(error.text, /! +exit 42  \d\d:\d\d\n$/);
    }
    const project = previewFrame(d, { cwd, width: 80 });
    const home = previewFrame(d, { cwd: '/', width: 80 });
    assert.ok(home.cursor + 8 < project.cursor);
    const command = 'x'.repeat(79 - project.cursor);
    const typing = preview(d, { cwd, width: 80, command, color: false, status: 1 });
    assert.ok(typing.endsWith('! ' + command + '\n'));
  }
});

test('native zsh owns cell width, including truncated wide names and literal prompt escapes', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'promptly-inline-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const cwd = join(dir, '界面%F{red}$(id)');
  mkdirSync(cwd);
  const design = createDesign({ seed: 'literal', engine: 'field', widgets: 'status,clock' });
  const { text, cursor } = previewFrame(design, { width: 80, cwd, status: 1, color: false });
  assert.match(text, /界面%F\{red\}\$\(id\)/);
  assert.equal([...text.trimEnd()].length + 2, 79);
  assert.equal([...text.slice(0, text.indexOf('! ') + 2)].length + 2, cursor);
});

test('widget lists are opt-in, ordered, replayable and shell-native', () => {
  const base = createDesign({ seed: 'flow' });
  assert.deepEqual(base.widgets, ['status', 'jobs']);
  const quiet = createDesign({ seed: 'flow', widgets: 'none' });
  assert.equal(preview(quiet), preview(quiet, { status: 7 }));
  const rich = createDesign({ seed: 'flow', widgets: 'history,host,level,clock12,status,jobs' });
  assert.deepEqual(rich.scene, base.scene);
  const source = compile(fromRecipe(recipe(rich)));
  assert.equal(source, compile(rich));
  assert.doesNotMatch(source, /\$\((?!\()|precmd|preexec|add-zsh-hook|add-zle-hook/);
  assert.match(source, /%L/);
  assert.match(preview(rich, { width: 160, status: 7, color: false }), /#\d+  @\S+.*\d\d:\d\d (?:AM|PM)  exit 7\n$/);
  for (const widgets of ['status,none', 'clock,clock', 'clock,clock12', 'fake', ['%F{red}'], null]) {
    assert.throws(() => createDesign({ widgets }), /widget|clock/i);
  }
  assert.throws(() => fromRecipe({ ...recipe(base), widgets: 'status' }), /array/);
  assert.throws(() => createDesign({ version: 8, widgets: ['clock'] }), /version 9/);
  assert.throws(() => preview(rich, { status: 256 }), /Status/);
});

test('explorer cycles clocks without changing shape, then preserves widget and background choices', () => {
  const design = createDesign({ seed: 'favorite', background: 'light', widgets: 'host,status' });
  let state = createExplorerState({ design });
  for (const expected of [['clock'], ['clock12'], []]) {
    state = explorerAction(state, { type: 'clock' });
    assert.deepEqual(state.current.widgets, ['host', 'status', ...expected]);
    assert.deepEqual(state.current.scene, design.scene);
  }
  state = explorerAction(state, { type: 'clock' });
  state = explorerAction(state, { type: 'reroll', seed: 'second' });
  assert.deepEqual(state.current.widgets, ['host', 'status', 'clock']);
  assert.equal(state.current.background, 'light');
  const { text } = explorerFrame(state, {}, { color: false });
  assert.match(text, /! ls -la +@\S+  exit 1/);
  assert.match(text, /40 columns/);
  assert.doesNotMatch(text, /\x1b/);
});

test('generated and named palettes keep text and input cues readable on both backgrounds', () => {
  for (const [background, ref] of [['dark', DARK_REFERENCE], ['light', LIGHT_REFERENCE]]) {
    for (const palette of ['generated', ...Object.keys(palettes)]) {
      for (let i = 0; i < (palette === 'generated' ? 80 : 1); i++) {
        const { colors } = createDesign({ seed: 'ink/' + i, background, palette });
        assert.equal(colors.length, 7);
        for (const bg of [ref, colors[6]]) for (const fg of colors.slice(2, 6)) {
          assert.ok(contrastRatio(fg, bg) >= 4.5, `${palette} ${bg} ${fg}`);
        }
      }
    }
  }
});

test('preview, gallery, inspect and export agree on live widget options', () => {
  const run = (...args) => spawnSync(process.execPath, ['bin/promptly.js', '--shell', 'zsh', ...args], {
    encoding: 'utf8', env: { ...process.env, NO_COLOR: '1' },
  });
  const args = ['--seed', 'quartz', '--clock', '--background', 'light'];
  const expected = createDesign({ seed: 'quartz', widgets: 'status,jobs,clock', background: 'light' });
  assert.equal(run(...args).stdout, compile(expected));
  const inspected = JSON.parse(run('inspect', '--program', ...args).stdout);
  assert.deepEqual(inspected.recipe, recipe(expected));
  assert.ok(inspected.quality.samples.length >= 3);
  for (const [command, count] of [['preview', 1], ['gallery', 5]]) {
    const result = run(command, ...args, '--status', '130', '--width', '90');
    assert.equal(result.status, 0, result.stderr);
    assert.doesNotMatch(result.stdout, /\x1b/);
    assert.equal(result.stdout.match(/! +exit 130  \d\d:\d\d/g)?.length, count);
  }
  for (const args of [['--status', '1'], ['preview', '--status', '256'], ['--background', 'invalid'], ['--widgets', 'clock12', '--clock']]) {
    const result = run(...args);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
  }
});

test('directory-only prompts keep the requested path depth and drop the username completely', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'promptly-depth-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const cwd = join(dir, 'Code', 'garden');
  mkdirSync(cwd, { recursive: true });
  for (const engine of engineNames()) {
    for (const height of [1, 2, 3]) {
      const d = createDesign({ engine, height, seed: 'leaf', user: false, pathDepth: 1 });
      const source = compile(fromRecipe(recipe(d)));
      assert.doesNotMatch(source, /%n/);
      assert.match(source, /%1~/);
      for (const width of height === 1 ? [28, 40, 80] : [80]) {
        const text = preview(d, { width, cwd, color: false });
        assert.ok(text.includes('garden') && !text.includes('Code'), text);
      }
    }
    const two = createDesign({ engine, seed: 'leaf', user: false, pathDepth: 2 });
    assert.ok(preview(two, { cwd }).includes('Code/garden'));
    assert.deepEqual(recipe(explorerAction(createExplorerState({ design: two }), { type: 'reroll', seed: 'next' }).current).pathDepth, 2);
  }
  const result = spawnSync(process.execPath, ['bin/promptly.js', '--shell', 'zsh', '--no-user', '--path-depth', '1', '--seed', 'leaf'], { encoding: 'utf8' });
  assert.equal(result.stdout, compile(createDesign({ user: false, pathDepth: 1, seed: 'leaf' })));
  for (const pathDepth of [-1, 1.5, 65, '%F{red}']) assert.throws(() => createDesign({ pathDepth }), /depth/);
});

test('short networks retain connected edges and strip fragments stay in their own cells', () => {
  for (let i = 0; i < 50; i++) {
    const options = { seed: 'strip/' + i, symmetry: i % 2 ? 'mirror' : 'none', fragments: 12 };
    const { program } = createDesign({ ...options, engine: 'assembly' });
    for (const { rect } of program.derivation.pieces) {
      assert.ok(rect.x >= 0 && rect.width >= 2 && rect.x + rect.width <= program.identity.artWidth);
    }
    for (const height of [1, 2, 3]) {
      const { program: graph } = createDesign({ seed: options.seed, symmetry: options.symmetry, engine: 'network', height });
      assert.equal(graph.stats.components, 1);
      assert.ok(graph.stats.vertices >= graph.lattice.columns);
      assert.ok(graph.stats.edges >= graph.stats.vertices - 1);
    }
  }
});
