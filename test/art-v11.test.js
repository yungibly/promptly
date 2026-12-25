import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createDesign, fromRecipe, mutateDesign, recipe } from '../src/design.js';
import { measure, quadrants } from '../src/measure.js';
import { compile } from '../src/compile.js';
import { previewBatch } from '../src/preview.js';
import { planAt, widthPlan } from '../src/reflow.js';

const artists = ['garden', 'prism', 'tide'];
const engines = [...artists, 'transit'];
const make = (engine, i, options) => createDesign({ version: 11, engine, seed: 'etch/' + i, ...options });
const strips = (design, full = measure(design)[2]) => design.program.derivation.boxes
  .map(({ x, width }) => full.glyphs[0].slice(x, x + width).join(''));

test('the four new families vary their silhouettes while keeping two live fields and a clear cue', () => {
  for (const engine of engines) {
    const kinds = new Set(), layouts = new Set(), art = new Set(), shapes = new Set();
    let project = 0;
    for (let i = 0; i < 128; i++) {
      const d = make(engine, i, { palette: 'monolith' });
      assert.equal(d.scene.rows, 1);
      assert.equal(d.scene.runs.filter((run) => run.flow).length, 1);
      assert.ok(d.cursor <= 40);
      const [home, work, full] = measure(d);
      project += work.cursor;
      assert.equal(work.cursor - home.cursor, 16);
      assert.equal(full.cursor, d.cursor);
      for (const { fields, pads, glyphs, grid, cursor } of [home, work, full]) {
        assert.equal(fields.length, 2);
        assert.equal(pads.length, 0);
        for (const field of fields) {
          if (field.start) assert.equal(glyphs[0][field.start - 1], ' ');
          assert.equal(glyphs[0][field.end], ' ');
        }
        assert.ok(grid[0][cursor - 2]);
        assert.ok(grid[0].slice(cursor - 1).every((v) => !v));
      }
      kinds.add(d.program.traits.kind);
      layouts.add(d.program.traits.arrangement);
      const pieces = strips(d, full);
      assert.ok(pieces.every((s) => s.trim().length > 0));
      art.add(pieces.join('|'));
      // Measure relative mass per quarter-cell, ignoring color, the actual
      // glyph and even the difference between simple typographic marks.
      shapes.add(JSON.stringify(work.grid[0].map((v, x) => work.roleGrid[0][x]
        ? 'word' : [v, ...quadrants(v, work.glyphs[0][x])])));
      if (d.program.traits.kind === 'shoal') {
        assert.ok(pieces.some((s) => /[◂◁][◉⊙◑◐][▸▷]/.test(s)), 'a fish crossed a cut');
      }
    }
    assert.ok(project / 128 <= 34, engine);
    assert.ok(kinds.size >= 5, engine);
    assert.ok(layouts.size >= (engine === 'transit' ? 4 : 8), engine);
    assert.ok(art.size >= 100, engine);
    assert.ok(shapes.size >= 80, engine);
  }
});

test('v11 art changes inside pinned reservations and recipes reproduce their zsh exactly', () => {
  for (const engine of engines) {
    assert.throws(() => make(engine, 0, { version: 10 }), /Engine/);
    let changes = 0;
    for (let i = 0; i < 24; i++) {
      const d = make(engine, i);
      const saved = recipe(d);
      const low = createDesign({ ...saved, complexity: 1 });
      const high = createDesign({ ...saved, complexity: 10 });
      changes += strips(low).join('|') !== strips(high).join('|');
      assert.equal(compile(fromRecipe(JSON.parse(JSON.stringify(saved)))), compile(d));
      for (const next of [
        low, high, mutateDesign(d, 'drift', 'ornament'),
        createDesign({ ...saved, artSeed: 'new' }),
        createDesign({ ...saved, glyphs: 'powerline', palette: 'paper', background: 'light' }),
        createDesign({ ...saved, glyphs: 'ascii', material: 'heavy', alphabet: 'technical' }),
      ]) {
        assert.deepEqual(next.program.derivation, d.program.derivation);
        assert.equal(next.cursor, d.cursor);
      }
    }
    assert.ok(changes >= 15, engine);
  }
});

test('a single image can cross either field, while reflected plates have equal cuts', () => {
  for (const engine of [...artists, 'skyline', 'lunar', 'weave', 'growth', 'plot', 'tiles', 'field', 'automaton']) {
    let asymmetric = false;
    for (let i = 0; i < 24; i++) {
      const options = { fragments: 3, weight: 1, spread: 1 };
      const twin = make(engine, i, { ...options, connectivity: 1, symmetry: 'mirror' });
      const { boxes, roles } = twin.program.derivation;
      assert.ok(twin.program.traits.panel);
      assert.equal(boxes.length, 2);
      assert.equal(boxes[0].width, boxes[1].width);
      assert.ok(boxes[0].x < roles[0].x && boxes[1].x > roles[1].x);
      const many = make(engine, i, { ...options, symmetry: 'none' });
      asymmetric ||= new Set(many.program.derivation.boxes.map((box) => box.width)).size > 1;
      const one = make(engine, i, { ...options, fragments: 1, weight: 0 });
      assert.equal(one.program.derivation.boxes.length, 1);
      assert.ok(!one.program.traits.panel && !one.program.traits.badge);
    }
    assert.ok(asymmetric, engine);
  }
});

test('track lengths match the actual art and adjacent transit stops leave room for a rail', () => {
  for (let i = 0; i < 48; i++) {
    const d = make('transit', i, { fragments: 12, symmetry: 'mirror', connectivity: i % 2 });
    const { lines, boxes, roles } = d.program.derivation;
    assert.equal(lines.length, roles.length + 1);
    assert.deepEqual(lines.map((l) => l.length).filter(Boolean), boxes.map((b) => b.width));
    assert.equal(lines[0].length, lines.at(-1).length);
    for (const { stops, linked, length } of lines) {
      assert.equal(linked, Boolean(i % 2));
      for (const [j, x] of stops.entries()) {
        assert.ok(x >= 0 && x < length);
        if (j) assert.ok(Math.abs(stops[j - 1] - x) >= 2);
      }
    }
  }
});

test('full labels, opt-in heights and directory-only variants keep every reservation intact', () => {
  const label = 'abcdefghijklmnopqrst';
  for (const engine of engines) for (let i = 0; i < 30; i++) {
    const d = make(engine, i, {
      label, height: 1 + i % 3, info: i % 5 !== 0, user: i % 2 === 0, spread: 1, fragments: 12,
      density: 0.85, weight: 1, connectivity: i % 2, glyphs: i % 2 === 0 ? 'ascii' : 'powerline',
    });
    assert.equal(d.scene.rows, d.height);
    assert.ok(d.cursor <= 47);
    assert.equal(d.scene.runs.at(-1).purpose, 'input');
    const full = measure(d)[2];
    assert.equal(full.fields.length, d.info ? 1 + Number(d.user) : 0);
    assert.ok(full.glyphs.some((row) => row.join('').includes(label)));
    if (d.height === 1 && d.info) {
      const path = full.fields.find((f) => f.role === 'directory');
      assert.ok(path.end - path.start >= 10);
    }
    assert.doesNotThrow(() => compile(d));
  }
});

test('split panes keep field order, readable paths and ten editable cells across uncurated rolls', () => {
  const live = (d) => d.scene.runs.find((run) => run.flow).parts;
  const layouts = new Set();
  let retained = 0;
  for (let i = 1; i <= 128; i++) {
    const d = createDesign({ version: 11, seed: 'slot-machine/' + i });
    const plans = widthPlan(d);
    const roles = live(d).filter((p) => p.role);
    for (const width of [34, 36, 37, 39, 40, 48]) {
      const { composition } = planAt(plans, width - 1);
      const parts = live(composition);
      const words = parts.filter((p) => p.role);
      assert.deepEqual(words.map((p) => p.role), roles.map((p) => p.role));
      assert.ok(words.find((p) => p.role === 'username').width >= 6);
      assert.ok(words.find((p) => p.role === 'directory').width >= (width < 40 ? 9 : 8));
      assert.ok(composition.cursor <= width - 11);
      if (width === 34) layouts.add(composition.scene.runs.map((r) =>
        r.parts?.map((p) => p.role ?? p.text).join('') ?? r.text).join(''));
      if (width === 37 && parts.length === live(d).length &&
          parts.every((p, j) => p.text === live(d)[j].text)) retained++;
    }
  }
  assert.ok(layouts.size >= 50);
  assert.ok(retained >= 20);
});

test('the exported prompt handles wide paths and status changes without moving the command', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'promptly-art-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const cwd = join(root, 'nested', '北海道');
  mkdirSync(cwd, { recursive: true });
  const requests = [];
  for (const engine of engines) for (const glyphs of ['unicode', 'powerline', 'ascii']) {
    const design = make(engine, glyphs, { widgets: 'status', pathDepth: 1, glyphs });
    for (const width of [34, 37, 40, 52, 80]) requests.push({ design, width, color: false, status: 3, command: 'pwd' });
  }
  const short = previewBatch(requests, { cwd: '/' }), wide = previewBatch(requests, { cwd });
  for (const [i, { design, width }] of requests.entries()) {
    assert.equal(wide[i].cursor - short[i].cursor, 5);
    assert.ok(wide[i].cursor <= width - 10);
    assert.match(wide[i].text, /北海道.*! pwd/);
    assert.equal(short[i].text.indexOf('pwd'), short[i].cursor);
    if (design.glyphs === 'ascii') assert.match(short[i].text, /^[\x20-\x7e\n]+$/);
  }
});
