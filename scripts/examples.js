import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createDesign, fromRecipe, recipe } from '../src/design.js';
import { compile } from '../src/compile.js';

// Saved recipes are compatibility specimens, including sampled colors and
// controls. Recompile them without resampling their historical appearance.
const saved = ['relations', 'relations-inline', 'relations-light', 'relations-capsule', 'live-network', 'asymmetric-caps', 'shared-network', 'shared-assembly', 'evolving-art',
  'textured-pill', 'line-meander', 'gradient-bed', 'bounded-network', 'clock', 'leaf', 'folds', 'dusk', 'daylight', 'horizon', 'contours', 'automaton-runs',
  'midnight', 'city', 'braid', 'ribbon', 'developer'];
const examples = saved.map((name) => [name, fromRecipe(JSON.parse(readFileSync(new URL(`../examples/${name}.json`, import.meta.url), 'utf8')))]);
examples.push(
  ['garden', createDesign({ engine: 'garden', seed: 'silks/13', widgets: 'status,clock' })],
  ['prism', createDesign({ engine: 'prism', seed: 'silks/22' })],
  ['tide', createDesign({ engine: 'tide', seed: 'silks/19', widgets: 'status,git' })],
  ['transit', createDesign({ engine: 'transit', seed: 'silks/16', widgets: 'status,clock12' })],
  ['ticket', createDesign({ engine: 'ticket', seed: 'design/12' })],
  ['workbench', createDesign({ engine: 'ticket', seed: 'dusk/12', widgets: 'workbench', user: false, pathDepth: 1 })],
  ['paper', createDesign({ engine: 'surface', seed: 'design/23', widgets: 'status,date,clock' })],
);
mkdirSync(new URL('../examples/', import.meta.url), { recursive: true });
for (const [name, design] of examples) {
  writeFileSync(new URL(`../examples/${name}.json`, import.meta.url), JSON.stringify(recipe(design), null, 2) + '\n');
  writeFileSync(new URL(`../examples/${name}.zsh`, import.meta.url), compile(design));
}
