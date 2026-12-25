import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createDesign, fromRecipe, recipe } from '../src/design.js';
import { compile } from '../src/compile.js';

// Captured from 0477b79. Start with the seed so the fixture also guards the
// original sampling streams, then replay the saved recipe before exporting.
const hash = (value) => createHash('sha256').update(value).digest('hex');
test('version-8 scenes and zsh stay byte-identical across all engines and glyph modes', () => {
  const cases = JSON.parse(readFileSync(new URL('./fixtures/v8-baseline.json', import.meta.url)));
  for (const { options, source, composition } of cases) {
    const design = fromRecipe(recipe(createDesign(options)));
    const { scene, cursor, rightPrompt, program } = design;
    assert.equal(hash(compile(design)), source, options.seed);
    assert.equal(hash(JSON.stringify({ scene, cursor, rightPrompt, program })), composition, options.seed);
  }
});
