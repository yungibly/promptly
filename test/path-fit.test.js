import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDesign } from '../src/design.js';
import { engineNames } from '../src/engines.js';
import { previewBatch } from '../src/preview.js';

function folder(t, ...parts) {
  const root = mkdtempSync(join(tmpdir(), 'promptly-path-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const cwd = join(root, 'a parent directory far too long for the prompt', ...parts);
  mkdirSync(cwd, { recursive: true });
  return cwd;
}

// Bound the size of each zsh program while sharing a shell across designs.
// Adjacent widths exercise the same installed export on resize.
function checkPaths(cwd, designs, widths, expected) {
  for (let start = 0; start < designs.length; start += 16) {
    const requests = designs.slice(start, start + 16).flatMap((design) =>
      widths.map((width) => ({ design, width, color: false, command: 'echo ok' })));
    const frames = previewBatch(requests, { cwd, shell: 'zsh' });
    for (const [i, { text, cursor }] of frames.entries()) {
      const { design, width } = requests[i];
      const path = expected(design);
      const description = `${design.seed} ${design.engine} at ${width} columns • ${JSON.stringify(text)}`;
      assert.ok(text.includes(path) && !text.includes('/' + path), description);
      assert.match(text, /^[^\n]*\S echo ok\n$/, description);
      assert.ok(cursor <= width - 11, description);
      if (width === 80) {
        assert.ok(cursor <= (design.label ? 47 : 40), description);
        if (design.label) assert.ok(text.includes(design.label), description);
      }
    }
  }
}

test('500 one-row rolls keep Documents whole in a 40-column split across all families', (t) => {
  const designs = Array.from({ length: 500 }, (_, i) => createDesign({ seed: `slot-machine/${i}` }));
  assert.deepEqual(new Set(designs.map((d) => d.engine)), new Set(engineNames()));
  checkPaths(folder(t, 'Documents'), designs, [40], () => 'Documents');
});

test('slot-machine/2 preserves the folder and failure cue as the pane shrinks and grows', (t) => {
  const design = createDesign({ seed: 'slot-machine/2' });
  const widths = [80, 47, 40, 34, 28, 40, 80];
  const frames = previewBatch(widths.map((width) => ({ design, width, status: 42, color: false })), {
    cwd: folder(t, 'Documents'), shell: 'zsh',
  });
  for (const [i, frame] of frames.entries()) {
    assert.match(frame.text, /Documents/);
    assert.doesNotMatch(frame.text, /\/Documents/);
    assert.ok(frame.cursor <= widths[i] - 11);
    if (widths[i] < 48) assert.match(frame.text, /! \n$/);
    else assert.match(frame.text, /! +exit 42\n$/);
  }
  assert.deepEqual(frames[0], frames.at(-1));
  assert.deepEqual(frames[2], frames.at(-2));
});

test('labels, optional usernames and wide folder names respect the input budget on resize', (t) => {
  const options = [
    { user: true }, { user: false },
    { user: true, label: '12345678901234567890', pathDepth: 1 },
    { user: false, label: 'Studio', pathDepth: 2 },
  ];
  const designs = engineNames().flatMap((engine) => options.map((opts) =>
    createDesign({ seed: 'slot-machine/2', engine, ...opts })));
  for (const name of ['Documents', '界面e\u0301計画']) {
    checkPaths(folder(t, name), designs, [28, 34, 37, 40, 47, 80], () => name);
  }
  checkPaths(folder(t, 'DevelopmentTools'), designs.filter((d) => !d.label), [40, 80], () => 'DevelopmentTools');
});

test('an explicit second path component survives when both names fit', (t) => {
  const designs = engineNames().flatMap((engine) => [1, 2].map((pathDepth) =>
    createDesign({ seed: 'slot-machine/2', engine, user: false, pathDepth })));
  checkPaths(folder(t, 'Code', 'Documents'), designs, [40, 80], (design) =>
    design.pathDepth === 2 ? 'Code/Documents' : 'Documents');
});
