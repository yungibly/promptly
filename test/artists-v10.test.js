import test from 'node:test';
import assert from 'node:assert/strict';
import { createDesign, fromRecipe, recipe } from '../src/design.js';
import { flatten } from '../src/flatten.js';
import { measure } from '../src/measure.js';
import { previewFrame } from '../src/preview.js';

const artists = ['skyline', 'lunar', 'weave'];
const make = (engine, i, options) => createDesign({ version: 10, engine, seed: 'artist/' + i, ...options });

test('each artist paints varied single-row shapes around live, flowing values', () => {
  for (const engine of artists) {
    const kinds = new Set(), placements = new Set(), strips = new Set();
    let project = 0;
    for (let i = 0; i < 128; i++) {
      const design = make(engine, i);
      const { program, cursor, scene } = design;
      assert.equal(scene.rows, 1);
      assert.equal(scene.runs.filter((r) => r.flow).length, 1);
      assert.ok(cursor <= 40);
      const [home, work, deep] = measure(design);
      assert.equal(deep.cursor, cursor);
      assert.equal(work.cursor - home.cursor, 16);
      project += work.cursor;
      for (const { fields, glyphs, grid, cursor: end } of [home, work, deep]) {
        assert.equal(fields.length, 2);
        for (const field of fields) {
          if (field.start) assert.equal(glyphs[0][field.start - 1], ' ');
          assert.equal(glyphs[0][field.end], ' ');
        }
        assert.ok(grid[0][end - 2]);
        assert.ok(grid[0].slice(end - 1).every((v) => !v));
      }
      kinds.add(program.traits.kind);
      placements.add(program.traits.arrangement);
      const strip = program.derivation.boxes.map(({ x, width }) => deep.glyphs[0].slice(x, x + width).join('')).join('|');
      assert.doesNotMatch(strip, / /);
      strips.add(strip);
    }
    assert.ok(project / 128 <= 34, engine);
    assert.ok(strips.size >= 90, engine);
    assert.ok(kinds.size >= 5, engine);
    assert.deepEqual(placements, new Set(['lead', 'trail', 'between', 'wings', 'echo', 'split', 'wrap', 'chain']));
  }
});

test('the drawing replays and detail, color and ornament stay inside the same layout', () => {
  for (const engine of artists) {
    assert.throws(() => make(engine, 0, { version: 9 }), /Engine/);
    let varied = 0;
    for (let i = 0; i < 32; i++) {
      const design = make(engine, i);
      const saved = recipe(design);
      assert.deepEqual(fromRecipe(JSON.parse(JSON.stringify(saved))).scene, design.scene);
      const repainted = [
        { complexity: 1 }, { complexity: 10 }, { ornamentSeed: 'changed' }, { artSeed: 'changed' },
        { glyphs: 'ascii', alphabet: 'punctuation' }, { glyphs: 'powerline', background: 'light', palette: 'paper' },
      ].map((options) => createDesign({ ...saved, ...options }));
      varied += JSON.stringify(repainted[0].scene) !== JSON.stringify(repainted[1].scene);
      for (const other of repainted) {
        assert.deepEqual(other.program.derivation, design.program.derivation);
        assert.equal(other.cursor, design.cursor);
      }
    }
    assert.ok(varied >= 20, engine);
  }
});

test('all version 10 miniatures can divide a single drawing across the two live fields', () => {
  for (const engine of [...artists, 'automaton', 'field', 'growth', 'plot', 'tiles']) {
    const found = new Set();
    for (let i = 0; i < 128 && found.size < 3; i++) {
      const design = make(engine, i, { fragments: 3, symmetry: 'none', weight: 0 });
      const { traits, derivation } = design.program;
      if (!['split', 'wrap', 'chain'].includes(traits.arrangement)) continue;
      found.add(traits.arrangement);
      const items = [...derivation.boxes, ...derivation.roles].sort((a, b) => a.x - b.x);
      const actual = items.map((item) => item.role ? 'T' : 'A').join('');
      assert.equal(actual, { split: 'ATTA', wrap: 'TATA', chain: 'ATATA' }[traits.arrangement]);
      for (const [j, item] of items.entries()) {
        if (j) assert.equal(item.x, items[j - 1].x + items[j - 1].width + 1);
      }
    }
    assert.equal(found.size, 3, engine);
  }
});

test('static and live labels, with or without users, fit each supported height', () => {
  const label = 'abcdefghijklmnopqrst';
  for (const engine of artists) for (let i = 0; i < 72; i++) {
    const design = make(engine, i, {
      height: 1 + i % 3, info: i % 4 !== 0, user: i % 2 === 0,
      spread: 1, fragments: 12, connectivity: i % 2, weight: 1, label,
    });
    assert.ok(design.cursor <= 47);
    assert.equal(design.scene.runs.find((r) => r.purpose === 'input').x.offset, design.cursor - 2);
    const spans = flatten(design, 79).flat();
    const slots = spans.filter((s) => s.role);
    for (const s of slots) {
      assert.deepEqual(s.from, s.origin);
      assert.equal(s.to.offset - s.from.offset, s.text.length);
    }
    const roles = slots.flatMap((s) => s.parts.filter((p) => p.role).map((p) => p.role)).sort();
    assert.deepEqual(roles, !design.info ? [] : design.user ? ['directory', 'username'] : ['directory']);
    assert.ok(measure(design)[2].glyphs.some((row) => row.join('').includes(label)));
  }
});

test('native zsh renders one-cell art and the error cue in every glyph mode', () => {
  for (const engine of artists) for (const glyphs of ['unicode', 'ascii', 'powerline']) {
    const design = make(engine, glyphs, { glyphs, widgets: ['status'] });
    const command = 'echo ok';
    const { cursor, text } = previewFrame(design, { width: 80, cwd: '/', command, status: 3, color: false });
    assert.equal(text.indexOf(command), cursor);
    assert.match(text, /! echo ok .*exit 3/);
    if (glyphs === 'ascii') assert.match(text, /^[\x20-\x7e\n]*$/);
  }
});
