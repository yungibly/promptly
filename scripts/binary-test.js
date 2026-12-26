// Exercise the distribution artifact away from the source tree, with no runtime
// executable on PATH and with local config files that must never be autoloaded.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { engineNames } from '../src/engines.js';
import { createDesign, recipe } from '../src/design.js';
import { compile } from '../src/compile.js';
import { compileBash } from '../src/bash.js';
import { createExplorerState, explorerAction, explorerFragments } from '../src/exploration.js';
import packageInfo from '../package.json' with { type: 'json' };

const directory = mkdtempSync(join(tmpdir(), 'promptly-binary-'));
const binary = join(directory, 'promptly');
const environment = { ...process.env, SHELL: '/bin/zsh' };
delete environment.NO_COLOR;
delete environment.BUN_OPTIONS;
delete environment.BUN_BE_BUN;
function run(args, env = environment) {
  const result = spawnSync(binary, args, { cwd: directory, env, encoding: 'utf8', timeout: 15000, maxBuffer: 4 * 1024 * 1024 });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  return result;
}
try {
  copyFileSync(resolve(process.argv[2] ?? 'dist/promptly'), binary);
  chmodSync(binary, 0o755);
  writeFileSync(join(directory, '.env'), 'NO_COLOR=1\n');
  writeFileSync(join(directory, 'bunfig.toml'), 'preload = ["./unexpected.js"]\n');
  writeFileSync(join(directory, 'unexpected.js'), 'throw new Error("Local preload was executed");\n');
  assert.equal(run(['--version']).stdout, `promptly ${packageInfo.version}\n`);
  const random = run([], { ...environment, PATH: '/no-external-runtime' });
  assert.equal(random.stderr, '');
  assert.match(random.stdout, /# Promptly/);
  let checks = 3;
  for (const engine of engineNames()) {
    const args = ['--seed', 'standalone', '--engine', engine, '--complexity', '8', '--label', 'finn'];
    const emitted = run(args, { ...environment, PATH: '/no-external-runtime' });
    assert.equal(emitted.stderr, '');
    assert.equal(emitted.stdout, compile(createDesign({ seed: 'standalone', engine, complexity: 8, label: 'finn' })));
    const source = join(directory, 'prompt.zsh');
    writeFileSync(source, emitted.stdout);
    const rendered = spawnSync('/bin/zsh', ['-f', '-c', 'COLUMNS=80; source "$1"; print -rP -- "$PROMPT"; promptly_off', 'zsh', source], {
      cwd: directory, encoding: 'utf8', timeout: 15000, env: { ...environment, PATH: '/no-external-runtime' },
    });
    assert.equal(rendered.status, 0, rendered.stderr);
    assert.equal(rendered.stderr, '');
    assert.ok(rendered.stdout.includes('finn'));
    const displayed = run(['--preview', ...args, '--width', '100']);
    assert.match(displayed.stdout, /\x1b\[/, 'local .env must not turn off preview colors');
    checks += 6;
  }
  const failure = run(['preview', '--seed', 'clock', '--clock', '--status', '42', '--width', '90'], { ...environment, NO_COLOR: '1' });
  assert.match(failure.stdout, /! +exit 42  \d{2}:\d{2}/);
  checks++;
  // Unicode previews need UTF-8. The explicit ASCII fallback must also work
  // in byte-oriented environments, including Homebrew's test sandbox.
  const ascii = run(['--seed', 'homebrew', '--engine', 'prompt', '--label', 'brew', '--glyphs', 'ascii']);
  const portable = spawnSync('/bin/zsh', ['-f'], {
    input: `COLUMNS=80\n${ascii.stdout}\nprint -rP -- "$PROMPT"\npromptly_off\n`,
    encoding: 'utf8', timeout: 15000,
    env: { ...environment, PATH: '/no-external-runtime', LC_ALL: 'C', LANG: 'C' },
  });
  assert.equal(portable.status, 0, portable.stderr);
  assert.equal(portable.stderr, '');
  assert.match(portable.stdout, /brew/);
  assert.match(portable.stdout, /^[\x00-\x7f]*$/);
  checks += 4;

  const isolated = { ...environment, PATH: '/no-external-runtime' };
  for (const [shell, render] of [['zsh', compile], ['bash', compileBash]]) {
    // Keep the shell alive as the direct parent, with a conflicting login shell.
    const options = shell === 'bash' ? ['--noprofile', '--norc'] : ['-f'];
    const detected = spawnSync(shell, [...options, '-c', 'PATH=/no-external-runtime ./promptly --seed parent; exit $?'], {
      cwd: directory, encoding: 'utf8', timeout: 15000,
      env: { HOME: directory, PATH: process.env.PATH, SHELL: shell === 'bash' ? '/bin/zsh' : '/bin/bash' },
    });
    assert.ifError(detected.error);
    assert.equal(detected.status, 0, detected.stderr);
    assert.equal(detected.stderr, '');
    assert.equal(detected.stdout, render(createDesign({ seed: 'parent' })));

    const file = `saved prompt.${shell}`;
    const path = join(directory, file);
    writeFileSync(path, detected.stdout);
    const updated = render(createDesign({ seed: 'replacement' }));
    assert.equal(run(['export', '--seed', 'replacement', '--force', '--out', file], isolated).stdout, '');
    assert.equal(readFileSync(path, 'utf8'), updated);
    for (const expected of [detected.stdout, updated]) {
      assert.equal(run(['restore', file], isolated).stdout, '');
      assert.equal(readFileSync(path, 'utf8'), expected);
    }
    checks += 9;
  }

  // Saved component seeds need to survive bundling and filesystem relocation,
  // including values different from the root seed. No source modules or JS
  // runtime are available to the copied executable in this working directory.
  const dev = run(['--seed', 'studio', '--widgets', 'dev', '--short'], isolated);
  assert.equal(dev.stdout, compile(createDesign({ seed: 'studio', user: false, pathDepth: 1, widgets: 'dev' })));
  writeFileSync(join(directory, 'studio.zsh'), dev.stdout);
  assert.equal(run(['--from', 'studio.zsh'], isolated).stdout, dev.stdout);
  assert.match(run(['doctor']).stdout, /Native preview, failure feedback and undo passed/);
  checks += 3;
  const bash = run(['--from', 'studio.zsh', '--shell', 'bash', '--stash'], isolated);
  assert.equal(bash.stdout, compileBash(createDesign({ seed: 'studio', user: false, pathDepth: 1,
    widgets: ['status', 'git', 'duration', 'venv', 'jobs', 'stash'] })));
  writeFileSync(join(directory, 'studio.bash'), bash.stdout);
  assert.equal(run(['--from', 'studio.bash'], isolated).stdout, bash.stdout);
  assert.match(run(['doctor', '--shell', 'bash']).stdout, /Native preview, failure feedback and undo passed/);
  const compact = JSON.parse(run(['fit', '--from', 'studio.bash', '--status', '42', '--json']).stdout);
  assert.ok(compact.every((row) => row.right === 0 && row.input >= 10 && row.text.includes('! ')));
  checks += 4;
  const options = ['--seed', 'station', '--engine', 'transit', '--widgets', 'workbench', '--clock'];
  const frames = JSON.parse(run(['fit', ...options, '--status', '42', '--json']).stdout);
  assert.deepEqual(frames.map((frame) => frame.columns), [40, 60, 80, 120]);
  assert.match(frames.at(-1).text, /! +exit 42  \d\d:\d\d/);
  const timing = JSON.parse(run(['bench', ...options, '--iterations', '20', '--json']).stdout);
  assert.equal(timing.batchesUs.length, 5);
  assert.ok(timing.widgets.includes('pipeline'));
  checks += 4;
  for (const engine of ['surface', 'prompt', 'network', 'assembly']) {
    const design = createDesign({ version: 7, engine, seed: `packaged-recipe/${engine}`, label: 'finn',
      complexity: 8, height: engine === 'network' ? 4 : 3,
      artSeed: `art/${engine}`, layoutSeed: `layout/${engine}`, roleSeed: `roles/${engine}`,
      motifSeed: `motif/${engine}`, interactionSeed: `interactions/${engine}`, ornamentSeed: `detail/${engine}` });
    const saved = recipe(design), file = `${engine} component recipe.json`;
    writeFileSync(join(directory, file), JSON.stringify(saved));
    const inspected = run(['inspect', '--from', file], isolated);
    assert.equal(inspected.stderr, '');
    assert.deepEqual(JSON.parse(inspected.stdout), saved);
    const replayed = run(['--from', file], isolated);
    assert.equal(replayed.stderr, '');
    assert.equal(replayed.stdout, compile(design));
    checks += 4;
  }

  // Exercise a recipe produced by a real local pin/reroll, with a mixture of
  // retained and regenerated piece seeds, rather than only an untouched design.
  const initial = createDesign({ version: 7, engine: 'assembly', seed: 'packaged-pinned', height: 6,
    fragments: 6, spread: 1, connectivity: 1, complexity: 8 });
  const [fragment] = explorerFragments(initial);
  let state = explorerAction(createExplorerState({ design: initial }), { type: 'pin', target: 'fragment', id: fragment.id });
  state = explorerAction(state, { type: 'pin', target: 'colors' });
  state = explorerAction(state, { type: 'reroll', seed: 'packaged-new-neighbors' });
  const pinned = recipe(state.current), previous = recipe(initial);
  assert.equal(pinned.fragmentSeeds[fragment.id], previous.fragmentSeeds[fragment.id]);
  assert.ok(Object.entries(pinned.fragmentSeeds).some(([id, seed]) => id !== fragment.id && seed !== previous.fragmentSeeds[id]));
  writeFileSync(join(directory, 'pinned fragment recipe.json'), JSON.stringify(pinned));
  const pinnedSource = run(['--from', 'pinned fragment recipe.json'], isolated);
  assert.equal(pinnedSource.stderr, '');
  assert.equal(pinnedSource.stdout, compile(state.current));
  const pinnedRecipe = run(['inspect', '--from', 'pinned fragment recipe.json'], isolated);
  assert.equal(pinnedRecipe.stderr, '');
  assert.deepEqual(JSON.parse(pinnedRecipe.stdout), pinned);
  checks += 6;

  // The TUI is dynamically imported. This clean rejection proves that its
  // modules were bundled, without pretending a piped process is a terminal.
  const explore = spawnSync(binary, ['explore', '--seed', 'packaged-explorer'], {
    cwd: directory, env: isolated, encoding: 'utf8', timeout: 15000, maxBuffer: 1024 * 1024,
  });
  assert.ifError(explore.error);
  assert.equal(explore.status, 1);
  assert.equal(explore.stdout, '');
  assert.equal(explore.stderr, 'promptly: Explore needs an interactive terminal on stdin and stderr. Use promptly export for scripts.\n');
  checks += 3;
  console.log(`PASS ${checks} standalone checks: isolated binary, shell detection, restore/redo, all engines, empty PATH, source/preview, config isolation, v7 recipe replay, pinned fragments, and bundled explorer`);
} finally { rmSync(directory, { recursive: true, force: true }); }
