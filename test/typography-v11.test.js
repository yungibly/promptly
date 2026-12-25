import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDesign, fromRecipe, mutateDesign, recipe } from '../src/design.js';
import { measure } from '../src/measure.js';
import { previewBatch } from '../src/preview.js';
import { contrastRatio, DARK_REFERENCE, LIGHT_REFERENCE } from '../src/chromatic.js';
import { palettes } from '../src/palettes.js';

const engines = ['prompt', 'surface', 'ticket'];
const roll = (engine, i, options) => createDesign({ version: 11, engine, seed: 'fieldset/' + i, ...options });
const live = (d) => d.scene.runs.find((run) => run.flow);

test('typography varies its occupied cells, text positions and treatment of the spaces between words', () => {
  for (const engine of engines) {
    const shapes = new Set(), locations = new Set(), operations = new Set();
    let short = 0;
    for (let i = 0; i < 500; i++) {
      const d = roll(engine, i);
      const { width, gaps, items, used, budget } = d.program.derivation;
      assert.equal(d.scene.rows, 1);
      assert.equal(live(d).width, width);
      assert.equal(d.cursor, width + 3);
      assert.ok(used <= budget && d.cursor <= 40, d.seed);
      assert.ok(items.filter((item) => item.bold).length <= 1);
      const [home, project, deep] = measure(d);
      assert.ok(home.cursor < project.cursor && project.cursor < deep.cursor);
      short += project.cursor <= 34;
      // Count placement and occupied medium, ignoring glyph and palette.
      shapes.add(JSON.stringify([project.grid[0], project.fields]));
      for (const [index, gap] of gaps.entries()) for (const block of gap) {
        operations.add(block.op);
        if (block.profile) locations.add(index);
      }
    }
    assert.ok(shapes.size >= 120, engine + ' silhouettes: ' + shapes.size);
    assert.equal(locations.size, 3);
    assert.ok(short >= 450);
    const required = {
      prompt: ['open', 'close', 'stroke', 'word', 'dot', 'line'],
      surface: ['cut', 'space', 'symbol'], ticket: ['code', 'space', 'tear', 'trim'],
    };
    for (const op of required[engine]) assert.ok(operations.has(op), engine + ' ' + op);
  }
});

test('text contrast, clear margins and the cue survive labels, bare type and omitted fields', () => {
  const names = Object.keys(palettes);
  for (const engine of engines) for (let i = 0; i < 210; i++) {
    const d = roll(engine, i, {
      label: 'a twenty-cell label.'.slice(0, i % 21),
      weight: [0, 0.05, 0.75, 1][i % 4], glyphs: ['unicode', 'ascii', 'powerline'][Math.floor(i / 4) % 3],
      background: i % 5 < 2 ? 'light' : 'dark', palette: i % 3 ? 'generated' : names[i % names.length],
      user: i % 7 !== 1, info: i % 11 !== 3,
    });
    const { cursor, info, user, label, program, scene } = d;
    const ref = d.background === 'light' ? LIGHT_REFERENCE : DARK_REFERENCE;
    assert.ok(cursor <= (label ? 47 : 40), d.seed);
    assert.equal(scene.runs.filter((run) => run.flow).length, Number(info));
    const parts = live(d)?.parts ?? scene.runs;
    if (label) assert.ok(parts.some((part) => part.text === label));
    if (info) assert.ok(parts.find((p) => p.role === 'directory').width >= 10);
    if (d.glyphs === 'ascii') assert.equal(program.annotations.marker, '>');
    for (const { text, role, ink, purpose } of parts) {
      if (d.glyphs === 'ascii' && text) assert.match(text, /^[\x20-\x7e]+$/);
      if (d.glyphs === 'unicode' && text) assert.doesNotMatch(text, /[\ue000-\uf8ff]/u);
      if (!d.weight && !purpose) {
        assert.ok(!ink.bg && !ink.bold);
        assert.ok(role || text === ' ' || text === label);
      }
      if (role || text === label || text === 'in') assert.ok(contrastRatio(ink.fg, ink.bg ?? ref) >= 4.5, d.seed);
    }
    for (const { fields, glyphs, cursor: actual, grid, pads } of measure(d)) {
      assert.equal(fields.length, info ? 1 + Number(user) : 0);
      assert.equal(pads.length, 0);
      assert.ok(actual <= cursor);
      assert.ok(grid[0][actual - 2] && !grid[0][actual - 1]);
      for (const { start, end } of fields) {
        if (start > 0) assert.equal(glyphs[0][start - 1], ' ');
        assert.equal(glyphs[0][end], ' ');
      }
    }
  }
});

test('complexity adds detail within the same reservations and ornament leaves the entire plan intact', () => {
  for (const engine of engines) {
    let detailed = 0;
    for (let i = 0; i < 24; i++) {
      const d = roll(engine, i, { weight: 1, complexity: 1 });
      const saved = recipe(d);
      const ornate = createDesign({ ...saved, complexity: 10 });
      detailed += JSON.stringify(d.scene) !== JSON.stringify(ornate.scene);
      assert.deepEqual(fromRecipe(JSON.parse(JSON.stringify(saved))).scene, d.scene);
      for (const next of [
        ornate, mutateDesign(d, 'different', 'ornament'),
        createDesign({ ...saved, material: 'heavy', glyphs: 'ascii', alphabet: 'runic' }),
        createDesign({ ...saved, palette: 'velvet', background: 'light', glyphs: 'powerline' }),
      ]) {
        assert.deepEqual(next.program.derivation, d.program.derivation);
        assert.deepEqual(next.program.interactions, d.program.interactions);
      }
    }
    assert.ok(detailed >= 12);
  }
});

test('spread extends the drawing and connectivity switches breaks to joins without sacrificing the text', () => {
  for (const engine of engines) {
    let broad = 0, small = 0, joined = 0;
    for (let i = 0; i < 48; i++) {
      const plan = (spread, connectivity) => roll(engine, i, {
        weight: 1, density: 0.85, spread, connectivity, symmetry: 'mirror',
      }).program.derivation;
      const open = plan(1, 0), linked = plan(1, 1);
      broad += open.used;
      small += plan(0, 0).used;
      const connection = (block) => block.side === 'center' || block.op === 'tear';
      assert.ok(!open.gaps.flat().some(connection));
      joined += linked.gaps.flat().some(connection);
      if (engine === 'ticket') {
        const edge = (gap) => gap.find((block) => block.op === 'code');
        assert.equal(edge(open.gaps[0]).width, edge(open.gaps.at(-1)).width);
        assert.equal(edge(open.gaps.at(-1)).reverse, true);
      }
    }
    assert.ok(broad > small && joined > 0, engine);
  }
});

test('native zsh preserves a short live folder and a one-cell failure cue in narrow and wide panes', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'promptly-lettering-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const cwd = join(dir, 'ignored long ancestor', '東京 %F');
  mkdirSync(cwd, { recursive: true });
  const requests = engines.flatMap((engine) => {
    const design = roll(engine, 11, { user: false, pathDepth: 1, weight: 1 });
    return [28, 40, 80, 120].flatMap((width) => [0, 7].map((status) =>
      ({ design, width, status, color: false, command: 'echo ok' })));
  });
  const home = previewBatch(requests, { cwd: '/' }), deep = previewBatch(requests, { cwd });
  for (const [i, { design, status, width }] of requests.entries()) {
    assert.equal(deep[i].cursor - home[i].cursor, 6);
    assert.ok(deep[i].cursor + 7 < width);
    assert.ok(deep[i].text.includes('東京 %F') && !deep[i].text.includes('ancestor'));
    const cue = status ? '!' : design.program.annotations.marker;
    assert.ok(deep[i].text.includes(cue + ' echo ok'));
  }
  for (const height of [2, 3]) {
    const ticket = roll('ticket', 0, { height, weight: 1 });
    assert.equal(ticket.scene.rows, height);
    assert.equal(ticket.scene.runs.at(-1).row, height - 1);
    assert.equal(ticket.scene.runs.at(-1).purpose, 'input');
  }
});
