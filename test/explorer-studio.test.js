import test from 'node:test';
import assert from 'node:assert/strict';
import { stripVTControlCharacters } from 'node:util';
import { createDesign, recipe, fromRecipe } from '../src/design.js';
import { engineNames } from '../src/engines.js';
import { explorerFrame } from '../src/explorer.js';
import { widgets } from '../src/widgets.js';
import { editWidgets } from '../src/widget-editor.js';
import { appearance, createExplorerState, explorerAction, explorerChoices, explorerPreset } from '../src/exploration.js';

const start = (options = {}) => createExplorerState({ options: { seed: 'studio', ...options } });
const apply = (state, type, values) => explorerAction(state, { type, ...values });

test('reopened prompts retain privacy, label and font choices through browsing', () => {
  const design = createDesign({ seed: 'reopen', info: false, glyphs: 'ascii', label: 'MINT', palette: 'ember', widgets: 'dev' });
  const reopened = createExplorerState({ design });
  for (const state of [apply(reopened, 'engine'), apply(reopened, 'reroll'), ...explorerChoices(reopened)]) {
    const { info, glyphs, label, palette, widgets } = state.current;
    assert.deepEqual([info, glyphs, label, palette, widgets], [false, 'ascii', 'MINT', 'ember', design.widgets]);
  }
});

test('undo and redo restore exact rolls and controls without rolling back favorites', () => {
  const first = apply(start(), 'pin', { target: 'colors' });
  const second = apply(first, 'reroll', { seed: 'second' });
  const saved = apply(second, 'favorite');
  const third = apply(saved, 'background');
  const restored = apply(third, 'undo');
  assert.equal(restored.current, second.current);
  assert.deepEqual(restored.options, second.options);
  assert.deepEqual(restored.pins, second.pins);
  const back = apply(restored, 'undo');
  assert.equal(back.current, first.current);
  assert.deepEqual(back.favorites, [recipe(second.current)]);
  assert.equal(apply(apply(back, 'redo'), 'redo').current, third.current);
  const branched = apply(back, 'clock');
  assert.equal(apply(branched, 'redo'), branched);
  assert.equal(apply(back, 'undo'), back);
});

test('engine cycling covers every family and auto, preserving explicit constraints and pins', () => {
  let state = apply(start(), 'pin', { target: 'colors' });
  const original = state.current;
  for (const name of [...engineNames(), 'auto']) {
    state = apply(state, 'engine');
    assert.equal(state.options.engine, name);
    if (name !== 'auto') assert.equal(state.current.engine, name);
    assert.equal(state.current.height, 1);
    assert.deepEqual(state.current.colors, original.colors);
  }
  assert.deepEqual(recipe(state.current), recipe(original));
  assert.equal(apply(state, 'engine', { reverse: true }).options.engine, engineNames().at(-1));
  const tall = start({ height: 12, fragments: 3, engine: 'assembly' });
  assert.equal(apply(tall, 'engine').options.engine, 'auto');
  assert.throws(() => apply(apply(tall, 'pin', { target: 'layout' }), 'engine'), /Release/);
});

test('the six alternatives honor color and layout pins and leave history untouched until adoption', () => {
  const original = apply(start({ engine: 'assembly', fragments: 3 }), 'pin', { target: 'layout' });
  const pinned = apply(original, 'pin', { target: 'colors' });
  const choices = explorerChoices(pinned);
  assert.equal(choices.length, 6);
  for (const next of choices) {
    assert.equal(next.current.layoutSeed, original.current.layoutSeed);
    assert.deepEqual(next.current.colors, original.current.colors);
    assert.equal(apply(next, 'undo').current, original.current);
  }
  assert.deepEqual(original.undo, []);
  const mixed = explorerChoices(start());
  assert.equal(new Set(mixed.map((s) => s.current.engine)).size, 6);
});

test('style and color menus keep controls and pins, and commit only the visible choice', () => {
  const first = start({ user: false, pathDepth: 1, widgets: 'workbench', glyphs: 'ascii' });
  const styles = appearance(first);
  assert.deepEqual(styles.names, ['auto', ...engineNames()]);
  assert.equal(styles.choices[0], first);
  const picked = styles.choices[styles.names.indexOf('ticket')];
  assert.equal(picked.current.engine, 'ticket');
  assert.equal(picked.current.seed, first.current.seed);
  assert.equal(picked.current.glyphs, 'ascii');
  assert.equal(picked.current.user, false);
  assert.deepEqual(picked.current.widgets, first.current.widgets);
  const colors = appearance(picked, true);
  const painted = colors.choices[colors.names.indexOf('ember')];
  assert.equal(painted.current.palette, 'ember');
  assert.equal(painted.current.layoutSeed, picked.current.layoutSeed);
  assert.equal(painted.current.cursor, picked.current.cursor);
  assert.equal(apply(painted, 'undo').current, picked.current);
  assert.equal(apply(apply(painted, 'undo'), 'undo').current, first.current);
  const locked = apply(picked, 'pin', { target: 'shape' });
  const fresh = appearance(locked, false, true);
  assert.ok(fresh.palette && fresh.fixedTab);
  assert.notEqual(fresh.choices[0].current.colorSeed, picked.current.colorSeed);
  assert.throws(() => appearance(apply(locked, 'pin', { target: 'colors' })), /Release/);
  const pinned = appearance(apply(painted, 'pin', { target: 'colors' }), true, true);
  assert.ok(!pinned.palette && pinned.fixedTab);
  for (const next of pinned.choices) assert.deepEqual(next.current.colors, painted.current.colors);
});

test('clock stays independent of presets and user preferences survive rerolls', () => {
  let state = apply(start(), 'clock');
  for (const name of ['dev', 'remote', 'workbench', 'ops', 'quiet', 'essentials']) {
    state = apply(state, 'widgets');
    assert.equal(explorerPreset(state.current), name);
    assert.ok(state.current.widgets.includes('clock'));
  }
  state = apply(apply(apply(state, 'background'), 'user'), 'path');
  state = apply(state, 'reroll', { seed: 'next' });
  assert.equal(state.current.user, false);
  assert.equal(state.current.background, 'light');
  assert.equal(state.current.pathDepth, 2);
  assert.equal(apply(state, 'path').current.pathDepth, 1);
  assert.equal(apply(apply(state, 'path'), 'path').current.pathDepth, 0);
  assert.deepEqual(recipe(fromRecipe(recipe(state.current))), recipe(state.current));
});

test('older favorites load and undo exactly without acquiring newer widgets', () => {
  for (const version of [6, 7, 8, 9]) {
    const saved = recipe(createDesign({ version, seed: 'legacy-picker', engine: 'surface' }));
    const first = createExplorerState({ favorites: [saved] });
    const loaded = apply(first, 'load-favorite', { index: 0 });
    assert.deepEqual(recipe(loaded.current), saved);
    if (version === 9) {
      const changed = apply(loaded, 'widgets');
      assert.ok(!changed.current.widgets.includes('git'));
      assert.equal(changed.current.version, 9);
    } else assert.throws(() => apply(loaded, 'clock'), /version 9/);
    assert.equal(apply(loaded, 'undo').current, first.current);
  }
});

test('grouped resets restore the picker paper before applying the next explicit ink', () => {
  const state = start({ background: 'light' });
  const paper = '\x1b[48;2;248;250;253m';
  const render = () => '\x1b[49;38;2;1;2;3mLeaf\x1b[0;1;38;2;5;6;7;48;2;30;31;32mCue\n';
  const frame = explorerFrame(state, {}, { color: true, render });
  assert.ok(frame.text.includes(paper + '\x1b[38;2;1;2;3mLeaf'));
  assert.ok(frame.text.includes('\x1b[0m' + paper + '\x1b[38;2;34;46;62m\x1b[1;38;2;5;6;7;48;2;30;31;32mCue'));
});

test('every screen fits the viewport with color on and off and keeps controls readable', () => {
  const state = start({ background: 'light', engine: 'assembly', pathDepth: 64, user: false, widgets: 'status,jobs,clock12' });
  const views = [{}, { help: true }, { choices: explorerChoices(state), choiceIndex: 2 },
    { widgetDraft: { index: 11, active: state.current.widgets } },
    { appearance: appearance(state) }, { appearance: appearance(state, true) }];
  for (const color of [true, false]) for (const columns of [50, 62, 78, 79, 80, 100]) {
    for (const rows of [14, 18, 23, 24]) for (const view of views) {
      const frame = explorerFrame(state, view, { columns, rows, color, render: () => 'prompt\n' });
      const lines = stripVTControlCharacters(frame.text).split('\r\n');
      if (!color) assert.doesNotMatch(frame.text, /\x1b/);
      assert.ok(lines.length < rows);
      for (const line of lines) assert.ok(line.length < columns, columns + ' ' + line);
      if (!view.help && !view.choices && !view.widgetDraft && !view.appearance) assert.match(frame.text, /stdout/);
    }
  }
});

test('all widgets are selectable at 50 by 14, with a single validated history change on apply', () => {
  const state = start({ widgets: 'quiet' });
  let draft = { index: 0, active: [] };
  for (const name of widgets) {
    draft = editWidgets(draft, 'space');
    const frame = explorerFrame(state, { widgetDraft: draft }, { color: false, columns: 50, rows: 14 });
    const selected = frame.text.split('\r\n').find((row) => row.includes('> [x]'));
    assert.ok(selected.includes(name));
    assert.ok(!selected.includes('...'));
    assert.match(frame.text, /Esc cancel/);
    assert.match(frame.text, /Left\/Right move/);
    draft = editWidgets(draft, 'down');
  }
  const next = apply(state, 'set-widgets', { widgets: draft.active });
  assert.equal(next.undo.length, 1);
  assert.deepEqual(next.current.widgets, widgets.filter((name) => name !== 'seconds' && name !== 'clock12').map((name) => name === 'clock' ? 'seconds' : name));
  assert.deepEqual(apply(next, 'reroll', { seed: 'keep-order' }).current.widgets, next.current.widgets);
  assert.equal(apply(next, 'set-widgets', { widgets: draft.active }), next);
  assert.throws(() => apply(state, 'set-widgets', { widgets: ['clock', 'clock12'] }), /clock/);
  assert.throws(() => apply(start({ version: 9 }), 'set-widgets', { widgets: [] }), /version 10/);
});
