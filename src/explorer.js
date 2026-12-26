import { emitKeypressEvents } from 'node:readline';
import { homedir } from 'node:os';
import { planAt, widthPlan } from './reflow.js';
import { existsSync, readFileSync, writeFileSync, mkdirSync, renameSync, unlinkSync } from 'node:fs';
import { basename, dirname, resolve, sep } from 'node:path';
import { editWidgets, widgetFrame } from './widget-editor.js';
import { randomUUID } from 'node:crypto';
import { compileFor } from './shell.js';
import { savePrompt } from './prompt-files.js';
import { preview, previewBatch } from './preview.js';
import { fromRecipe } from './design.js';
import { appearance, createExplorerState, explorerAction, explorerChoices, explorerFragments, explorerPreset } from './exploration.js';
import { families } from './cli-help.js';
import { palettes } from './palettes.js';
import { fragmentAnchor } from './assembly.js';

const enterScreen = '\x1b[?1049h\x1b[?25l';
const leaveScreen = '\x1b[0m\x1b[?25h\x1b[?1049l';
// Metadata can contain arbitrary seed/path text. Keep it printable and one-cell;
// the actual prompt renderer still handles live Unicode username/directory text.
const safe = (text) => [...String(text)].map((char) => /^[\x20-\x7e]$/.test(char) ? char : `\\u{${char.codePointAt(0).toString(16)}}`).join('');
const fit = (text, width) => safe(text).length <= width ? safe(text) : safe(text).slice(0, Math.max(0, width - 3)) + '.'.repeat(Math.min(3, width));
const focusedDesigns = new WeakMap();

// Focus is a preview-only copy. Recipes, favorite saves and exports always use
// state.current, so exploring a piece cannot alter the generated prompt.
function focusFragment(design, id) {
  let fragments = focusedDesigns.get(design);
  if (!fragments) focusedDesigns.set(design, fragments = new Map());
  if (!fragments.has(id)) {
    const dim = design.colors.length;
    const muted = design.background === 'light' ? '#bac2cc' : '#505663';
    fragments.set(id, { ...design, colors: [...design.colors, muted], scene: { ...design.scene,
      runs: design.scene.runs.map((run) => run.fragmentId && run.fragmentId !== id ? { ...run, ink: dim } : run),
    } });
  }
  return fragments.get(id);
}

function fragmentBounds(design, fragment, width) {
  if (!fragment) return '';
  const plan = planAt(widthPlan(design), width - 1);
  if (plan?.composition !== design) return 'compact view';
  if (plan.extended && process.cwd() !== homedir()) {
    // Avoid claiming coordinates when the shell may be using the compact
    // art. Native cell counts own the decision for non-ASCII names.
    const folder = basename(process.cwd());
    if (/[^\x20-\x7e]/.test(folder)) return 'adaptive layout';
    if (folder.length > plan.path) return 'compact view';
  }
  const pieces = design.program?.derivation?.pieces?.filter((piece) => piece.fragmentId === fragment.id) ?? [];
  const bounds = pieces.map(({ rect }) => {
    const identity = design.program.identity;
    // A flowing username can move the whole strip. Give the local position
    // inside the artwork rather than a stale column from the planning canvas.
    if (identity?.artX) return `strip +${rect.x}  ${rect.width}x${rect.height}`;
    const x = fragmentAnchor(rect);
    const column = Math.floor(x.at * (width - 2) / 1000) + x.offset + 1;
    const row = (design.program.rowMap?.[rect.y] ?? rect.y) + 1;
    return `r${row}:c${column} ${rect.width}x${rect.height}`;
  });
  const hasInk = design.scene.runs.some((run) => run.fragmentId === fragment.id && /\S/.test(run.text));
  return [hasInk ? '' : 'empty reservation', ...bounds].filter(Boolean).join(' | ');
}

function readFavorites(file) {
  if (!file) return [];
  try {
    const saved = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(saved)) throw new Error('Favorites must be a JSON array of recipes.');
    return saved;
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw new Error(`Cannot load favorites: ${error.message}`);
  }
}

function saveFavorites(file, favorites) {
  const destination = resolve(file);
  const temporary = `${destination}.${randomUUID()}.tmp`;
  mkdirSync(dirname(destination), { recursive: true });
  try {
    writeFileSync(temporary, JSON.stringify(favorites, null, 2) + '\n', { flag: 'wx' });
    renameSync(temporary, destination);
  } finally {
    try { unlinkSync(temporary); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
}

// Use the selected paper after resets, even when the host terminal has the
// opposite background. The shell supplies the artwork and its individual inks.
function studio(design, width, color) {
  const light = design.background === 'light';
  const fg = light ? '34;46;62' : '228;235;244';
  const bg = light ? '248;250;253' : '20;24;33';
  const accent = light ? '0;103;101' : '105;226;201';
  const quiet = light ? '85;100;121' : '157;171;193';
  const shade = light ? '197;211;220' : '56;68;88';
  const paper = `\x1b[48;2;${bg}m`, ink = `\x1b[38;2;${fg}m`;
  const reset = '\x1b[0m' + paper + ink;
  const paint = (text, tone = fg) => color ? `\x1b[38;2;${tone}m${text}${reset}` : text;
  const key = (name) => color ? `\x1b[1;38;2;${accent}m${name}${reset}` : name;
  const line = (text, tone) => '  ' + paint(fit(text, width), tone);
  const divider = '  ' + paint((design.glyphs === 'ascii' ? '-' : '─').repeat(width), shade);
  function bindings(items) {
    const cells = items.reduce((sum, [name, action]) => sum + name.length + 1 + action.length, 0);
    const gap = Math.max(1, Math.min(3, Math.floor((width - cells) / (items.length - 1))));
    return '  ' + items.map(([name, action]) => key(name) + ' ' + action).join(' '.repeat(gap));
  }
  // A reset can share one escape with new colors. Restore the studio
  // background first, then apply the remaining controls in order.
  const picture = (row) => '  ' + (color ? row.replace(/\x1b\[(0|39|49)?(?:;([0-9;]+))?m/g,
    (_, code, tail) => (code === '49' ? paper : code === '39' ? ink : reset) +
      (tail ? `\x1b[${tail}m` : '')) : row);
  const page = (lines) => color ? reset + lines.join(reset + '\x1b[K\r\n') + reset + '\x1b[J\x1b[0m' : lines.join('\r\n');
  function title(heading, colors = design.colors) {
    const brand = color ? `\x1b[1;38;2;${bg};48;2;${accent}m PROMPTLY ${reset}` : ' PROMPTLY ';
    const room = width - 12;
    const label = fit(heading, room);
    let result = '  ' + brand + '  ' + label;
    if (color && room - label.length >= 8) {
      result += ' '.repeat(room - label.length - 6);
      for (const hex of colors.slice(2, 5)) {
        const rgb = hex.slice(1).match(/../g).map((value) => parseInt(value, 16)).join(';');
        result += `\x1b[48;2;${rgb}m  `;
      }
      result += reset;
    }
    return result;
  }
  return { key, line, bindings, title, divider, picture, page, accent, quiet };
}

function helpFrame(view, rows, ui, version, editing) {
  const { line, title, divider, key, page, quiet } = ui;
  const guide = [
    ['Space or r', 'Reroll with the current pins'],
    ['g', 'Choose from six one-line prompts'],
    ...(version >= 11 ? [['a', 'Browse styles and palettes']] : []),
    ...(version >= 10 ? [['i', 'Edit widgets and their order']] : []),
    ['m / M', 'Next / previous engine or auto'],
    ['u / U', 'Undo / redo a design change'],
    ['e', editing ? 'Save in place with a backup' : 'Export current and exit'],
    ['q', 'Quit the picker without saving'],
    ['b', 'Switch dark and light backgrounds'],
    ['n', 'Show or hide your username'],
    ['d', 'Path depth full, last 2, last 1'],
    ['t', 'Clock 24-hour, 12-hour, off'],
    ['w / W', 'Next / previous widget preset'],
    ['s / l / c', 'Pin shape / layout / colors'],
    ['Up / Down', 'Select an assembly fragment'],
    ['p / v', 'Pin fragment / toggle focus'],
    ['f', 'Add current to favorites'],
    ['[ / ]', 'Browse favorites, or use arrows'],
    ['Tab', 'Compare current and favorite'],
    ['Enter', 'Adopt the reference, clear pins'],
    ['PgUp / Dn', 'Scroll a tall preview'],
  ];
  const capacity = rows - 5;
  const scroll = Math.max(0, Math.min(view.helpScroll ?? 0, guide.length - capacity));
  const lines = [title('Keyboard guide'), divider];
  for (const [name, text] of guide.slice(scroll, scroll + capacity)) lines.push('  ' + key(name.padEnd(13)) + text);
  const hint = capacity < guide.length ? 'Up/Down scroll   ? or Esc back' : '? or Esc returns to your prompt';
  lines.push(divider, line(hint, quiet));
  return { text: page(lines), previewRows: guide.length, visibleRows: capacity };
}

function appearanceRows(rows, width) {
  return Math.floor((rows - 7) / (width < 58 ? 2 : 1));
}

function appearanceFrame({ names, choices, index, palette, fixedTab }, ui, width, rows, color, render) {
  const { title, line, divider, key, picture, page, quiet } = ui;
  const capacity = appearanceRows(rows, width);
  const start = Math.max(0, Math.min(index - Math.floor(capacity / 2), names.length - capacity));
  const narrow = width < 58;
  const visible = choices.slice(start, start + capacity).map((choice) => choice.current);
  const settings = { width: width - (narrow ? 2 : 16), color, leftOnly: true };
  const samples = render.batch?.(visible, settings) ?? visible.map((design) => render(design, settings));
  const name = names[index];
  const detail = palette ? palettes[name]?.description ?? 'Generated colors. Space for another palette.'
    : families[name] ?? 'Mix all eligible families on reroll';
  const heading = `Browse ${palette ? 'colors' : 'styles'}   /   ${index + 1} of ${names.length}`;
  const lines = [title(heading, choices[index].current.colors), line(detail, quiet), divider];
  for (const [i, sample] of samples.entries()) {
    const selected = start + i === index;
    const label = (selected ? '> ' : '  ') + names[start + i].padEnd(12);
    const prefix = '  ' + (selected ? key(label) : label);
    const art = picture(sample.split('\n')[0]);
    if (narrow) lines.push(prefix, '  ' + art);
    else lines.push(prefix + art);
  }
  const tab = fixedTab ? '' : palette ? '   Tab styles' : '   Tab colors';
  lines.push(divider, line('Up/Down select   PgUp/Dn jump' + tab), line('Space shuffle   Enter apply   Esc back', quiet));
  return { text: page(lines), previewRows: names.length, visibleRows: capacity };
}

function choicesFrame(view, ui, width, rows, color, render) {
  const { title, divider, line, key, picture, page, quiet } = ui;
  const lines = [title('Choose a prompt'), divider];
  const roomy = rows >= 18;
  const gap = rows >= 23;
  const settings = { width: width - 4, color };
  const previews = render.batch?.(view.choices.map((choice) => choice.current), settings);
  for (const [index, choice] of view.choices.entries()) {
    const selected = index === view.choiceIndex;
    const count = (selected ? '> ' : '  ') + (index + 1) + ' ';
    const prefix = selected ? key(count) : count;
    const design = choice.current;
    const art = (previews?.[index] ?? render(design, settings)).split('\n')[0];
    if (roomy) {
      if (gap && index) lines.push('');
      lines.push('  ' + prefix + (selected ? key(design.engine) : design.engine));
      lines.push('    ' + picture(art));
    } else lines.push('  ' + prefix + picture(art));
  }
  lines.push(divider, line('1-6 choose   Up/Down select   Enter use'), line('Space refresh   Esc back', quiet));
  return { text: page(lines), previewRows: 6, visibleRows: 6 };
}

const pathLabel = (design) => design.pathDepth ? `last ${design.pathDepth}` : 'full';
const clockLabel = (design) => design.widgets.includes('clock12') ? '12h' : design.widgets.includes('seconds') ? 'sec' : design.widgets.includes('clock') ? '24h' : 'off';

function destination(out, width) {
  if (!out) return 'e exports the current prompt to stdout';
  const absolute = resolve(out), home = homedir();
  const path = safe(dirname(absolute) === process.cwd() ? './' + basename(absolute)
    : absolute.startsWith(home + sep) ? '~' + absolute.slice(home.length) : absolute);
  const room = width - 8;
  return 'Save to ' + (path.length <= room ? path : '...' + path.slice(3 - room));
}

/** Compose UI around the native shell preview, without drawing the art. */
export function explorerFrame(state, view = {}, { columns = 100, rows = 24, color = true, render = preview, favoritesFile, out, shell = 'zsh', editing = false } = {}) {
  columns = Math.max(1, Math.min(1000, Math.trunc(columns || 100)));
  rows = Math.max(1, Math.trunc(rows || 24));
  if (columns < 50 || rows < 14) {
    const lines = ['Enlarge the terminal to 50 x 14.', 'Your prompt and pins are safe.', '',
      editing ? 'q cancel | e save in place' : 'q quit | e export current'];
    return { text: lines.slice(0, Math.max(1, rows - 1)).map((s) => fit(s, Math.max(1, columns - 1))).join('\r\n'), previewRows: 0, visibleRows: 0 };
  }
  const favoriteIndex = Math.max(0, Math.min(state.favorites.length - 1, view.favoriteIndex ?? 0));
  const reference = state.favorites[favoriteIndex];
  const comparison = !!view.comparison && !!reference;
  const displayed = comparison ? fromRecipe(reference) : state.current;
  const width = columns - 4;
  const ui = studio(displayed, width, color);
  if (view.help) return helpFrame(view, rows, ui, state.current.version, editing);
  if (view.widgetDraft) return widgetFrame(view.widgetDraft, rows, width, ui, shell);
  if (view.appearance) return appearanceFrame(view.appearance, ui, width, rows, color, render);
  if (view.choices) return choicesFrame(view, ui, width, rows, color, render);
  const { line, title, divider, bindings, quiet, accent, picture, page } = ui;
  const pieces = explorerFragments(state.current);
  const fragmentIndex = Math.max(0, Math.min(pieces.length - 1, view.fragmentIndex ?? 0));
  const fragment = pieces[fragmentIndex];
  const focused = !!view.focus && !!fragment && !comparison;
  const auto = (state.options.engine ?? 'auto') === 'auto';
  const heading = comparison ? `REFERENCE ${favoriteIndex + 1}/${state.favorites.length} | ${displayed.engine}`
    : `${editing ? 'EDITING' : 'CURRENT'} | ${displayed.engine}${auto ? ' / auto' : ''} | ${shell === 'bash' ? 'Bash' : 'zsh'}`;
  const detail = `seed ${displayed.seed} | detail ${displayed.complexity}/10 | ${displayed.scene.rows} row${displayed.scene.rows === 1 ? '' : 's'}`;
  const header = [title(heading), line(detail, quiet), divider];

  const footer = [divider];
  if (comparison) {
    footer.push(line('Enter adopts it   Tab back   e exports CURRENT', accent));
  } else {
    const pins = ['shape', 'layout', 'colors'].filter((name) => state.pins[name]).map((name) => name + ' PINNED');
    if (pins.length) footer.push(line(pins.join('   '), accent));
    if (fragment && (focused || state.pins.fragments.length || rows >= 20)) {
      const pinned = state.pins.fragments.includes(fragment.id);
      footer.push(line(`Fragment ${fragmentIndex + 1}/${pieces.length}: ${fragment.label}  ${pinned ? '[PINNED]' : '[open]'}${focused ? ' FOCUS' : ''} | ${fragmentBounds(state.current, fragment, width)}`, quiet));
    }
    if (displayed.version >= 9 && columns >= 79 && rows >= 18) {
      footer.push(bindings([
        ...(displayed.height === 1 ? [displayed.version >= 11 ? ['a', 'styles'] : ['m', 'engine']] : []),
        ['b', displayed.background],
        ...(displayed.info ? [['n', 'name ' + (displayed.user ? 'on' : 'off')], ['d', 'path ' + pathLabel(displayed)]] : []),
        ['t', 'clock ' + clockLabel(displayed)], ['w', explorerPreset(displayed)],
      ]));
    }
  }
  if (rows >= 19) footer.push('');
  const primary = [['Space', 'reroll'], ['e', out ? 'save' : 'export'], ['?', 'keys'], ['q', editing ? 'cancel' : 'quit']];
  const gallery = state.current.version >= 9 && state.current.height === 1;
  if (columns >= 79) primary.splice(1, 0, gallery ? ['g', 'gallery'] : ['m', 'engine'], ['u', 'undo'], ['f', 'favorite']);
  else if (columns >= 62) primary.splice(1, 0, state.current.version >= 11 && gallery ? ['a', 'styles'] : ['m', 'engine'], ['u', 'undo']);
  if (state.current.version >= 10) primary.splice(-3, 0, ['i', columns >= 62 && columns < 66 ? 'edit' : 'widgets']);
  footer.push(bindings(primary), line(destination(out, width), quiet));
  const target = focused && color ? focusFragment(displayed, fragment.id) : displayed;
  const visibleRows = Math.max(1, rows - 2 - header.length - footer.length);
  const compare = displayed.version >= 9 && displayed.scene.rows === 1 && visibleRows >= 5;
  const home = compare && existsSync(homedir()) ? homedir() : undefined;
  const samples = [{ width, color }];
  if (compare && visibleRows >= 8) samples.push({ width: 40, color, command: 'pwd' });
  if (compare) samples.push({ width, color, status: 1, cwd: home, command: 'ls -la' });
  const frames = render.frames?.(target, samples) ?? samples.map((opts) => render(target, { ...opts, shell }));
  const art = frames[0].replace(/\n$/, '').split('\n');
  const scroll = Math.max(0, Math.min(view.scroll ?? 0, art.length - visibleRows));
  const stage = art.slice(scroll, scroll + visibleRows).map(picture);
  if (compare) {
    stage.unshift(line('Working directory', quiet));
    stage.push('', line(`${home ? 'Home' : 'Current path'}   /   after exit 1`, quiet),
      picture(frames.at(-1).split('\n')[0]));
    if (visibleRows >= 8) {
      stage.push('', line('Split pane   /   40 columns', quiet), picture(frames[1].split('\n')[0]));
    }
  }
  const spare = Math.max(0, visibleRows - stage.length);
  const above = Math.floor(spare / 2);
  const browsing = state.favorites.length ? `${state.favorites.length} saved   [ ] browse   Tab compare`
    : editing ? 'Recover the backup with promptly restore [FILE]'
    : favoritesFile ? 'f saves a favorite to your file' : 'f keeps a favorite for this session';
  const status = art.length > visibleRows ? `PgUp/Dn   Rows ${scroll + 1}-${scroll + visibleRows} of ${art.length}`
    : art.length < displayed.scene.rows && columns < 84 ? 'Widen to 84 columns for the full design.' : browsing;
  const lines = [...header, ...Array(above).fill(''), ...stage, ...Array(spare - above).fill(''), ...footer,
    line(view.message || status, view.message ? accent : quiet)];
  return { text: page(lines), previewRows: art.length, visibleRows };
}

function changeMessage(state, type) {
  const design = state.current;
  switch (type) {
    case 'clock': return { off: 'Clock off', '12h': '12-hour clock', '24h': '24-hour clock' }[clockLabel(design)];
    case 'background': return design.background === 'light' ? 'Light background' : 'Dark background';
    case 'user': return design.user ? 'Username shown' : 'Username hidden';
    case 'path': return design.pathDepth ? `Showing last ${design.pathDepth} path component${design.pathDepth > 1 ? 's' : ''}` : 'Full path';
    case 'engine': return state.options.engine === 'auto' ? 'Auto mixes engines on every reroll.' : `Space rerolls the ${design.engine} engine.`;
    case 'widgets': return `${explorerPreset(design)}   /   ${design.widgets.join(', ') || 'Widgets off'}`;
    case 'undo': return 'Restored previous prompt. U to redo.';
    case 'redo': return 'Restored next prompt. u to undo.';
  }
}

/** Run the optional UI. Only the returned export belongs on stdout. */
export async function runExplorer({ design, shell = 'zsh', options = {}, favoritesFile, out, expected, force = false, color = true,
  input = process.stdin, screen = process.stderr, signals = process, render = preview } = {}) {
  if (!input.isTTY || !screen.isTTY || typeof input.setRawMode !== 'function') {
    throw new Error('Explore needs an interactive terminal on stdin and stderr. Use promptly export for scripts.');
  }
  if (out && favoritesFile && resolve(out) === resolve(favoritesFile)) throw new Error('Export and favorites must use different files.');
  // Basic terminals cannot show the prompt's RGB foreground/background pairs.
  // Use the same legible text fallback as --no-color on those screens.
  color = color && (screen.getColorDepth?.() ?? 24) >= 8;
  let state = createExplorerState({ design, options, favorites: readFavorites(favoritesFile) });
  const view = { fragmentIndex: 0, favoriteIndex: 0, comparison: false, focus: false, scroll: 0, message: '' };
  const cached = new WeakMap();
  const cacheFor = (candidate) => {
    let sizes = cached.get(candidate);
    if (!sizes) cached.set(candidate, sizes = new Map());
    if (candidate.widgets?.some((key) => key.startsWith('clock') || key === 'seconds' || key === 'date')) {
      const tick = Math.floor(Date.now() / (candidate.widgets.includes('seconds') ? 1000 : 60000));
      if (sizes.tick !== tick) { sizes.clear(); sizes.tick = tick; }
    }
    return sizes;
  };
  const renderCached = (candidate, settings) => {
    const sizes = cacheFor(candidate), key = JSON.stringify(settings);
    if (!sizes.has(key)) sizes.set(key, render(candidate, { ...settings, shell }));
    return sizes.get(key);
  };
  const renderMany = (designs, settings) => {
    const keys = settings.map((opts) => JSON.stringify(opts)), caches = designs.map(cacheFor);
    const missing = designs.flatMap((_, i) => caches[i].has(keys[i]) ? [] : [i]);
    const frames = previewBatch(missing.map((i) => ({ ...settings[i], design: designs[i] })), { shell });
    for (const [j, i] of missing.entries()) caches[i].set(keys[i], frames[j].text);
    return caches.map((cache, i) => cache.get(keys[i]));
  };
  if (render === preview) {
    renderCached.batch = (designs, opts) => renderMany(designs, designs.map(() => opts));
    renderCached.frames = (design, settings) => renderMany(settings.map(() => design), settings);
  }
  let frame;
  let done = false, entered = false;
  const wasRaw = !!input.isRaw, wasFlowing = input.readableFlowing === true;
  return new Promise((resolveRun, rejectRun) => {
    const cleanup = () => {
      input.removeListener('keypress', onKey);
      input.removeListener('end', onEnd);
      input.removeListener('error', onError);
      screen.removeListener('resize', onResize);
      screen.removeListener('error', onError);
      for (const [name, listener] of signalListeners) signals.removeListener(name, listener);
      let failure;
      try { input.setRawMode(wasRaw); } catch (error) { failure = error; }
      // A fresh process.stdin is neither flowing nor explicitly paused. Leaving
      // it resumed would keep the CLI alive after restoring the terminal.
      if (!wasFlowing) input.pause();
      try { if (entered) screen.write(leaveScreen); } catch (error) { failure ??= error; }
      if (failure) throw failure;
    };
    const finish = (result, error) => {
      if (done) return;
      done = true;
      try { cleanup(); } catch (failure) { error ??= failure; }
      if (error) rejectRun(error);
      else resolveRun(result);
    };
    const redraw = () => {
      if (done) return;
      if (shell === 'bash' && view.comparison) {
        const saved = state.favorites[view.favoriteIndex];
        if (saved.version < 9 || saved.height !== 1) {
          view.comparison = false;
          view.message = 'This favorite needs zsh. Press ] to browse the next one.';
        }
      }
      frame = explorerFrame(state, view, { columns: screen.columns, rows: screen.rows, color, render: renderCached, favoritesFile, out, shell, editing: !!expected });
      // Clear each old row as well as the tail: a shorter seed, fragment or art
      // line must not leave pixels from the previous frame behind.
      screen.write(`\x1b[H\x1b[2J${frame.text}`);
    };
    const onError = (error) => finish(null, error);
    const onEnd = () => finish({ type: 'quit' });
    const onResize = () => { try { redraw(); } catch (error) { onError(error); } };
    const signalListeners = [
      ['SIGINT', () => finish({ type: 'quit', exitCode: 130 })],
      ['SIGTERM', () => finish({ type: 'quit', exitCode: 143 })],
      ['SIGHUP', () => finish({ type: 'quit', exitCode: 129 })],
      ['exit', () => { if (!done) { done = true; try { cleanup(); } catch { /* Process is already exiting. */ } } }],
    ];
    const onKey = (text, key = {}) => {
      if (done) return;
      if (key.ctrl && key.name === 'c') return finish({ type: 'quit', exitCode: 130 });
      if (key.ctrl && key.name === 'd' || key.name === 'escape' && !view.help && !view.choices && !view.widgetDraft && !view.appearance || text === 'q') return finish({ type: 'quit' });
      // Node marks a standalone Escape as Meta after the sequence timeout.
      if (key.ctrl || (key.meta && key.name !== 'escape')) return;
      try {
        view.message = '';
        const letter = text?.toLowerCase();
        if (view.appearance) {
          const menu = view.appearance;
          const count = menu.names.length;
          if (key.name === 'escape' || letter === 'a') {
            view.appearance = null;
          } else if (key.name === 'return') {
            const next = menu.choices[menu.index];
            view.message = next === state ? 'Already selected.' : 'Selection applied. u to undo.';
            state = next;
            Object.assign(view, { appearance: null, scroll: 0, focus: false, fragmentIndex: 0 });
          } else if (key.name === 'tab' && !menu.fixedTab) {
            view.appearance = appearance(state, !menu.palette);
          } else if (key.name === 'space' || text === ' ') {
            view.appearance = appearance(state, menu.palette, true);
            view.appearance.index = menu.palette ? 0 : menu.index;
          } else if (key.name === 'up' || key.name === 'down') {
            menu.index = (menu.index + (key.name === 'down' ? 1 : -1) + count) % count;
          } else if (key.name === 'pagedown' || key.name === 'pageup') {
            const step = key.name === 'pagedown' ? frame.visibleRows : -frame.visibleRows;
            menu.index = Math.min(count - 1, Math.max(0, menu.index + step));
          }
          return redraw();
        }
        if (view.widgetDraft) {
          if (key.name === 'escape') {
            view.widgetDraft = null;
          } else if (key.name === 'return') {
            const next = explorerAction(state, { type: 'set-widgets', widgets: view.widgetDraft.active });
            view.message = next === state ? 'Widgets unchanged.' : 'Widgets applied. u to undo.';
            state = next;
            view.widgetDraft = null;
          } else view.widgetDraft = editWidgets(view.widgetDraft, key.name);
          return redraw();
        }
        if (view.choices) {
          const count = view.choices.length;
          if (key.name === 'escape' || letter === 'g') {
            view.choices = null;
          } else if (key.name === 'space' || text === ' ') {
            view.choices = explorerChoices(state);
            view.choiceIndex = 0;
          } else if (key.name === 'up' || key.name === 'down') {
            view.choiceIndex = (view.choiceIndex + (key.name === 'up' ? -1 : 1) + count) % count;
          } else if (key.name === 'return' || /^[1-6]$/.test(text)) {
            state = view.choices[key.name === 'return' ? view.choiceIndex : Number(text) - 1];
            Object.assign(view, { choices: null, scroll: 0, focus: false, fragmentIndex: 0, message: 'Prompt selected. u to undo.' });
          }
          return redraw();
        }
        if (text === '?' || view.help && key.name === 'escape') {
          view.help = !view.help;
          view.helpScroll = 0;
          return redraw();
        }
        if (view.help && ['down', 'up', 'pagedown', 'pageup'].includes(key.name)) {
          const step = key.name.startsWith('page') ? frame.visibleRows : 1;
          const delta = key.name.endsWith('down') ? step : -step;
          view.helpScroll = Math.max(0, Math.min(frame.previewRows - frame.visibleRows, view.helpScroll + delta));
          return redraw();
        }
        view.help = false;
        const type = { m: 'engine', n: 'user', d: 'path', b: 'background', t: 'clock', w: 'widgets', u: text === 'U' ? 'redo' : 'undo' }[letter];
        if (letter === 'a') {
          Object.assign(view, { appearance: appearance(state), comparison: false });
        } else if (letter === 'i') {
          if (state.current.version < 10) view.message = 'The widget editor needs a version 10 prompt.';
          else {
            view.comparison = false;
            view.widgetDraft = { version: state.current.version, index: 0, active: [...state.current.widgets] };
          }
        } else if (letter === 'g') {
          Object.assign(view, { choices: explorerChoices(state), choiceIndex: 0, comparison: false });
        } else if (type) {
          const next = explorerAction(state, { type, reverse: !!key.shift });
          view.message = next === state ? 'Nothing to ' + type + '.' : changeMessage(next, type);
          if (next.current.engine !== state.current.engine) Object.assign(view, { focus: false, fragmentIndex: 0 });
          state = next;
          Object.assign(view, { comparison: false, scroll: 0 });
        } else if (key.name === 'space' || text === ' ' || letter === 'r') {
          state = explorerAction(state, { type: 'reroll' });
          view.message = 'u undo   U redo';
          Object.assign(view, { comparison: false, scroll: 0, fragmentIndex: Math.min(view.fragmentIndex, Math.max(0, explorerFragments(state.current).length - 1)) });
        } else if (['s', 'l', 'c'].includes(letter)) {
          const target = { s: 'shape', l: 'layout', c: 'colors' }[letter];
          state = explorerAction(state, { type: 'pin', target });
          view.comparison = false;
          view.message = `${target[0].toUpperCase() + target.slice(1)} ${state.pins[target] ? 'pinned' : 'released'}.`;
        } else if (key.name === 'up' || key.name === 'down') {
          const count = explorerFragments(state.current).length;
          if (count) {
            view.fragmentIndex = (view.fragmentIndex + (key.name === 'down' ? 1 : -1) + count) % count;
            view.focus = true;
          }
          view.comparison = false;
        } else if (letter === 'v') {
          view.focus = !view.focus;
          view.comparison = false;
          if (!color && view.focus) view.message = 'Fragment dimming needs color. Bounds are shown above.';
        } else if (letter === 'p') {
          const fragment = explorerFragments(state.current)[view.fragmentIndex];
          if (fragment) {
            state = explorerAction(state, { type: 'pin', target: 'fragment', id: fragment.id });
            view.message = `${fragment.label} ${state.pins.fragments.includes(fragment.id) ? 'pinned' : 'released'}.`;
          } else view.message = 'Individual fragment pins are available for assembly designs.';
          view.comparison = false;
        } else if (letter === 'f') {
          const next = explorerAction(state, { type: 'favorite' });
          if (favoritesFile) saveFavorites(favoritesFile, next.favorites);
          const added = next.favorites.length > state.favorites.length;
          state = next;
          if (added) view.favoriteIndex = state.favorites.length - 1;
          view.message = added ? `Favorite ${state.favorites.length} saved${favoritesFile ? ` to ${favoritesFile}` : ' for this session'}.` : 'This design is already saved, or the favorites library is full.';
        } else if (text === '[' || text === ']' || key.name === 'left' || key.name === 'right') {
          const count = state.favorites.length;
          if (count) {
            const direction = text === '[' || key.name === 'left' ? -1 : 1;
            view.favoriteIndex = (view.favoriteIndex + direction + count) % count;
            view.comparison = true; view.scroll = 0;
          } else view.message = 'Press f to keep a favorite first.';
        } else if (key.name === 'tab') {
          if (state.favorites.length) { view.comparison = !view.comparison; view.scroll = 0; }
          else view.message = 'Press f to keep a favorite first.';
        } else if (key.name === 'return') {
          if (view.comparison && state.favorites.length) {
            state = explorerAction(state, { type: 'load-favorite', index: view.favoriteIndex });
            Object.assign(view, { comparison: false, focus: false, scroll: 0, fragmentIndex: 0, message: 'Favorite is now current. Pins cleared.' });
          }
        } else if (key.name === 'pageup' || key.name === 'pagedown') {
          const amount = Math.max(1, (frame?.visibleRows ?? 1) - 1);
          view.scroll = Math.max(0, Math.min(Math.max(0, (frame?.previewRows ?? 1) - (frame?.visibleRows ?? 1)), view.scroll + (key.name === 'pagedown' ? amount : -amount)));
        } else if (letter === 'e') {
          const source = compileFor(state.current, shell);
          if (out) return finish({ type: 'export', ...savePrompt(out, source, { force, expected }) });
          return finish({ type: 'export', source });
        } else view.message = 'Press ? to see all keys.';
      } catch (error) {
        view.message = error.code === 'EEXIST' ? 'Output file already exists. Use --force to replace it.' : error.message;
      }
      try { redraw(); } catch (error) { onError(error); }
    };
    try {
      emitKeypressEvents(input);
      input.on('keypress', onKey);
      input.on('end', onEnd);
      input.on('error', onError);
      screen.on('resize', onResize);
      screen.on('error', onError);
      for (const [name, listener] of signalListeners) signals.on(name, listener);
      input.setRawMode(true);
      entered = true;
      screen.write(enterScreen);
      redraw();
      input.resume();
    } catch (error) { onError(error); }
  });
}
