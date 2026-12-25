import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createDesign, fromRecipe, recipe } from '../src/design.js';
import { compile } from '../src/compile.js';

// Captured from 0477b79 (v8), 0675561 (v9) and a2becfb (v10). Start with the seed so the fixture also guards the
// original sampling streams, then replay the saved recipe before exporting.
const hash = (value) => createHash('sha256').update(value).digest('hex');
for (const version of [8, 9, 10]) test(`version-${version} scenes and zsh stay byte-identical across all engines and glyph modes`, () => {
  const cases = JSON.parse(readFileSync(new URL(`./fixtures/v${version}-baseline.json`, import.meta.url)));
  for (const { options, source, composition } of cases) {
    const design = fromRecipe(recipe(createDesign(options)));
    const { scene, cursor, rightPrompt, program } = design;
    assert.equal(hash(compile(design)), source, options.seed);
    assert.equal(hash(JSON.stringify({ scene, cursor, rightPrompt, program })), composition, options.seed);
  }
});
