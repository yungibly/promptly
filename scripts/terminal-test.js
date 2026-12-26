// Real terminal tests, opt-in: requires the official microsoft/tui-test binary.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { userInfo } from 'node:os';
import { engineNames } from '../src/engines.js';
import { createDesign, fromRecipe, recipe } from '../src/design.js';
import { compile, quoteZsh } from '../src/compile.js';
import { preview, previewFrame } from '../src/preview.js';
import { gallery, signature } from '../src/gallery.js';
import { compile as legacy } from '../test/fixtures/legacy-compile.js';
import { testExplorer } from './explorer-terminal.js';
import { testV7 } from './v7-terminal.js';
import { testHugging } from './hugging-terminal.js';

const binary = resolve(process.env.TUI_TEST_BIN || '.tools/tui-test');
const root = resolve('.');
const output = resolve('artifacts/terminal');
const session = `promptly-test-${process.pid}`;
mkdirSync(`${output}/zdot`, { recursive: true });
// Startup files keep distribution zsh (e.g. Ubuntu) from launching its
// interactive new-user wizard. Skipping global rc files keeps the shell
// identical across macOS and Linux, so bind the one terminal key the checks
// use that zsh does not bind by default.
writeFileSync(`${output}/zdot/.zshenv`, 'unsetopt GLOBAL_RCS\n');
writeFileSync(`${output}/zdot/.zshrc`, "bindkey -e\nbindkey '^[[3~' delete-char\n");

function tui(...args) {
  const result = spawnSync(binary, ['--session', session, ...args], { encoding: 'utf8', timeout: 15000, maxBuffer: 16 * 1024 * 1024 });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, `${args.join(' ')}\n${result.stderr}\n${result.stdout}`);
  return result.stdout;
}
const state = () => JSON.parse(tui('state', '--json')).data;
const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
// `wait idle` only means nothing repainted recently; zsh can still be about to
// run the line (e.g. `source …; clear`). Also require a briefly quiet screen.
const settle = () => {
  tui('wait', 'idle');
  let before = tui('text');
  for (let i = 0; i < 40; i++) {
    pause(150);
    const after = tui('text');
    if (after === before) return;
    before = after;
  }
};
const press = (...keys) => { tui('key', 'press', ...keys); settle(); };
const submit = (command) => { tui('submit', command); settle(); };
const snapshot = (name) => {
  tui('screenshot', `${output}/${name}.png`);
  writeFileSync(`${output}/${name}.json`, JSON.stringify(state(), null, 2) + '\n');
};
const cells = (x, y, width, height = 1) => JSON.parse(tui('cells', String(x), String(y), String(width), String(height), '--json')).data.cells;
const fitRows = () => { const current = state(); tui('resize', String(current.cols), String(Math.max(24, current.cursor.y + 3))); settle(); };
const normalize = (text) => text.split('\n').map((line) => line.trimEnd()).join('\n').trimEnd();

let checks = 0;
function check(condition, message) {
  assert.ok(condition, message);
  checks++;
}

function eventually(predicate, message) {
  const deadline = Date.now() + 10000;
  do {
    if (predicate()) { checks++; return; }
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25);
  } while (Date.now() < deadline);
  assert.fail(message);
}

try {
  // npm injects EDITOR=vi. Choose emacs before startup so zsh configures its
  // terminal keys in the map used by these Ctrl+E checks, only in this test shell.
  tui('open', '--shell', 'zsh', '--backend', 'ghostty', '--cols', '120', '--rows', '24',
    '--cwd', root, '--env', `ZDOTDIR=${output}/zdot`, '--env', 'EDITOR=emacs', '--env', 'VISUAL=emacs', '--config', resolve('tui-test.toml'), '--no-wait-ready');
  submit('unset NO_COLOR; PROMPT="before> "; RPROMPT=""; clear');
  const upgrade = createDesign({ version: 7, seed: 'upgrade', engine: 'prompt', info: false });
  writeFileSync(`${output}/legacy.zsh`, legacy(upgrade));
  writeFileSync(`${output}/upgrade.zsh`, compile(upgrade));
  submit(`source ${quoteZsh(`${output}/legacy.zsh`)}; print -r -- "LEGACY:\${+widgets[_promptly_redraw]}"`);
  check(state().text.includes('\nLEGACY:1\n'), 'legacy renderer did not register its redraw widget');
  submit(`source ${quoteZsh(`${output}/upgrade.zsh`)}; print -r -- "RETIRED:\${+widgets[_promptly_redraw]}:\${+functions[_promptly_expand]}"`);
  check(state().text.includes('\nRETIRED:0:0\n'), 'new export did not retire the legacy widget and expansion callback');
  submit(`typeset -ga precmd_functions; promptly_test_hook() { :; }; precmd_functions+=(promptly_test_hook); source ${quoteZsh(`${output}/upgrade.zsh`)}; source ${quoteZsh(`${output}/upgrade.zsh`)}; print -r -- "HOOKS:\${(j:,:)precmd_functions}"`);
  check(state().text.includes('\nHOOKS:promptly_test_hook\n'), 'sourcing twice changed another precmd hook');
  const saved = ['relations', 'asymmetric-caps', 'live-network', 'shared-network', 'shared-assembly', 'evolving-art'];
  for (const style of saved) {
    const design = createDesign(JSON.parse(readFileSync(`examples/${style}.json`, 'utf8')));
    submit(`source ${quoteZsh(resolve(`examples/${style}.zsh`))}; clear`);
    const first = state();
    check(first.cursor.x === design.cursor, `${style}: input cursor should be ${design.cursor}, got ${first.cursor.x}`);
    check(first.cursor.y === design.scene.rows - 1, `${style}: prompt must not wrap`);
    check(normalize(first.text) === normalize(preview(design, { width: 120, color: false })), `${style}: preview differs from actual prompt`);
    const painted = cells(0, 0, 120, design.scene.rows);
    check(new Set(painted.map((cell) => cell.fg).filter((fg) => fg !== 'default')).size >= 2, `${style}: missing palette colors`);
    snapshot(style);

    // Exercise actual ZLE editing, including mutation within the input line.
    tui('type', 'echo M0ON');
    press('Left', 'Left', 'Left', 'Delete');
    tui('type', 'O');
    press('Ctrl+E');
    check(state().cursor.x === design.cursor + 9, `${style}: editing cursor drifted (${state().cursor.x})`);
    press('Enter');
    check(state().text.includes('\nMOON\n'), `${style}: edited command was not executed correctly`);
    press('Ctrl+L');
    tui('type', `echo ${'x'.repeat(150)}`);
    settle();
    const wrapped = state();
    check(wrapped.cursor.y === design.scene.rows, `${style}: long input should wrap exactly once`);
    check(wrapped.cursor.x === (design.cursor + 155) % 120, `${style}: wrapped cursor drifted`);
    // RPROMPT belongs to zsh and should disappear when input reaches it.
    const inputRows = wrapped.text.split('\n').slice(design.scene.rows - 1);
    const input = inputRows[0].slice(design.cursor).trimEnd() + inputRows.slice(1).map((line) => line.trimEnd()).join('');
    check(input === `echo ${'x'.repeat(150)}`, `${style}: right ornament collided with long input`);
    press('Ctrl+C', 'Ctrl+L');
    console.log(`PASS ${style}: cells, colors, editing, wrapping, right-prompt clearance`);
  }

  const design = createDesign(JSON.parse(readFileSync('examples/shared-network.json', 'utf8')));
  submit(`source ${quoteZsh(resolve('examples/shared-network.zsh'))}; clear`);
  tui('type', 'echo preserved');
  for (const width of [80, 40, 27, 160, 120]) {
    tui('resize', String(width), '24');
    settle();
    const resized = state();
    const cursor = width < 28 ? 2 : width < 80 ? design.compact.cursor : design.cursor;
    check(resized.cursor.x === cursor + 14, `resize ${width}: input cursor drifted (${resized.cursor.x})`);
    check(resized.text.includes('echo preserved'), `resize ${width}: input was lost`);
    // Terminal reflow may leave previously printed multiline art in scrollback.
    // Ctrl+L asks zsh to repaint the active frame without touching the input.
    press('Ctrl+L');
    const expected = normalize(preview(design, { width, color: false, command: 'echo preserved' }));
    eventually(() => normalize(state().text) === expected, `resize ${width}: active frame differs from preview`);
    snapshot(`resize-${width}`);
  }
  press('Enter');
  check(state().text.includes('\npreserved\n'), 'command should survive repeated resize');
  press('Ctrl+L');
  submit('print "first');
  check(state().text.endsWith('\n...') && state().cursor.x === 4, 'continuation prompt missing');
  submit('second"');
  check(state().text.includes('\nfirst\nsecond\n'), 'multiline command failed');
  submit('false');
  submit('print -r -- "STATUS:$?"');
  check(state().text.includes('\nSTATUS:1\n'), 'prompt expansion changed the command exit status');
  submit('promptly_off; clear');
  check(state().text.trimEnd() === 'before>', 'original prompt was not restored');
  submit('print -r -- "WIDGET:${+widgets[_promptly_redraw]}"');
  check(state().text.includes('\nWIDGET:0\n'), 'disabled prompt left its widget registered');
  submit('print -r -- "HOOKS:${(j:,:)precmd_functions}"');
  check(state().text.includes('\nHOOKS:promptly_test_hook\n'), 'disabling removed another precmd hook');
  console.log('PASS live resize, continuation, exit status, and prompt restoration');

  const safe = createDesign({ seed: 'portable', glyphs: 'ascii', complexity: 8 });
  writeFileSync(`${output}/ascii.zsh`, compile(safe));
  submit(`source ${quoteZsh(`${output}/ascii.zsh`)}; clear`);
  check(/^[\x20-\x7e\n]*$/.test(state().text), 'ASCII prompt leaked Unicode');
  snapshot('ascii');
  const specimens = gallery({ seed: 'possibility', complexity: 8 }, engineNames().length);
  check(new Set(specimens.map((specimen) => specimen.engine)).size === specimens.length, 'mixed gallery repeated a family before showing the others');
  for (const [i, specimen] of specimens.entries()) {
    const { cursor } = previewFrame(specimen, { width: 120 });
    const file = `${output}/specimen-${i + 1}.zsh`;
    writeFileSync(file, compile(specimen));
    submit(`source ${quoteZsh(file)}; clear`);
    check(state().cursor.x === cursor && state().cursor.y === specimen.scene.rows - 1, `${specimen.seed}: cursor drifted`);
    check(normalize(state().text) === normalize(preview(specimen, { width: 120, color: false })), `${specimen.seed}: preview differs from actual prompt`);
    snapshot(`specimen-${i + 1}`);
  }
  // Exercise a one-row prompt as an actual editable shell, including RPROMPT
  // clearance and long input. Gallery parity alone cannot establish this.
  const single = createDesign({ engine: 'prompt', seed: 'single-entry', height: 1, complexity: 10, label: 'finn' });
  const singleCursor = previewFrame(single, { width: 120 }).cursor;
  writeFileSync(`${output}/single.zsh`, compile(single));
  submit(`source ${quoteZsh(`${output}/single.zsh`)}; clear`);
  check(state().cursor.x === singleCursor && state().cursor.y === 0, 'single-row input anchor drifted');
  tui('type', `echo ${'x'.repeat(150)}`);
  settle();
  check(state().cursor.y === 1 && state().cursor.x === (singleCursor + 155) % 120, 'single-row wrapping drifted');
  press('Ctrl+C', 'Ctrl+L');
  submit('echo ready');
  check(state().text.includes('\nready\n'), 'single-row command failed');
  tui('type', 'echo next');
  snapshot('compact-in-use');
  press('Ctrl+C');
  console.log('PASS compact entry/editing plus mixed procedural families');

  const live = createDesign({ seed: 'spore', widgets: 'status,jobs,clock' });
  writeFileSync(`${output}/widgets.zsh`, compile(live));
  submit(`source ${quoteZsh(`${output}/widgets.zsh`)}; clear; (exit 42)`);
  const errorLine = state();
  check(errorLine.cursor.y === 0 && /! +exit 42  \d\d:\d\d/.test(errorLine.text), 'missing failure marker, status or clock');
  check(errorLine.cursor.x === previewFrame(live, { width: 120, status: 42 }).cursor, 'failure marker moved input');
  snapshot('widgets');
  tui('type', 'echo ' + 'x'.repeat(93)); settle();
  check(!state().text.includes('exit 42') && state().text.includes('! echo'), 'long input must displace right-side details');
  press('Ctrl+U');
  submit('true');
  const lastLine = () => state().text.trimEnd().split('\n').at(-1);
  check(!lastLine().includes('!') && /\d\d:\d\d$/.test(lastLine()), 'failure cue persisted after success');
  submit('sleep 30 &');
  check(lastLine().includes('1 job '), 'background job count missing');
  snapshot('widgets-jobs');
  submit('kill $!; wait $!; true');
  check(!lastLine().includes('job'), 'finished job count persisted');
  submit('clear; false');
  tui('type', 'echo ok'); settle();
  for (const width of [60, 40, 28, 18, 120]) {
    tui('resize', String(width), '24'); settle();
    const expected = previewFrame(live, { width, status: 1, command: 'echo ok', color: false });
    check(state().cursor.x === expected.cursor + 7, `inline resize ${width}: cursor drift`);
    // Reflow may keep a piece of the previous screen in scrollback.
    press('Ctrl+L');
    const now = state();
    check(now.cursor.y === 0, `inline resize ${width}: unexpected second row`);
    check(normalize(now.text).replace(/\d\d:\d\d$/, 'clock') === normalize(expected.text).replace(/\d\d:\d\d$/, 'clock'), `inline resize ${width}: unexpected feedback`);
    snapshot(`widgets-${width}`);
  }
  press('Enter');
  check(state().text.includes('\nok\n'), 'command lost on resize');
  const leaf = createDesign({ seed: 'leaf', user: false, pathDepth: 1, widgets: 'status,clock12' });
  writeFileSync(`${output}/directory-only.zsh`, compile(leaf));
  submit(`source ${quoteZsh(`${output}/directory-only.zsh`)}; clear`);
  const directoryOnly = previewFrame(leaf, { width: 120, color: false });
  check(state().cursor.x === directoryOnly.cursor && state().cursor.y === 0, 'directory-only cursor drift');
  check(state().text.includes('promptly') && !state().text.includes('/promptly'), 'directory-only path depth ignored');
  snapshot('directory-only');
  console.log('PASS status, clock, jobs, right-side clearance and single-row resize');

  const developer = quoteZsh(resolve('examples/developer.zsh'));
  const demo = resolve(output, 'demo');
  mkdirSync(resolve(demo, '.git'), { recursive: true });
  writeFileSync(resolve(demo, '.git/HEAD'), 'ref: refs/heads/main\n');
  submit(`cd ${quoteZsh(demo)}; export VIRTUAL_ENV=/tmp/studio; source ${developer}; source ${developer}; clear`);
  check(/git main  py studio/.test(lastLine()), 'missing Git branch or virtual environment');
  submit('sleep 2.1; false');
  eventually(() => /! +exit 1  git main  [2-9]s  py studio/.test(lastLine()), 'slow failure did not report elapsed time and exit status');
  snapshot('developer');
  submit('print -r -- "STATUS:$?"');
  check(state().text.includes('\nSTATUS:1\n') && !lastLine().includes('exit 1'), 'context hooks lost status or kept stale failure');
  writeFileSync(resolve(demo, '.node-version'), '22.13.1\n');
  writeFileSync(resolve(demo, '.git/MERGE_HEAD'), 'merge\n');
  const workbench = createDesign({ seed: 'platform', engine: 'transit', user: false, pathDepth: 1, widgets: 'workbench' });
  writeFileSync(resolve(output, 'workbench.zsh'), compile(workbench));
  submit(`source ${quoteZsh(resolve(output, 'workbench.zsh'))}; clear`);
  submit('false | true');
  check(/pipe 1\|0  git main  merge  node 22\.13\.1  py studio/.test(lastLine()), 'lost failed pipeline stage or workbench context');
  snapshot('workbench');
  submit('true');
  check(!lastLine().includes('pipe ') && lastLine().includes('git main'), 'failed pipeline stage persisted');
  submit(`unset VIRTUAL_ENV; cd ${quoteZsh(root)}; promptly_off; print -r -- "HOOKS:\${(j:,:)precmd_functions}/\${(j:,:)preexec_functions}"`);
  check(state().text.includes('\nHOOKS:promptly_test_hook/\n'), 'context hooks leaked or removed another hook');
  console.log('PASS Git, Python, duration, error status and additive hook cleanup');

  // Identity slots must update through native prompt expansion after cd, without
  // regenerating or re-sourcing the exported prompt. Preview uses this same file.
  const identity = createDesign({ engine: 'prompt', seed: 'live-identity', height: 3, info: true });
  const identityFile = `${output}/identity.zsh`;
  writeFileSync(identityFile, compile(identity));
  submit(`source ${quoteZsh(identityFile)}; clear`);
  check(state().text.includes(userInfo().username), 'current username is missing from the live prompt');
  check(state().text.includes('promptly'), 'current directory is missing from the live prompt');
  snapshot('identity');
  for (const leaf of ['dev-one', 'review notes', 'd%n$(id)', '界面']) {
    const cwd = resolve(output, 'identity-cwd', leaf);
    mkdirSync(cwd, { recursive: true });
    submit(`cd ${quoteZsh(cwd)}; clear`);
    check(normalize(state().text) === normalize(preview(identity, { width: 120, color: false, cwd })), `${leaf}: directory preview differs from exported prompt`);
    check(state().text.includes(leaf), `${leaf}: current directory was lost or interpreted as prompt/shell code`);
    check(state().cursor.x === identity.cursor && state().cursor.y === identity.scene.rows - 1, `${leaf}: live fields moved the input anchor`);
    tui('type', 'echo entry');
    settle();
    check(state().cursor.x === identity.cursor + 10, `${leaf}: editing after cd drifted`);
    snapshot(`identity-${leaf === '界面' ? 'wide' : leaf === 'd%n$(id)' ? 'literal' : leaf.replaceAll(' ', '-')}`);
    press('Ctrl+C');
  }
  submit(`cd ${quoteZsh(root)}; typeset -g promptly_test_path=$PATH; PATH=''`);
  press('Ctrl+L');
  check(normalize(state().text) === normalize(preview(identity, { width: 120, color: false })), 'live identity depends on an external command');
  submit('PATH=$promptly_test_path; unset promptly_test_path');
  console.log('PASS live username/directory, cd, literal metacharacters, wide text, and empty PATH');

  // Optional Powerline glyphs map the same one-cell caps to U+E0B0–E0B6.
  const powerline = createDesign(JSON.parse(readFileSync('examples/asymmetric-caps.json', 'utf8')));
  writeFileSync(`${output}/powerline.zsh`, compile(powerline));
  submit(`source ${quoteZsh(`${output}/powerline.zsh`)}; clear`);
  check(/[\ue0b0-\ue0b6]/u.test(state().text), 'Powerline caps are missing');
  check(normalize(state().text) === normalize(preview(powerline, { width: 120, color: false })), 'Powerline preview differs from exported prompt');
  check(state().cursor.x === powerline.cursor && state().cursor.y === powerline.scene.rows - 1, 'Powerline caps are not one-cell glyphs');
  tui('type', 'echo rounded');
  settle();
  check(state().cursor.x === powerline.cursor + 12, 'Powerline editing cursor drifted');
  snapshot('powerline');
  press('Ctrl+C');
  console.log('PASS optional Powerline caps');

  const surfaceEntry = createDesign({ version: 7, engine: 'surface', seed: 'open-medium/1', height: 1, complexity: 8 });
  const surfaceEntryFile = `${output}/surface-entry.zsh`;
  const wideCwd = resolve(output, 'identity-cwd', '界面');
  writeFileSync(surfaceEntryFile, compile(surfaceEntry));
  submit(`source ${quoteZsh(surfaceEntryFile)}; cd ${quoteZsh(wideCwd)}; clear`);
  check(normalize(state().text) === normalize(preview(surfaceEntry, { width: 120, color: false, cwd: wideCwd })), 'single-row wide directory preview differs from native prompt');
  tui('type', 'echo live');
  for (const width of [80, 79, 40, 28, 27, 120]) {
    tui('resize', String(width), '24');
    settle();
    press('Ctrl+L');
    const cursor = width < 28 ? 2 : width < 80 ? surfaceEntry.compact.cursor : surfaceEntry.cursor;
    check(state().cursor.x === cursor + 9, `surface resize ${width}: live field or input cursor drifted`);
    check(normalize(state().text) === normalize(preview(surfaceEntry, { width, color: false, command: 'echo live', cwd: wideCwd })), `surface resize ${width}: wide directory or preserved input differs from preview`);
    snapshot(`surface-resize-${width}`);
  }
  press('Ctrl+C');
  submit(`cd ${quoteZsh(root)}; clear`);
  tui('type', `echo ${'x'.repeat(150)}`);
  settle();
  check(state().cursor.y === 1 && state().cursor.x === (surfaceEntry.cursor + 155) % 120, 'single-row surface long input wrapping drifted');
  press('Ctrl+C');
  console.log('PASS colored single-row live directory, resizing, and long input');

  // Review an uncurated run, not hand-picked successes. This fixed consecutive
  // sequence is also rendered below with a common palette so color cannot hide
  // repeated arrangements. Every specimen first behaves as a real editable shell.
  const consecutive = Array.from({ length: 12 }, (_, i) => createDesign({
    engine: 'surface', seed: `relations/${i + 1}`, complexity: 3, glyphs: 'powerline',
  }));
  for (const [i, specimen] of consecutive.entries()) {
    const { cursor } = previewFrame(specimen, { width: 120 });
    const file = `${output}/relations-${i + 1}.zsh`;
    writeFileSync(file, compile(specimen));
    submit(`source ${quoteZsh(file)}; clear`);
    check(specimen.version >= 7, `${specimen.seed}: consecutive review must exercise the new relation composer`);
    check(state().cursor.x === cursor && state().cursor.y === specimen.scene.rows - 1, `${specimen.seed}: relation input anchor drifted`);
    check(normalize(state().text) === normalize(preview(specimen, { width: 120, color: false })), `${specimen.seed}: relation preview differs from exported prompt`);
    // Version 8 rails use corners and textures use half-blocks; the quadrant
    // contours of retired version-5 surfaces stay retired.
    check(!/[▗▖▝▘]/u.test(state().text), `${specimen.seed}: fresh compact composition restored filled top/bottom contours`);
    tui('type', 'echo layout');
    settle();
    check(state().cursor.x === cursor + 11, `${specimen.seed}: relation editing cursor drifted`);
    const entry = cells(cursor, specimen.scene.rows - 1, 11);
    const backdrop = state().colors.background;
    check(entry.every((cell) => cell.bg === 'default' || cell.bg === backdrop), `${specimen.seed}: relation surface entered the command buffer`);
    snapshot(`relations-${i + 1}`);
    press('Ctrl+C');
  }
  console.log('PASS all 12 consecutive relation specimens: exported cells, compact geometry, editing and entry clearance');

  // Saved assembly/network examples above are compatibility recipes. Exercise
  // their new shared role bands separately, including live directory changes.
  for (const engine of ['assembly', 'network']) {
    const specimen = createDesign({ engine, seed: `live-role-band/${engine}`, complexity: 6, height: 6, glyphs: 'powerline', info: true });
    const file = `${output}/live-${engine}.zsh`;
    writeFileSync(file, compile(specimen));
    submit(`source ${quoteZsh(file)}; source ${quoteZsh(file)}; clear`);
    check(specimen.version >= 7, `${engine}: role-band test must use a new recipe`);
    check(state().text.includes(userInfo().username) && state().text.includes('promptly'), `${engine}: live username or directory missing`);
    check(state().cursor.x === specimen.cursor && state().cursor.y === specimen.scene.rows - 1, `${engine}: role-band input anchor drifted`);
    check(normalize(state().text) === normalize(preview(specimen, { width: 120, color: false })), `${engine}: role band differs from exported preview`);
    submit(`cd ${quoteZsh(wideCwd)}; clear`);
    check(state().text.includes('界面'), `${engine}: directory role did not update after cd`);
    tui('type', 'echo band');
    settle();
    check(state().cursor.x === specimen.cursor + 9, `${engine}: editing after directory change drifted`);
    const entry = cells(specimen.cursor, specimen.scene.rows - 1, 9);
    const backdrop = state().colors.background;
    check(entry.every((cell) => cell.bg === 'default' || cell.bg === backdrop), `${engine}: role-band color entered the command buffer`);
    for (const width of [80, 40, 120]) {
      tui('resize', String(width), '24');
      settle();
      press('Ctrl+L');
      const cursor = previewFrame(specimen, { width, cwd: wideCwd }).cursor;
      check(state().cursor.x === cursor + 9, `${engine} resize ${width}: input cursor drifted`);
      check(normalize(state().text) === normalize(preview(specimen, { width, color: false, command: 'echo band', cwd: wideCwd })), `${engine} resize ${width}: role band differs from exported preview`);
      snapshot(`live-${engine}-${width}`);
    }
    press('Enter');
    check(state().text.includes('\nband\n'), `${engine}: command execution after role-band resize failed`);
    submit(`cd ${quoteZsh(root)}; clear`);
  }
  console.log('PASS fresh assembly/network live role bands, source twice, wide directories, editing and responsive widths');

  // Exercise the actual no-flags path and a reproducible seed-only sequence.
  // Never select this batch for appearance: a run of related results must remain
  // visible. Objective extremes from a wider fixed pool supplement that review.
  const defaultPool = Array.from({ length: 500 }, (_, i) => {
    const specimen = createDesign({ seed: `slot-machine/${i + 1}` });
    const shape = signature(specimen);
    return { specimen, metrics: { rows: specimen.scene.rows, width: specimen.cursor, cells: Math.round(shape[2] * specimen.scene.rows * 79), density: shape[2], complexity: specimen.complexity, weight: specimen.weight } };
  });
  const defaultBatch = defaultPool.slice(0, 24);
  const extremeCriteria = [
    ['fewest cells', 'cells', false], ['most cells', 'cells', true],
    ['narrowest', 'width', false], ['widest', 'width', true],
    ['lowest complexity budget', 'complexity', false], ['highest complexity budget', 'complexity', true],
    ['lowest role weight', 'weight', false], ['highest role weight', 'weight', true],
    ['sparsest', 'density', false], ['densest', 'density', true],
  ];
  const defaultExtremes = new Map();
  for (const [label, key, descending] of extremeCriteria) {
    const chosen = defaultPool.reduce((best, item) => (descending ? item.metrics[key] > best.metrics[key] : item.metrics[key] < best.metrics[key]) ? item : best);
    const existing = defaultExtremes.get(chosen.specimen.seed);
    if (existing) existing.labels.push(label);
    else defaultExtremes.set(chosen.specimen.seed, { ...chosen, labels: [label] });
  }
  check(engineNames().every((engine) => defaultPool.some(({ specimen }) => specimen.engine === engine)), 'seed-only default pool lost a procedural family');
  check(Array.from({ length: 10 }, (_, i) => i + 1).every((n) => defaultPool.some(({ metrics }) => metrics.complexity === n)), 'seed-only default pool did not reach every complexity');
  check(defaultPool.every(({ metrics }) => metrics.rows === 1), 'a default roll occupied more than one row');
  check(defaultPool.some(({ metrics }) => metrics.weight < 0.05) && defaultPool.some(({ metrics }) => metrics.weight > 0.95), 'seed-only defaults did not reach both weight extremes');
  const exportDefault = (args) => {
    const result = spawnSync(process.execPath, ['bin/promptly.js', ...args], {
      cwd: root, encoding: 'utf8', timeout: 15000, maxBuffer: 16 * 1024 * 1024, env: { ...process.env, SHELL: '/bin/zsh' },
    });
    check(result.status === 0, `default CLI export failed: ${result.stderr}`);
    const saved = JSON.parse(result.stdout.match(/^# Recipe: (.+)$/m)?.[1] ?? 'null');
    const specimen = fromRecipe(saved);
    check(specimen.version >= 7 && specimen.info && specimen.palette === 'generated', 'bare/seed-only CLI did not use fresh defaults');
    return { specimen, source: result.stdout };
  };
  const bare = exportDefault([]);
  const defaultLive = [{ ...bare, name: 'default-bare', labels: ['actual no-flags roll'] }];
  const exercised = new Set();
  for (const { specimen, labels = [] } of [...defaultBatch, ...defaultExtremes.values()]) {
    if (exercised.has(specimen.seed)) continue;
    exercised.add(specimen.seed);
    defaultLive.push({ ...exportDefault(['--seed', specimen.seed]), name: `default-${specimen.seed.split('/').at(-1)}`, labels });
  }
  for (const { specimen, source, name } of defaultLive) {
    const { cursor } = previewFrame(specimen, { width: 120 });
    const file = `${output}/${name}.zsh`;
    writeFileSync(file, source);
    submit(`source ${quoteZsh(file)}; clear`);
    check(state().cursor.x === cursor && state().cursor.y === specimen.scene.rows - 1, `${specimen.seed}: default input anchor drifted`);
    check(normalize(state().text) === normalize(preview(specimen, { width: 120, color: false })), `${specimen.seed}: default CLI export differs from preview`);
    check(state().text.includes(userInfo().username) && state().text.includes('promptly'), `${specimen.seed}: default live identity missing`);
    // Keep bracketed-paste handling out of this physical-key editing check.
    press('e', 'c', 'h', 'o', 'Space', 's', 'l', '0', 't');
    press('Left', 'Left', 'Delete');
    press('o', 'Ctrl+E');
    check(state().cursor.x === cursor + 9, `${specimen.seed}: default in-line editing drifted`);
    const backdrop = state().colors.background;
    check(cells(cursor, specimen.scene.rows - 1, 9).every((cell) => cell.bg === 'default' || cell.bg === backdrop), `${specimen.seed}: default paint entered the command buffer`);
    snapshot(name);
    press('Enter');
    check(state().text.includes('\nslot\n'), `${specimen.seed}: default edited command failed`);
  }
  console.log(`PASS bare invocation and ${defaultLive.length - 1} seed-only CLI exports: all families, objective extremes, actual source, live editing and entry clearance`);

  submit('promptly_off; clear');

  const explorerReport = testExplorer({ tui, state, check, eventually, snapshot, output });
  const v7Report = testV7({ tui, state, check, eventually, snapshot, output, cells });
  testHugging({ tui, state, check, eventually, snapshot, output, cells });

  const normalizedColors = ['#707070', '#969696', '#eeeeee', '#bbbbbb', '#d8d8d8', '#ffffff', '#303030'];
  for (const [name, subtitle, commonColors] of [
    ['relations-colored', 'consecutive seeds / natural colors', null],
    ['relations-normalized', 'same consecutive seeds / fixed grayscale palette', normalizedColors],
  ]) {
    const lines = ['  P R O M P T L Y  /  relation study', `  ${subtitle}`, ''];
    for (const [i, specimen] of consecutive.entries()) {
      lines.push(`  ${String(i + 1).padStart(2, '0')}  ${specimen.seed}`, '');
      lines.push(preview(commonColors ? createDesign({ ...recipe(specimen), colors: commonColors }) : specimen, { width: 120 }).trimEnd(), '');
    }
    const sheet = `${output}/${name}.ansi`;
    writeFileSync(sheet, lines.join('\n') + '\n');
    tui('resize', '120', String(lines.join('\n').split('\n').length + 4));
    submit(`clear; cat ${quoteZsh(sheet)}`);
    check(consecutive.every((specimen) => state().text.includes(specimen.seed)), `${name}: contact sheet omitted a consecutive specimen`);
    fitRows();
    snapshot(name);
  }

  const defaultSheets = [
    ...Array.from({ length: Math.ceil(defaultBatch.length / 6) }, (_, i) => ({ name: `defaults-${i + 1}`, title: `unselected consecutive seeds ${i * 6 + 1}-${Math.min(defaultBatch.length, i * 6 + 6)}`, entries: defaultBatch.slice(i * 6, i * 6 + 6) })),
    ...Array.from({ length: Math.ceil(defaultExtremes.size / 5) }, (_, i) => ({ name: `default-extremes-${i + 1}`, title: 'objective extremes / fixed 500-seed pool', entries: [...defaultExtremes.values()].slice(i * 5, i * 5 + 5) })),
  ];
  for (const { name, title, entries } of defaultSheets) for (const commonColors of [null, normalizedColors]) {
    const suffix = commonColors ? '-normalized' : '';
    const lines = ['  P R O M P T L Y  /  seed-only defaults', `  ${title} / ${commonColors ? 'fixed grayscale' : 'natural colors'}`, ''];
    for (const { specimen, metrics, labels } of entries) {
      lines.push(`  ${specimen.seed}  |  ${specimen.engine}  |  detail ${metrics.complexity}  |  ${metrics.width} columns${labels ? `  |  ${labels.join(', ')}` : ''}`, '');
      lines.push(preview(commonColors ? createDesign({ ...recipe(specimen), colors: commonColors }) : specimen, { width: 120 }).trimEnd(), '');
    }
    const sheet = `${output}/${name}${suffix}.ansi`;
    writeFileSync(sheet, lines.join('\n') + '\n');
    tui('resize', '120', String(lines.join('\n').split('\n').length + 4));
    submit(`clear; cat ${quoteZsh(sheet)}`);
    check(entries.every(({ specimen }) => state().text.includes(specimen.seed)), `${name}${suffix}: default contact sheet omitted a specimen`);
    fitRows();
    snapshot(`${name}${suffix}`);
  }

  tui('resize', '120', '88');
  submit('clear; node bin/promptly.js gallery --seed possibility --width 120 --complexity 8 --count 8');
  // `wait idle` can return while Node is still starting; wait for this gallery's own seeds.
  eventually(() => state().text.includes('"possibility/'), 'gallery did not render');
  fitRows();
  snapshot('gallery');
  tui('resize', '120', '45');
  submit('clear; node bin/promptly.js gallery --engine prompt --seed closely --width 120 --complexity 8 --count 6');
  eventually(() => state().text.includes('"closely/'), 'compact gallery did not render');
  fitRows();
  snapshot('prompt-gallery');
  tui('resize', '120', '45');
  submit('clear; node bin/promptly.js gallery --engine surface --seed open-medium --width 120 --complexity 8 --count 6');
  eventually(() => state().text.includes('"open-medium/'), 'surface gallery did not render');
  fitRows();
  snapshot('surfaces');
  writeFileSync(`${output}/report.json`, JSON.stringify({ backend: 'ghostty', checks, explorer: explorerReport, v7: v7Report, examples: saved, resizeWidths: [80, 40, 27, 160, 120], surfaceResizeWidths: [80, 79, 40, 28, 27, 120], liveRoleBands: { engines: ['assembly', 'network'], resizeWidths: [80, 40, 120] }, consecutiveSeeds: consecutive.map((specimen) => specimen.seed), defaults: { bareSeed: bare.specimen.seed, poolSize: defaultPool.length, consecutive: defaultBatch.map(({ specimen, metrics }) => ({ seed: specimen.seed, engine: specimen.engine, ...metrics })), extremes: [...defaultExtremes.values()].map(({ specimen, metrics, labels }) => ({ seed: specimen.seed, engine: specimen.engine, ...metrics, labels })), liveSeeds: defaultLive.map(({ specimen }) => specimen.seed) }, glyphModes: ['unicode', 'ascii', 'powerline'] }, null, 2) + '\n');
  console.log(`PASS ${checks} assertions. Captures: ${output}`);
} catch (error) {
  try { snapshot('failure'); } catch { /* Keep the original assertion failure. */ }
  throw error;
} finally {
  try { tui('close'); } catch { /* Session may already have exited. */ }
}
