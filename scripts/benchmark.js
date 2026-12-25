// Compare warm prompt expansion with the same controls and shell fixtures.
// Keep timings out of CI assertions. Filesystems and zsh builds vary widely.
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDesign } from '../src/design.js';
import { bench } from '../src/diagnostics.js';

const root = mkdtempSync(join(tmpdir(), 'promptly-bench-'));
const deep = root + '/src'.repeat(32);
const median = (values) => values.sort((a, b) => a - b)[1];
try {
  mkdirSync(join(root, '.git'));
  mkdirSync(deep, { recursive: true });
  writeFileSync(join(root, '.git/HEAD'), 'ref: refs/heads/main\n');
  writeFileSync(join(root, '.node-version'), '22.13.1\n');
  console.log('Median µs per expansion in zsh including hooks, 3 × 500 iterations at 80 columns');
  const results = [];
  for (const cwd of [root, deep]) {
    for (const widgets of ['essentials', 'status,git', 'dev', 'workbench']) {
      const runs = { 10: [], 11: [] };
      for (const version of [10, 11, 11, 10, 10, 11]) {
        if (version === 10 && widgets === 'workbench') continue;
        const design = createDesign({ version, seed: 'atelier/33', engine: 'ribbon', pathDepth: 1, user: false, widgets });
        runs[version].push(bench(design, { cwd, width: 80, iterations: 500 }).medianUs);
      }
      results.push({ folder: cwd === root ? 'root' : '32 deep', widgets, v10: median(runs[10]) ?? '—', v11: median(runs[11]) });
    }
  }
  console.table(results);
} finally {
  rmSync(root, { recursive: true, force: true });
}
