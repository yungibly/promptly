import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createDesign, fromRecipe, mutateDesign, recipe } from '../src/design.js';
import { createExplorerState, explorerAction } from '../src/exploration.js';
import { measure } from '../src/measure.js';
import { contrastInk } from '../src/palettes.js';
import { previewFrame } from '../src/preview.js';

const roll = (i, options) => createDesign({ version: 10, engine: 'ribbon', seed: `ribbon/${i}`, ...options });
const live = (d) => d.scene.runs.find((run) => run.flow);

test('ribbons vary the placement of negative space and panels on one row', () => {
  const shapes = new Set(), profiles = new Set(), orders = new Set();
  let short = 0, open = 0;
  for (let i = 0; i < 500; i++) {
    const d = roll(i);
    const { intervals, profile, items } = d.program.derivation;
    profiles.add(profile);
    orders.add(items[0].role);
    open += intervals.some((p) => p.cut);
    assert.equal(d.scene.rows, 1);
    assert.equal(d.scene.runs.length, 2);
    assert.equal(live(d).width + 3, d.cursor);
    assert.ok(d.cursor <= 40);
    const [home, project, deep] = measure(d);
    assert.ok(home.cursor < project.cursor && project.cursor < deep.cursor);
    short += project.cursor <= 34;
    // Ignore glyphs, colors and the names of the operators being tested.
    shapes.add(JSON.stringify([project.grid[0], project.fields]));
  }
  assert.ok(shapes.size > 180);
  assert.equal(orders.size, 2);
  assert.equal(profiles.size, 8);
  assert.ok(short >= 450);
  assert.ok(open > 75 && open < 400);
});

test('labels, omitted fields, height and contrast respect the same margins', () => {
  for (let i = 0; i < 288; i++) {
    const d = roll(i, {
      label: 'a twenty-cell label.'.slice(0, i % 21), height: i % 3 + 1,
      user: i % 2 === 0, info: i % 5 !== 0, weight: [0, 0.1, 0.6, 1][i % 4],
      glyphs: ['unicode', 'powerline', 'ascii'][Math.floor(i / 3) % 3],
      background: i % 7 < 3 ? 'light' : 'dark', palette: i % 11 === 0 ? 'monolith' : 'generated',
    });
    const { scene, cursor, seed, program, label, info, user } = d;
    assert.ok(cursor <= (label ? 47 : 40));
    const cues = scene.runs.filter((r) => r.purpose === 'input');
    assert.equal(cues.length, 1);
    assert.deepEqual([cues[0].row, cues[0].x.offset, cues[0].text], [scene.rows - 1, cursor - 2, program.annotations.marker]);
    assert.equal(scene.runs.filter((r) => r.flow).length, Number(info));
    const parts = live(d)?.parts ?? scene.runs;
    if (label) assert.ok(parts.some((p) => p.text === label), seed);
    for (const { role, ink, text } of parts) {
      if (ink.bg && (role || text === label)) assert.equal(contrastInk(ink.bg, ink.fg), ink.fg);
      if (d.glyphs === 'ascii' && text) assert.match(text, /^[\x20-\x7e]+$/);
      if (!d.weight) {
        assert.ok(!ink.bg);
        assert.ok(role || text === ' ' || text === label || text === program.annotations.marker);
      }
    }
    for (const { fields, cursor: actual, grid, glyphs, pads } of measure(d)) {
      assert.ok(actual <= cursor);
      assert.ok(grid.at(-1)[actual - 2]);
      assert.ok(grid.at(-1).slice(actual - 1).every((v) => !v), seed);
      assert.equal(pads.length, 0);
      assert.equal(fields.length, info ? 1 + Number(user) : 0, seed);
      for (const { start, end, row } of fields) {
        if (start) assert.equal(glyphs[row][start - 1], ' ', seed);
        assert.equal(glyphs[row][end], ' ', seed);
      }
    }
  }
});

test('ribbon replay, shape and layout pins preserve the live reservations', () => {
  const slots = (d) => live(d).parts.map(({ ink, ...part }) => part);
  for (let i = 0; i < 18; i++) {
    const design = roll(i, { height: i % 3 + 1, label: 'local' });
    const saved = recipe(design);
    assert.deepEqual(fromRecipe(JSON.parse(JSON.stringify(saved))).scene, design.scene);
    for (const other of [
      mutateDesign(design, 'detail', 'ornament'),
      createDesign({ ...saved, glyphs: 'ascii', alphabet: 'runic', material: 'heavy' }),
      createDesign({ ...saved, glyphs: 'powerline', palette: 'velvet', background: 'light' }),
    ]) assert.deepEqual(other.program.derivation, design.program.derivation);
    const reroll = (...pins) => {
      let state = createExplorerState({ design });
      for (const target of pins) state = explorerAction(state, { type: 'pin', target });
      return explorerAction(state, { type: 'reroll', seed: 'new' }).current;
    };
    assert.deepEqual(reroll('shape', 'colors').scene, design.scene);
    assert.deepEqual(slots(reroll('layout')), slots(design));
  }
});

test('spread, breaks and mirror symmetry control where the cloth is cut', () => {
  for (let i = 0; i < 32; i++) {
    const controls = { weight: 1, label: 'x', symmetry: 'mirror', fragments: 4 };
    for (const connectivity of [0, 1]) {
      const { intervals } = roll(i, { ...controls, connectivity }).program.derivation;
      assert.ok(intervals.slice(1, -1).every((p) => p.cut === !connectivity));
      const widths = intervals.map((p) => p.width);
      assert.deepEqual(widths, widths.toReversed());
    }
    const single = (spread) => roll(i, { ...controls, symmetry: 'none', connectivity: 1, fragments: 1, spread });
    const drawing = (d) => d.program.derivation.intervals.filter((p) => p.width > 0);
    const narrow = drawing(single(0)), broad = drawing(single(1));
    assert.equal(narrow.length, 1);
    assert.equal(broad.length, 1);
    assert.ok(narrow[0].width < broad[0].width);
  }
});

test('native zsh keeps the cue and command together across split panes and wide paths', () => {
  const root = mkdtempSync(join(tmpdir(), 'promptly-ribbon-'));
  try {
    const cwd = join(root, 'a long parent directory', '東京 a%F');
    mkdirSync(cwd, { recursive: true });
    for (const glyphs of ['unicode', 'ascii', 'powerline']) {
      const d = roll(1, { glyphs, user: false, pathDepth: 1 });
      const cue = d.program.annotations.marker;
      for (const width of [28, 40, 80, 160]) {
        const options = { width, color: false, command: 'echo ok' };
        const short = previewFrame(d, { ...options, cwd: '/' });
        const long = previewFrame(d, { ...options, cwd });
        assert.ok(long.text.includes('東京 a%F'), long.text);
        assert.ok(long.text.endsWith(`${cue} echo ok\n`));
        assert.equal(long.cursor - short.cursor, 7);
        assert.ok(long.cursor + options.command.length < width);
        const failed = previewFrame(d, { ...options, cwd, status: 7 });
        assert.equal(failed.cursor, long.cursor);
        assert.ok(failed.text.includes('! echo ok'));
      }
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
