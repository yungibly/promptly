import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDesign, fromRecipe, mutateDesign, recipe } from '../src/design.js';
import { flatten } from '../src/flatten.js';
import { measure } from '../src/measure.js';
import { preview, previewFrame } from '../src/preview.js';

const engines = ['surface', 'prompt'];
const compact = (engine, i, extras) => createDesign({ version: 9, engine, seed: `r9/${i}`, ...extras });
const roles = (design) => design.program.derivation.roles;
const value = (x, width) => Math.floor(x.at * (width - 1) / 1000) + x.offset;

test('one-line rolls vary their silhouettes while leaving room for a command', () => {
  for (const engine of engines) {
    const silhouettes = new Set(), ops = new Set();
    let short = 0;
    for (let i = 0; i < 120; i++) {
      const design = compact(engine, i);
      assert.equal(design.scene.rows, 1);
      assert.equal(design.scene.runs.filter((run) => run.flow).length, 1);
      assert.equal(design.scene.runs.filter((run) => run.purpose === 'input').length, 1);
      const [home, project, deep] = measure(design);
      assert.ok(home.cursor < project.cursor && project.cursor < deep.cursor);
      assert.equal(home.pads.length, 0);
      short += project.cursor <= 34;
      // Neither the glyphs themselves nor their colors enter this signature.
      silhouettes.add(JSON.stringify([project.grid[0], project.fields]));
      for (const p of design.program.derivation.accepted) ops.add(p.op);
    }
    assert.ok(short >= 105, engine);
    assert.ok(silhouettes.size >= 35, engine);
    for (const op of engine === 'surface' ? ['chip', 'segments', 'panel', 'islands', 'stripe'] : ['rule', 'brackets', 'wings', 'pin']) assert.ok(ops.has(op), op);
  }
});

test('v9 reserves space around each field and a clear input even with a maximum inscription', () => {
  for (const engine of engines) for (let i = 0; i < 120; i++) {
    const label = i % 4 < 2 ? 'a twenty-cell label.' : '';
    const design = compact(engine, i, {
      height: 1 + i % 3, label, info: i % 11 !== 0,
      glyphs: ['unicode', 'powerline', 'ascii'][Math.floor(i / 4) % 3],
      weight: i % 5 ? 1 : 0.01, density: i % 7 ? 0.85 : 0.15,
    });
    const { scene, cursor, program, seed } = design;
    assert.ok(scene.rows >= 1 && scene.rows <= design.height, seed);
    assert.ok(cursor >= 2 && cursor <= (label ? 47 : 40), seed);
    const marker = scene.runs.find((run) => run.purpose === 'input');
    assert.deepEqual([marker.row, marker.x.at, marker.x.offset], [scene.rows - 1, 0, cursor - 2]);
    assert.equal(marker.text, program.annotations.marker);
    assert.equal(design.rightPrompt, '');
    for (const width of [79, 119, 999]) {
      const spans = flatten(design, width).flat().filter((span) => span.role);
      assert.equal(spans.length, design.info ? roles(design).length : 0, seed);
      for (const span of spans) {
        assert.deepEqual(span.from, span.origin);
        assert.equal(value(span.to, width) - value(span.from, width), span.text.length, seed);
      }
    }
    for (const { fields, rows, grid, glyphs, cursor: actual } of measure(design)) {
      const last = grid[rows - 1];
      assert.ok(actual <= cursor);
      assert.ok(last[actual - 2]);
      assert.equal(last[actual - 1], 0);
      assert.ok(last.slice(actual).every((v) => !v));
      assert.equal(fields.length, design.info ? 2 : 0);
      if (!design.info) continue;
      for (const { start, end, row } of fields) {
        if (start > 0) assert.equal(glyphs[row][start - 1], ' ', seed);
        assert.equal(glyphs[row][end], ' ', seed);
      }
      const [a, b] = fields;
      if (a.row === b.row) assert.ok(b.start > a.end);
    }
  }
});

test('v9 compact treatments respect weight, adapt to detail and leave the same role and input anchors', () => {
  for (const engine of engines) {
    const shapes = new Set();
    let detailed = 0, stacked = 0, split = 0;
    for (let i = 0; i < 120; i++) {
      const design = compact(engine, i, { height: 1 + i % 3 });
      const { groups, accepted, budgets, used, marker } = design.program.derivation;
      for (const key of ['edge', 'fill', 'treatments']) assert.ok(used[key] <= budgets[key]);
      for (const p of accepted) assert.ok(p.edge <= groups[p.group].allowance);
      if (engine === 'prompt') assert.equal(used.fill, 0);
      shapes.add(JSON.stringify([groups.map((group) => [group.row, group.items.map((item) => item.role)]), marker.row, design.program.derivation.rail]));
      split += groups.some((group) => group.at !== 0);
      stacked += groups.some((group) => group.row === 1);
      const replay = recipe(design);
      const bare = createDesign({ ...replay, weight: 0 });
      assert.ok(bare.program.derivation.accepted.every((p) => p.op === 'plain'));
      assert.ok(bare.scene.runs.every((run) => run.purpose === 'input' || run.parts.every((part) => part.role || part.text === ' ')));
      const simple = createDesign({ ...replay, complexity: 1 });
      const complex = createDesign({ ...replay, complexity: 10 });
      for (const variant of [bare, simple, complex]) {
        assert.deepEqual(roles(variant), roles(design));
        assert.equal(variant.cursor, design.cursor);
      }
      detailed += JSON.stringify(simple.scene) !== JSON.stringify(complex.scene);
    }
    assert.ok(stacked > 10 && split > 0 && shapes.size >= 12, engine);
    assert.ok(detailed >= 60, engine);
  }
});

test('v9 replays reservations independently of glyphs, palette, alphabet and ornament', () => {
  for (const engine of engines) for (let i = 0; i < 18; i++) {
    const design = compact(engine, i, { connectivity: 1, height: 1 + i % 2, spread: 1 });
    const saved = recipe(design);
    assert.deepEqual(fromRecipe(JSON.parse(JSON.stringify(saved))).scene, design.scene);
    assert.equal(design.program.derivation.rail, design.height > 1);
    const solo = createDesign({ ...saved, fragments: 1, connectivity: 0 });
    assert.equal(solo.program.derivation.rail, false);
    assert.equal(roles(solo).length, 1);
    for (const changed of [
      mutateDesign(design, 'detail', 'ornament'),
      createDesign({ ...saved, glyphs: 'ascii', material: 'heavy', alphabet: 'runic' }),
      createDesign({ ...saved, glyphs: 'powerline', palette: 'velvet', background: 'light' }),
    ]) {
      assert.deepEqual(changed.program.derivation, design.program.derivation);
      assert.deepEqual(changed.program.interactions, design.program.interactions);
    }
  }
});

test('one-row prompts release unused cells to the command as the native path changes', () => {
  const root = mkdtempSync(join(tmpdir(), 'promptly-v9-'));
  try {
    const deep = join(root, 'a-long-path-that-will-need-truncation', 'a b%F');
    mkdirSync(deep, { recursive: true });
    for (const engine of engines) for (const glyphs of ['unicode', 'ascii', 'powerline']) {
      const design = compact(engine, 5, { height: 1, weight: 0.8, complexity: 8, glyphs });
      const { cursor, program } = design;
      const run = design.scene.runs.find((r) => r.parts);
      assert.equal(run.flow, true);
      const lengths = [];
      for (const cwd of ['/', deep]) {
        const { text, cursor: actual } = previewFrame(design, { color: false, width: 80, cwd, command: 'echo ok' });
        assert.equal(text.slice(actual - 2), `${program.annotations.marker} echo ok\n`);
        lengths.push(actual);
        assert.ok(actual <= cursor);
        assert.ok(text.includes(cwd === '/' ? '/' : 'a b%F'));
        if (glyphs === 'ascii') assert.match(text, /^[\x20-\x7e\n]+$/);
      }
      assert.equal(lengths[1] - lengths[0], run.parts.find((p) => p.role === 'directory').width - 1);
      const failed = previewFrame(design, { color: false, width: 80, cwd: deep, status: 7 });
      assert.equal(failed.cursor, lengths[1]);
      assert.equal(failed.text[failed.cursor - 2], '!');
      const label = 'studio';
      const staticDesign = createDesign({ ...recipe(design), info: false, label });
      assert.ok(!staticDesign.scene.runs.some((run) => run.kind === 'slot'));
      assert.ok(preview(staticDesign, { color: false, width: 80 }).includes(label));
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
