import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDesign, fromRecipe, recipe, mutateDesign } from '../src/design.js';
import { flatten } from '../src/flatten.js';
import { measure } from '../src/measure.js';
import { preview, previewFrame } from '../src/preview.js';

const systems = ['field', 'tiles', 'automaton', 'growth', 'plot'];
const make = (engine, seed, options) => createDesign({ version: 9, engine, seed: 'miniature/' + seed, height: 1, ...options });
const label = 'abcdefghijklmnopqrst';

test('one-row systems keep a clear margin around the live values at home, in a project and at full capacity', () => {
  for (const engine of systems) {
    const positions = new Set(), shapes = new Set();
    let project = 0;
    for (let i = 0; i < 96; i++) {
      const design = make(engine, i);
      const { scene, cursor, program } = design;
      const key = engine + '/' + i;
      assert.equal(scene.rows, 1);
      assert.ok(cursor <= 40, key);
      assert.equal(scene.runs.filter((r) => r.flow).length, 1);
      assert.equal(scene.runs.find((r) => r.purpose === 'input').x.offset, cursor - 2);
      positions.add(program.traits.arrangement);
      const [home, work, full] = measure(design);
      for (const { fields, glyphs, grid, cursor: end, pads } of [home, work, full]) {
        assert.equal(fields.length, 2, key);
        assert.equal(pads.length, 0, key);
        for (const field of fields) {
          if (field.start) assert.equal(glyphs[0][field.start - 1], ' ', key);
          assert.equal(glyphs[0][field.end], ' ', key);
        }
        assert.ok(grid[0][end - 2], key);
        assert.ok(grid[0].slice(end - 1).every((v) => !v), key);
      }
      project += work.cursor;
      assert.equal(work.cursor - home.cursor, 16, key);
      assert.equal(full.cursor, cursor, key);
      const drawing = program.derivation.boxes.map(({ x, width }) => full.glyphs[0].slice(x, x + width).join('')).join(' ');
      assert.ok(drawing.trim().length >= 2, key);
      shapes.add(drawing);
    }
    assert.ok(project / 96 <= 34, engine);
    assert.ok(shapes.size >= 24, engine);
    assert.deepEqual(positions, new Set(['lead', 'between', 'trail', 'wings', 'echo']));
  }
});

test('zsh returns unused columns to editing and keeps the status cue in every glyph mode', (t) => {
  const deep = mkdtempSync(join(tmpdir(), 'promptly-long-system-path-'));
  t.after(() => rmSync(deep, { recursive: true, force: true }));
  for (const engine of systems) for (const glyphs of ['unicode', 'powerline', 'ascii']) {
    const design = make(engine, glyphs, { glyphs, palette: 'velvet', widgets: ['status'] });
    const path = design.program.derivation.roles.find(({ role }) => role === 'directory');
    const command = 'echo ok';
    const render = (cwd, status) => previewFrame(design, { width: 80, color: false, cwd, command, status });
    const short = render('/', 0), long = render(deep, 3);
    for (const { text, cursor } of [short, long]) {
      assert.equal(text.split('\n').length, 2);
      assert.equal(text.indexOf(command), cursor);
      assert.ok(cursor <= design.cursor);
      if (glyphs === 'ascii') assert.match(text, /^[\x20-\x7e\n]*$/);
    }
    assert.ok(short.text.endsWith(design.scene.runs.at(-1).text + ' ' + command + '\n'));
    assert.match(long.text, /! echo ok .*exit 3/);
    assert.equal(long.cursor - short.cursor, path.width - 1);
  }
});

test('single-row spatial controls govern the number, spread, and attachment of motifs', () => {
  for (const engine of systems) for (let i = 0; i < 12; i++) {
    const options = { symmetry: 'mirror', fragments: 2, connectivity: 1, weight: 1 };
    const pair = make(engine, i, { ...options, spread: 0 });
    const wide = make(engine, i, { ...options, spread: 1 });
    const single = make(engine, i, { ...options, fragments: 1, connectivity: 0, weight: 0 });
    assert.equal(pair.program.derivation.boxes.length, 2);
    assert.ok(pair.program.traits.panel);
    assert.ok(wide.program.derivation.box.width >= pair.program.derivation.box.width);
    assert.equal(single.program.derivation.boxes.length, 1);
    assert.ok(!single.program.traits.panel && !single.program.traits.badge);
  }
});

test('one-line miniatures replay exactly and vary detail without moving the text or drawing', () => {
  for (const engine of systems) {
    let varied = 0;
    for (let i = 0; i < 30; i++) {
      const design = make(engine, i);
      const saved = recipe(design);
      assert.deepEqual(fromRecipe(JSON.parse(JSON.stringify(saved))).scene, design.scene);
      const low = createDesign({ ...saved, complexity: 1 }), high = createDesign({ ...saved, complexity: 10 });
      varied += JSON.stringify(low.scene) !== JSON.stringify(high.scene);
      for (const changed of [
        low, high, mutateDesign(design, 'other', 'ornament'),
        createDesign({ ...saved, glyphs: 'ascii', alphabet: 'punctuation', material: 'heavy' }),
        createDesign({ ...saved, glyphs: 'powerline', palette: 'paper', background: 'light' }),
        createDesign({ ...saved, artSeed: 'other' }),
      ]) {
        assert.deepEqual(changed.program.derivation, design.program.derivation);
        assert.equal(changed.cursor, design.cursor);
      }
    }
    assert.ok(varied >= 20, engine + ' varied ' + varied + ' of 30');
  }
});

test('maximum inscriptions and static labels fit all eight heights, including the widest art and plates', () => {
  for (const engine of systems) for (let i = 0; i < 72; i++) {
    const design = make(engine, i, {
      height: i < 24 ? 1 : 1 + i % 8, info: i % 3 !== 0, label,
      spread: 1, weight: 1, connectivity: i % 2, density: 0.85, fragments: 12,
    });
    const key = engine + '/' + i;
    assert.ok(design.cursor <= 47, key);
    assert.equal(design.scene.runs.find((r) => r.purpose === 'input').x.offset, design.cursor - 2);
    if (design.height >= 4) assert.ok(design.cursor <= 3, key);
    assert.equal(design.scene.runs.some((run) => run.role), design.info);
    for (const width of [79, 139, 999]) {
      const slots = flatten(design, width).flat().filter((s) => s.role);
      assert.equal(slots.length > 0, design.info);
      for (const slot of slots) {
        assert.deepEqual(slot.from, slot.origin, key);
        assert.equal(slot.to.at, slot.from.at, key);
        assert.equal(slot.to.offset - slot.from.offset, slot.text.length, key);
      }
    }
    if (!design.info && i === 0) assert.ok(preview(design, { width: 80, color: false }).includes(label));
  }
});
