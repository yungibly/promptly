import { createDesign, fromRecipe, recipe, LATEST } from './design.js';
import { engines, rowRange } from './engines.js';
import { isClock, widgetList, legacyPresets, widgetPresets } from './widgets.js';
import { randomSeed } from './random.js';
import { curate } from './quality.js';
import { gallery } from './gallery.js';
import { palettes } from './palettes.js';

const domains = ['artSeed', 'layoutSeed', 'roleSeed', 'motifSeed', 'interactionSeed'];
const noPins = () => ({ shape: false, layout: false, colors: false, fragments: [] });
const savedColors = (design) => Object.fromEntries(['palette', 'background', 'colorSeed', 'colors', 'colorProgram'].filter((key) => design[key] !== undefined).map((key) => [key, design[key]]));
// Retain readability and privacy choices when reopening a file or a favorite.
// Resolved shape, scale and detail remain free to vary unless explicitly pinned.
const preferences = ({ version, background, widgets, user, pathDepth, info, label, glyphs, palette }) => ({
  info, label, glyphs, palette,
  ...(version >= 9 ? { background, widgets, user, pathDepth } : {}),
});
const presets = (design) => design.version >= 11 ? widgetPresets : design.version === 10 ? legacyPresets : {
  quiet: [], essentials: ['status', 'jobs'], details: ['status', 'jobs', 'host', 'history', 'level'],
};

export function explorerPreset(design) {
  const active = design.widgets.filter((name) => !isClock(name));
  return Object.keys(presets(design)).find((name) => presets(design)[name].join() === active.join()) ?? 'custom';
}

function cycle(values, current, reverse = false) {
  const index = values.indexOf(current);
  if (index < 0) return reverse ? values.at(-1) : values[0];
  return values[(index + (reverse ? -1 : 1) + values.length) % values.length];
}

export function explorerFragments(design) {
  if (design.version < 7 || design.engine !== 'assembly') return [];
  const seen = new Set();
  return design.program.derivation.pieces.filter((piece) => {
    if (seen.has(piece.fragmentId)) return false;
    seen.add(piece.fragmentId); return true;
  }).map((piece, i) => ({ id: piece.fragmentId, label: `Fragment ${i + 1}` }));
}

export function createExplorerState({ design, options = {}, favorites = [] } = {}) {
  if (!Array.isArray(favorites) || favorites.length > 100) throw new Error('Favorites must be an array of at most 100 recipes.');
  const current = design ?? createDesign(options);
  return {
    current, options: { ...preferences(current), ...options }, pins: noPins(), undo: [], redo: [],
    favorites: favorites.map((value) => recipe(fromRecipe(value))),
  };
}

function reroll(state, seed) {
  const { current, pins } = state;
  if (typeof seed !== 'string' || !seed.length || seed.length > 256) throw new Error('Seed must contain 1–256 characters.');
  const local = pins.shape || pins.layout || pins.fragments.length > 0;
  // A local mutation holds the frame and resolved controls. Independently seeded
  // pieces can change without moving or repainting the user's preserved fragment.
  const options = local ? recipe(current) : { ...state.options };
  options.seed = seed;
  if (pins.shape && current.version < 7) options.seed = current.seed;
  options.ornamentSeed = local ? current.ornamentSeed : seed;
  if (current.version >= 7 && (local || options.version === undefined || options.version >= 7)) {
    for (const key of domains) options[key] = seed;
    options.fragmentSeeds = {};
    if (pins.shape) {
      for (const key of domains) options[key] = current[key];
      options.fragmentSeeds = recipe(current).fragmentSeeds;
    } else if (pins.fragments.length) {
      for (const key of ['layoutSeed', 'roleSeed', 'motifSeed', 'interactionSeed']) options[key] = current[key];
      options.fragmentSeeds = Object.fromEntries(Object.entries(recipe(current).fragmentSeeds).map(([id, value]) => [id, pins.fragments.includes(id) ? value : `${seed}/${id}`]));
    } else if (pins.layout) {
      for (const key of ['layoutSeed', 'roleSeed', 'motifSeed', 'interactionSeed']) options[key] = current[key];
    }
  }
  if (pins.colors) Object.assign(options, savedColors(current));
  else {
    delete options.colors; delete options.colorProgram;
    options.palette = state.options.palette ?? 'generated';
    options.colorSeed = state.options.colorSeed ?? seed;
  }
  return { ...state, current: createDesign(options) };
}

function availableEngines(options) {
  const version = options.version ?? LATEST;
  const spatial = ['spread', 'fragments', 'connectivity'].some((key) => options[key] !== undefined);
  const choices = Object.keys(engines).filter((name) => {
    const [min, max] = rowRange(name, version);
    return engines[name].since <= version && (!spatial || engines[name].controls)
      && (options.height === undefined || options.height >= min && options.height <= max);
  });
  return ['auto', ...choices];
}

function changeEngine(state, reverse) {
  const { options, current, pins } = state;
  if (pins.shape || pins.layout || pins.fragments.length) {
    throw new Error('Release shape, layout and fragment pins before changing engine.');
  }
  const engine = cycle(availableEngines(options), options.engine ?? 'auto', reverse);
  // Keep the seed and explicit controls so switching back is predictable.
  return reroll({ ...state, options: { ...options, engine } }, current.seed);
}

function adjust(state, action) {
  const { current } = state;
  if (current.version < 9) throw new Error('These settings need a version 9 or newer prompt.');
  const options = recipe(current);
  if (action.type === 'set-widgets') {
    if (current.version < 10) throw new Error('The widget editor needs a version 10 prompt.');
    options.widgets = widgetList(action.widgets, current.version);
    if (options.widgets.join() === current.widgets.join()) return state;
  } else if (action.type === 'clock') {
    const widgets = options.widgets;
    const index = widgets.findIndex(isClock);
    if (index < 0) widgets.push('clock');
    else if (widgets[index] === 'clock') widgets[index] = 'clock12';
    else widgets.splice(index, 1);
  } else if (action.type === 'widgets') {
    const choices = presets(current);
    const name = cycle(Object.keys(choices), explorerPreset(current), action.reverse);
    options.widgets = [...choices[name], ...current.widgets.filter(isClock)];
  } else if (action.type === 'background') {
    options.background = current.background === 'dark' ? 'light' : 'dark';
    delete options.colors;
    delete options.colorProgram;
  } else {
    if (!current.info) throw new Error('Live text is off. Start with --info to change the name or path.');
    if (action.type === 'user') options.user = !current.user;
    else options.pathDepth = cycle([0, 2, 1], current.pathDepth);
  }
  const next = createDesign(options);
  return { ...state, current: next, options: { ...state.options, ...preferences(next) } };
}

function change(state, action) {
  if (action.type === 'engine') return changeEngine(state, action.reverse);
  if (['clock', 'background', 'user', 'path', 'widgets', 'set-widgets'].includes(action.type)) return adjust(state, action);
  if (action.type === 'reroll') {
    if (action.seed !== undefined) return reroll(state, action.seed);
    // A random reroll keeps the strongest of several candidates of one engine.
    const { shape, layout, fragments } = state.pins;
    const options = shape || layout || fragments.length ? undefined : state.options;
    const states = new Map();
    const best = curate((seed) => {
      const next = reroll(state, seed);
      states.set(next.current, next);
      return next.current;
    }, Array.from({ length: 5 }, randomSeed), options);
    return states.get(best);
  }
  if (action.type === 'pin') {
    if (action.target === 'fragment') {
      if (!explorerFragments(state.current).some(({ id }) => id === action.id)) throw new Error('Choose an available assembly fragment to pin.');
      const fragments = state.pins.fragments.includes(action.id) ? state.pins.fragments.filter((id) => id !== action.id) : [...state.pins.fragments, action.id];
      return { ...state, pins: { ...state.pins, fragments } };
    }
    if (!['shape', 'layout', 'colors'].includes(action.target)) throw new Error('Unknown pin target.');
    if (action.target === 'layout' && state.current.version < 7) throw new Error('Layout pins require a version 7 design.');
    return { ...state, pins: { ...state.pins, [action.target]: !state.pins[action.target] } };
  }
  if (action.type === 'favorite') {
    const value = recipe(state.current);
    if (state.favorites.some((saved) => JSON.stringify(saved) === JSON.stringify(value))) return state;
    if (state.favorites.length >= 100) throw new Error('Favorites are full (100 recipes).');
    return { ...state, favorites: [...state.favorites, value] };
  }
  if (action.type === 'load-favorite') {
    if (!Number.isInteger(action.index) || !state.favorites[action.index]) throw new Error('Choose an available favorite.');
    const current = fromRecipe(state.favorites[action.index]);
    return { ...state, current, options: { ...state.options, ...preferences(current) }, pins: noPins() };
  }
  throw new Error(`Unknown explorer action: ${action.type}`);
}

// History belongs to the design, never to the favorites file. Snapshots
// share immutable designs with the preview cache, including exact pin state.
const remember = (stack, { current, options, pins }) => [...stack.slice(-49), { current, options, pins }];

function revision(state, next) {
  if (next.current === state.current) return next;
  return { ...next, undo: remember(state.undo, state), redo: [] };
}

// Preview whole design revisions, so Enter adopts the exact specimen on
// screen. Space refreshes one tab without committing intermediate changes.
export function appearance(state, colors = false, fresh = false) {
  const { current, pins, options } = state;
  const locked = pins.shape || pins.layout || pins.fragments.length;
  if (current.version < 11 || current.height !== 1) throw new Error('Browse styles on a new one-line prompt.');
  if (locked && pins.colors) throw new Error('Release a shape or color pin to browse styles.');
  const palette = locked || colors && !pins.colors;
  const names = palette ? ['generated', ...Object.keys(palettes)] : availableEngines(options);
  const active = palette ? current.palette : options.engine ?? 'auto';
  const seed = fresh ? randomSeed() : current.seed;
  const choices = names.map((name) => {
    if (!fresh && name === active) return state;
    if (!palette) return revision(state, reroll({ ...state, options: { ...options, engine: name } }, seed));
    const values = { ...recipe(current), palette: name };
    delete values.colors;
    delete values.colorProgram;
    if (name === 'generated') values.colorSeed = fresh ? seed : current.colorSeed ?? seed;
    const next = { ...options, palette: name };
    delete next.colorSeed;
    return revision(state, { ...state, current: createDesign(values), options: next });
  });
  return { names, choices, palette: !!palette, index: Math.max(0, names.indexOf(active)), fixedTab: !!(locked || pins.colors) };
}

// Accepting any of the six alternatives is a single undoable change.
// Spatial pins require local rerolls instead of fresh gallery seeds.
export function explorerChoices(state) {
  const { current, pins } = state;
  if (current.version < 9 || current.height !== 1) throw new Error('Gallery is available for one-line prompts.');
  if (pins.shape && pins.colors) throw new Error('Release shape or color pins to see alternatives.');
  if (pins.shape || pins.layout || pins.fragments.length) {
    return Array.from({ length: 6 }, () => explorerAction(state, { type: 'reroll' }));
  }
  const options = { ...state.options, seed: randomSeed(), height: 1 };
  if (pins.colors) Object.assign(options, savedColors(current));
  return gallery(options, 6).map((design) => revision(state, { ...state, current: design }));
}

export function explorerAction(state, action) {
  if (action.type === 'undo' || action.type === 'redo') {
    const from = action.type, to = from === 'undo' ? 'redo' : 'undo';
    const entry = state[from].at(-1);
    if (!entry) return state;
    return { ...state, ...entry, [from]: state[from].slice(0, -1), [to]: remember(state[to], state) };
  }
  return revision(state, change(state, action));
}
