import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createDesign, fromRecipe, recipe, mutateDesign } from '../src/design.js';
import { compile } from '../src/compile.js';
import { preview } from '../src/preview.js';
import { gallery } from '../src/gallery.js';
import { engines as table } from '../src/engines.js';

test('automatic sampling retains all procedural engines and freezes the resolved recipe', () => {
  const counts = Object.fromEntries(Object.keys(table).map((engine) => [engine, 0])), heights = new Set();
  for (let i = 0; i < 240; i++) {
    const design = createDesign({ seed: `all-possibilities/${i}`, complexity: 8 });
    counts[design.engine]++;
    heights.add(design.height);
    assert.equal(compile(design), compile(fromRecipe(recipe(design))));
    const simple = createDesign({ seed: design.seed, complexity: 1 });
    assert.equal(design.engine, simple.engine);
    assert.equal(design.height, simple.height, 'complexity must not force a larger footprint');
  }
  // Every family stays reachable, including the original systems.
  for (const count of Object.values(counts)) assert.ok(count >= 3);
  const fresh = Object.keys(table).filter((engine) => table[engine].since === 8).reduce((sum, engine) => sum + counts[engine], 0);
  assert.ok(fresh > 45 && fresh < 90, `version-8 systems sampled ${fresh} of 240`);
  assert.deepEqual([...heights], [1]);
  assert.equal(table[createDesign({ seed: 'single', height: 1 }).engine].rows[0], 1);
  for (let i = 0; i < 20; i++) {
    const low = createDesign({ seed: `constraints/${i}`, height: 2 });
    assert.equal(low.height, 2);
    const unlinked = createDesign({ seed: `constraints/${i}`, connectivity: 0 });
    assert.notEqual(unlinked.engine, 'network');
  }
  assert.throws(() => createDesign({ engine: 'prompt', height: 4 }), /Height/);
  assert.throws(() => createDesign({ height: 0 }), /Height/);
});

test('mixed galleries balance families rather than replacing the earlier visual directions', () => {
  const options = { seed: 'whole-range', complexity: 9 };
  const count = Object.keys(table).length + 3;
  const designs = gallery(options, count);
  // All families appear before any repeats.
  for (const engine of Object.keys(table)) assert.ok([1, 2].includes(designs.filter((d) => d.engine === engine).length), engine);
  const seeds = designs.map((d) => d.seed);
  assert.deepEqual(gallery(options, count).map((d) => d.seed), seeds);
  assert.deepEqual(gallery({ ...options, palette: 'ember', glyphs: 'ascii' }, count).map((d) => d.seed), seeds);
  for (const engine of ['surface', 'prompt', 'assembly', 'network']) assert.ok(gallery({ ...options, engine }, 3).every((d) => d.engine === engine));
});
