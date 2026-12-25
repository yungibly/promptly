import test from 'node:test';
import assert from 'node:assert/strict';
import { createDesign, recipe } from '../src/design.js';
import { engines } from '../src/engines.js';
import { gallery } from '../src/gallery.js';

const names = Object.keys(engines).filter((name) => engines[name].since <= 11);
const ordinal = (d) => Number(d.seed.split('/').at(-1));

test('automatic galleries find the rare families absent from the first 256 seeds', () => {
  // Both pools used to fill the last slot with a repeat. The extra seed
  // must reproduce the selected family without an explicit engine option.
  for (const [options, missing] of [
    [{ seed: 'variety/920' }, 'assembly'],
    [{ seed: 'variety/3434', spread: 0.4 }, 'growth'],
  ]) {
    const config = { version: 11, ...options };
    const allowed = names.filter((name) => options.spread === undefined || engines[name].controls);
    const result = gallery(config, allowed.length);
    assert.equal(result.length, allowed.length);
    assert.deepEqual(new Set(result.map((d) => d.engine)), new Set(allowed));
    assert.ok(ordinal(result.find((d) => d.engine === missing)) > 256);
    for (const d of result) {
      assert.equal(d.scene.rows, 1);
      assert.deepEqual(recipe(d), recipe(createDesign({ ...config, seed: d.seed })));
      assert.ok(ordinal(d) <= (d.engine === missing ? 4096 : 256));
    }
    const other = gallery({ ...config, glyphs: 'ascii', background: 'light' }, allowed.length);
    assert.deepEqual(other.map((d) => d.seed), result.map((d) => d.seed));
  }
});

test('quality selection leaves enough independent seeds for a second complete round', () => {
  const result = gallery({ version: 11, seed: 'variety/285' }, names.length * 2);
  assert.equal(new Set(result.map((d) => d.seed)).size, names.length * 2);
  for (const start of [0, names.length]) {
    assert.deepEqual(new Set(result.slice(start, start + names.length).map((d) => d.engine)), new Set(names));
  }
  // Only one skyline was present in the original 256 candidates.
  assert.ok(result.some((d) => d.engine === 'skyline' && ordinal(d) > 256));
});

test('an explicit family and a height with just one eligible family use only their own shortlist', () => {
  for (const options of [{ engine: 'ticket' }, { height: 9, connectivity: 0 }]) {
    const config = { version: 11, seed: 'x'.repeat(256), ...options };
    const group = gallery(config, 3);
    assert.equal(group.length, 3);
    for (const d of group) {
      assert.equal(d.engine, options.engine ?? 'assembly');
      assert.equal(d.seed.length, 256);
      assert.ok(ordinal(d) <= 24);
      assert.deepEqual(recipe(d), recipe(createDesign({ ...config, seed: d.seed })));
    }
  }
});

test('older mixed galleries retain their seed order, including automatic tall choices', () => {
  for (const [version, expected] of [
    [8, [7, 127, 14, 39, 31, 16, 52, 47, 69]],
    [10, [145, 177, 45, 72, 64, 41, 48, 47, 18, 96, 67, 159, 19]],
  ]) {
    const shown = gallery({ version, seed: 'fixture' }, expected.length);
    assert.deepEqual(shown.map(ordinal), expected);
  }
});
