import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { stripVTControlCharacters } from 'node:util';
import { createDesign, recipe } from '../src/design.js';
import { compile } from '../src/compile.js';
import { Scene, left, right } from '../src/scene.js';
import { measure } from '../src/measure.js';
import { quality, curate } from '../src/quality.js';
import { gallery, signature } from '../src/gallery.js';
import { engines } from '../src/engines.js';

function specimen(scene, marker = 0) {
  scene.text(scene.rows - 1, left(marker), '›', 4);
  return { glyphs: 'unicode', scene, cursor: marker + 2 };
}

function firstLine(source, profile) {
  // Feed both directory escapes the same synthetic width. The profile
  // measures the original composition, so don't let the test runner's
  // own checkout name select the alternative for oversized folders.
  const shell = source.replaceAll('%n%>>', 'u'.repeat(profile.username) + '%>>')
    .replaceAll(/%1?~%<</g, 'd'.repeat(profile.directory) + '%<<');
  const input = 'COLUMNS=80\ncd /\n' + shell + '\nprint -rnP -- "$PROMPT"\n';
  const result = spawnSync('zsh', ['-f'], { encoding: 'utf8', input });
  assert.equal(result.status, 0, result.stderr);
  return [...stripVTControlCharacters(result.stdout).split('\n')[0]];
}

test('live measurements follow zsh truncation, compound flow, painted spaces and pad phase', () => {
  const bg = { fg: 2, bg: 6 };
  const scene = new Scene(2).live(0, left(1), 38, [
    { text: '(' }, { role: 'username', width: 7, ink: bg }, { text: ' in ' },
    { role: 'directory', width: 19 }, { text: ') ' },
  ], { text: '░ ▓ ', ink: [0, bg, 2, 0] }).text(0, left(40), '◆');
  const design = { ...createDesign({ engine: 'prompt', seed: 'measure', height: 2 }), ...specimen(scene) };
  const source = compile(design);
  for (const { profile, fields, glyphs, grid, roleGrid } of measure(design)) {
    const actual = firstLine(source, profile);
    const expected = glyphs[0].slice(0, actual.length);
    for (const { start, end } of fields) {
      assert.ok(roleGrid[0].slice(start, end).every(Boolean));
      expected.splice(start, end - start, ...actual.slice(start, end));
    }
    assert.deepEqual(actual, expected, profile.name);
    const end = fields[1].end + 2;
    for (let x = end; x < 39; x++) assert.equal(grid[0][x], [1, 3, 1, 0][(x - 1) % 4]);
    assert.equal(roleGrid[0][end], false);
  }
  const report = quality(design);
  assert.equal(report.metrics.textlike, 0, 'the word joining two values is intentional');
  assert.deepEqual(report.samples.map((s) => s.visible.directory), [1, 15, 19]);
  assert.deepEqual(report.samples.map((s) => s.visible.username), [4, 6, 7]);
  assert.deepEqual(JSON.parse(JSON.stringify(report)), report);
});

test('identical reservations expose different spacing, repetition and shape as paths change', () => {
  const make = (text) => specimen(new Scene(1).live(0, left(), 26,
    [{ role: 'directory', width: 24 }, { text: ' ' }], { text }), 27);
  const blank = make(' '), rule = make('─'), ridge = make('▁▃▂▆▇▅');
  const a = quality(blank), b = quality(rule), c = quality(ridge);
  assert.ok(a.samples[0].gapCells > 20);
  assert.equal(a.samples[2].gapCells, 3);
  assert.ok(b.metrics.filler > c.metrics.filler);
  assert.ok(c.score > b.score && b.score > a.score);
  assert.notDeepEqual(signature(blank), signature(rule));
  assert.notDeepEqual(signature(rule), signature(ridge));

  // The same blank pad can be a fine line ending or an intentional gutter.
  const quiet = new Scene(2).slot(0, left(), 'directory', 26).slot(0, right(-10), 'username', 10);
  assert.equal(quality(specimen(quiet)).metrics.spacing, 0);
});

test('the one-row cursor and trailing miniature move by exactly the cells released in zsh', () => {
  const scene = new Scene(1).live(0, left(), 28, [
    { role: 'username', width: 8 }, { text: ' · ' }, { role: 'directory', width: 17 },
  ], { flow: true }).text(0, left(29), '▃▅▇▂');
  const design = { ...createDesign({ seed: 'moving-input', engine: 'prompt' }), ...specimen(scene, 34) };
  const source = compile(design);
  for (const { cursor, profile, pads, glyphs } of measure(design)) {
    const line = firstLine(source, profile);
    assert.equal(cursor, line.length, profile.name);
    assert.equal(glyphs[0].slice(cursor - 8, cursor).join(''), ' ▃▅▇▂ › ');
    assert.deepEqual(pads, []);
  }
  assert.deepEqual(quality(design).samples.map((sample) => sample.commandCells), [63, 47, 43]);
});

test('input space reported for each path length agrees with zsh in all nine families', () => {
  for (const engine of Object.keys(engines)) {
    const design = createDesign({ engine, seed: 'measured/' + engine });
    const source = compile(design);
    for (const sample of quality(design).samples) {
      const line = firstLine(source, sample);
      assert.equal(sample.commandCells, 79 - line.length, engine + '/' + sample.profile);
    }
  }
});

test('one-row galleries compare subcell shapes and include every family before repeating', () => {
  const tiles = (pattern) => specimen(new Scene(1).text(0, left(), pattern).slot(0, left(6), 'username', 8), 15);
  assert.notDeepEqual(signature(tiles('▞▚▞▚')), signature(tiles('▚▞▚▞')));
  assert.notDeepEqual(signature(tiles('⠉⠉⣀⣀')), signature(tiles('⣀⣀⠉⠉')));
  assert.notDeepEqual(signature(tiles('────')), signature(tiles('┄┄┄┄')));
  assert.notDeepEqual(signature(tiles('◇──◇')), signature(tiles('·──·')));
  const options = { seed: 'one-row-gallery' };
  const families = Object.keys(engines).length;
  const designs = gallery(options, families * 2);
  assert.ok(designs.every((d) => d.height === 1 && d.scene.rows === 1));
  assert.equal(new Set(designs.map((d) => JSON.stringify(signature(d)))).size, designs.length);
  for (const offset of [0, families]) assert.deepEqual(new Set(designs.slice(offset, offset + families).map((d) => d.engine)), new Set(Object.keys(engines)));
  assert.deepEqual(gallery({ ...options, glyphs: 'ascii', background: 'light' }, families * 2).map((d) => d.seed), designs.map((d) => d.seed));
});

test('clean command entry and joined strokes beat blocked input, indentation and holes', () => {
  const line = (text, x = 0) => specimen(new Scene(2).text(0, left(), text), x);
  const clean = quality(line('╭────╮'));
  assert.ok(clean.score > quality(line('╭─  ─╮', 47)).score);
  const broken = quality(line('╭─ ──╮'));
  assert.ok(broken.metrics.broken > 0);
  assert.ok(clean.score > broken.score);
  const collision = line('╭────╮');
  collision.scene.text(1, left(1), ']');
  assert.ok(quality(collision).metrics.blocked > 0);
  assert.ok(clean.score > quality(collision).score);
});

test('a balanced silhouette beats a flat repeated strip with the same footprint', () => {
  const strip = (text) => specimen(new Scene(2).text(0, left(), text).slot(0, left(13), 'directory', 22));
  const peaks = strip('▂▃▅▇▆▃▂▄▅▇▅▃'), flat = strip('▄'.repeat(12));
  assert.ok(quality(peaks).score > quality(flat).score);
  assert.notDeepEqual(signature(peaks), signature(flat));
  assert.notDeepEqual(signature(strip('⠁'.repeat(12))), signature(strip('⣿'.repeat(12))));
});

test('the preferred amount of decoration respects the requested visual weight', () => {
  const score = (weight, pattern) => {
    const start = pattern.length + 1;
    const scene = new Scene(1).text(0, left(), pattern)
      .live(0, left(start), 20, [{ role: 'directory', width: 20 }], { flow: true });
    return quality({ ...specimen(scene, start + 21), weight }).score;
  };
  assert.ok(score(0.05, '▃▄▆') > score(0.05, '▅▆█▇▅'));
  assert.ok(score(0.95, '▃▄▆') < score(0.95, '▅▆█▇▅'));
});

test('fresh curation draws a full pool of reproducible candidates with the first footprint', () => {
  const seeds = Array.from({ length: 6 }, (_, i) => 'footprint/' + i);
  seeds[1] = seeds[0];
  for (const options of [{}, { height: 1, weight: 0.4 }, { engine: 'assembly', complexity: 8, spread: 0.5 }]) {
    const drawn = [];
    const chosen = curate((seed) => {
      const d = createDesign({ ...options, seed });
      drawn.push(d);
      return d;
    }, seeds, options);
    assert.equal(new Set(drawn.map((d) => d.seed)).size, seeds.length);
    assert.equal(drawn[0].seed, seeds[0]);
    assert.ok(drawn.every((d) => d.engine === drawn[0].engine && d.height === drawn[0].height));
    const best = Math.max(...drawn.map((d) => quality(d).score));
    assert.equal(chosen, drawn.find((d) => quality(d).score >= best - 0.008));
    assert.deepEqual(recipe(chosen), recipe(createDesign({ ...options, seed: chosen.seed })));
  }
});

test('color, background and fallback leave scoring and shape unchanged in every family', () => {
  for (const engine of Object.keys(engines)) {
    const options = { engine, seed: 'measured/' + engine };
    const original = createDesign(options);
    const changed = createDesign({ ...options, background: 'light', glyphs: 'ascii', palette: 'paper' });
    assert.deepEqual(quality(changed), quality(original), engine);
    assert.deepEqual(signature(changed), signature(original), engine);
  }
});

test('a gallery from a recipe releases pinned artwork while preserving its controls', () => {
  const original = recipe(createDesign({ seed: 'saved-gallery', engine: 'assembly', height: 3, complexity: 9 }));
  const designs = gallery(original, 5);
  assert.equal(new Set(designs.map((d) => JSON.stringify(signature(d)))).size, 5);
  for (const design of designs) {
    assert.equal(design.engine, original.engine);
    assert.equal(design.height, original.height);
    assert.equal(design.complexity, original.complexity);
    assert.equal(design.layoutSeed, design.seed);
    assert.deepEqual(design.colors, original.colors);
  }
});
