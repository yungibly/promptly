import { miniature } from './miniature.js';
import { Scene } from '../scene.js';
import { random } from '../random.js';
import { ramp, palette, halfBlocks, braille, emit, fixed, clamp, occupied, grid } from './raster.js';
import { roles, line, paint, marker } from './stage.js';
import { compact } from './compact.js';

// Elementary cellular automata. Time runs away from a source: down from the
// live text, up from the input marker, or rightward out of the text. Even
// rules keep empty space empty, so negative space survives every generation.
const SEEDED = [18, 22, 26, 30, 60, 90, 102, 110, 122, 126, 146, 150, 154, 182];
const RANDOM = [18, 22, 30, 54, 60, 62, 86, 102, 106, 110, 122, 124, 126, 146, 150, 154];

export function evolve(rule, init, generations, wrap = false) {
  const out = [init];
  for (let g = 1; g < generations; g++) {
    const row = out[g - 1], n = row.length;
    out.push(row.map((c, i) => {
      const l = i > 0 ? row[i - 1] : wrap ? row[n - 1] : 0, r = i < n - 1 ? row[i + 1] : wrap ? row[0] : 0;
      return (rule >> (l << 2 | c << 1 | r)) & 1;
    }));
  }
  return out;
}

// A periodic source, evolved on a ring so there is no seam at the edges.
// Mirror some histories at their base to close the growing triangles. The
// quarter blocks keep a two-by-two neighbourhood visible even on one line.
function lattice({ width, rows, rng, inks, density, fragments, weight, detail, symmetry }) {
  const fine = rows === 1 && rng.chance(0.28);
  const w = width * 2, h = rows * (fine ? 4 : 2);
  const kind = rows > 1 && rng.chance(0.55) ? 'crystals' : fine ? 'filament' : 'triangles';
  const generations = kind === 'crystals' ? rows : h;
  const mirror = symmetry === 'mirror';
  let rule, history;
  // Avoid dead rows, solid bars and long holes. The last candidate is an
  // alternating point and triplet pattern that survives at every scale.
  for (let attempt = 0; attempt <= 12; attempt++) {
    const last = attempt === 12;
    const period = last ? 4 : clamp(Math.round(w / (fragments + 1) + rng.int(-3, 2)), 4, rng.int(6, 13));
    const source = Array(period).fill(0);
    source[0] = 1;
    if (!last) for (let i = rng.int(2, 4); i < period - 1; i += rng.int(2, 4)) {
      source[i] = 1;
      if (rng.chance(density * detail)) source[i + 1] = 1;
    }
    rule = last ? 150 : rng.pick(detail > 0.6 ? [30, 54, 86, 110, 124] : [18, 22, 90, 126, 150]);
    const warmup = last ? 0 : rng.int(0, 3);
    const roll = last ? 0 : rng.int(0, period - 1);
    history = evolve(rule, source, generations + warmup, true).slice(warmup).map((row) =>
      Array.from({ length: w }, (_, x) => row[((mirror ? Math.min(x, w - 1 - x) : x) + roll) % period]));
    if (kind === 'crystals') history.push(...[...history].reverse());
    const mass = history.flat().filter(Boolean).length / (w * h);
    const holes = history[0].map((_, x) => history.some((row) => row[x]) ? '1' : '0').join('');
    const varies = history.some((row) => row.slice(2).some((value, x) => value !== row[x]));
    const gaps = holes.startsWith('00') || holes.endsWith('00') || holes.includes('000');
    if (varies && !gaps && mass > 0.24 && mass < 0.69 && history.every((row) => row.includes(1) && row.includes(0))) break;
  }
  const steps = 4 + Math.round(detail * 6);
  const colors = ramp([inks.b, inks.light, inks.a], steps);
  if (fine) {
    const dots = history.map((line) => line.map((bit, x) => bit ? colors[Math.round((steps - 1) * x / (w - 1))] : null));
    return { kind, rule, cells: braille(dots) };
  }
  const cells = Array.from({ length: rows }, (_, y) => Array.from({ length: width }, (_, x) => {
    const a = history[2 * y], b = history[2 * y + 1], i = x * 2;
    const bits = a[i] | a[i + 1] << 1 | b[i] << 2 | b[i + 1] << 3;
    const ch = ' ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█'[bits];
    const fg = colors[Math.round((steps - 1) * (x + y) / (width + rows - 2))];
    if (weight > 0.68) return { ch, fg, bg: inks.shadow };
    return bits ? { ch, fg } : null;
  }));
  return { kind, rule, cells };
}

export function automaton(config) {
  if (config.version >= 9 && config.height <= 3) return miniature(config, lattice);
  // One to three rows: a strip of generations, seeded where the text is.
  if (config.height <= 3) return compact(config, 'automaton', { kinds: ['automaton'] });
  const seed = config.artSeed ?? config.seed;
  const rng = random(seed, 'structure:automaton');
  const layout = random(config.layoutSeed ?? config.seed, 'structure:automaton:layout');
  const material = random(seed, 'material:automaton');
  const detail = random(config.ornamentSeed ?? config.seed, 'ornament:automaton');
  const { height } = config;
  const colors = palette(config.colors, material);
  const text = roles(config, layout);
  const scene = new Scene(height, config.glyphs);
  const textWidth = text.reduce((sum, r) => sum + r.width + 2, -2);
  const fine = material.chance(0.15);
  const px = fine ? 2 : 1, py = fine ? 4 : 2;
  const inputRow = height - 1;
  const flow = layout.pick(['down', 'down', 'up', 'right']);
  const rows = config.version >= 9 && flow === 'up' ? inputRow - 1 : inputRow;
  // Lay out text before the automaton, so its cells are the sources.
  let cols, start = 0;
  if (flow === 'right') {
    const row = layout.int(0, rows - 1);
    start = line(text, row, 1) + 2;
    cols = layout.int(Math.min(79 - start, 24), height <= 5 ? Math.min(79 - start, 32) : 79 - start);
    if (config.version >= 9) {
      // Put text after the fixed lattice. A short path can then end the row.
      start = 0;
      line(text, row, cols + 1);
    }
  } else {
    // Up to five rows the strip stays near the text; taller runs may widen.
    if (flow === 'down') line(text, 0, layout.pick([1, 2, 4]));
    else line(text, rows, 1);
    cols = layout.int(Math.min(79, Math.max(40, textWidth + 20)), height <= 5 ? Math.min(79, Math.max(40, textWidth + 24)) : 79);
  }
  const markerX = flow === 'up' && config.version < 9 ? textWidth + 3 : layout.pick([0, 0, 1]);
  // The lattice: one cell per sub-pixel column (or per sub-pixel row when time
  // runs rightward). Sources come from the text and the marker positions.
  const seeded = rng.chance(flow === 'right' ? 0.3 : 0.6);
  const top = flow === 'down' ? 1 : 0, artRows = flow === 'down' ? rows - 1 : rows;
  const width = flow === 'right' ? artRows * py : cols * px;
  const generations = flow === 'right' ? cols * px : artRows * py;
  const init = Array(width).fill(0);
  if (seeded) {
    if (flow === 'down' || config.version >= 9 && flow === 'up') {
      const mode = rng.pick(['center', 'ends', 'span']);
      for (const role of text) {
        const a = role.x * px, b = (role.x + role.width) * px - 1;
        if (mode === 'center') init[Math.floor((a + b) / 2)] = 1;
        else if (mode === 'ends') { init[a] = 1; init[b] = 1; }
        else for (let i = a; i <= b; i++) init[i] = rng.chance(0.35) ? 1 : 0;
      }
    } else if (flow === 'up') init[markerX * px] = 1;
    else for (let i = 0; i < width; i += rng.int(2, 6)) init[i] = 1;
  } else for (let i = 0; i < width; i++) init[i] = rng.chance(0.2 + config.density * 0.6) ? 1 : 0;
  // Some rules collapse into a solid bar or die out from a given start. Try
  // a few rules from the same stream and keep the first living texture.
  let rule, history;
  for (let attempt = 0; attempt < 6; attempt++) {
    rule = rng.pick(seeded ? SEEDED : RANDOM);
    history = evolve(rule, init, generations);
    const live = history.flat().filter(Boolean).length / (width * generations);
    if (live > (seeded ? 0.03 : 0.08) && live < 0.62) break;
  }
  // Color follows time: bright at the source, receding into the palette's dark.
  const steps = 4 + Math.floor(config.complexity / 2);
  const inks = ramp([...colors.stops].reverse(), steps);
  const ink = (g) => inks[clamp(Math.floor(g / generations * steps), 0, steps - 1)];
  const sub = grid(flow === 'right' ? generations : width, flow === 'right' ? width : generations);
  for (let g = 0; g < generations; g++) for (let i = 0; i < width; i++) {
    if (!history[g][i]) continue;
    if (flow === 'right') sub[i][g] = ink(g);
    else sub[flow === 'up' ? generations - 1 - g : g][i] = ink(g);
  }
  const cells = fine ? braille(sub) : halfBlocks(sub);
  const place = fixed(0, flow === 'right' ? start : 0);
  emit(scene, cells, place, top);
  paint(scene, text);
  const cursor = marker(scene, inputRow, markerX, detail);
  return {
    scene, cursor, rightPrompt: '',
    program: {
      engine: 'automaton/1',
      traits: { rule, flow, seeded, render: fine ? 'braille' : 'half', palette: colors.family },
      derivation: { columns: cols, generations, lattice: width, roles: text.map(({ role, row, x, width }) => ({ role, row, x, width })) },
      stats: { occupiedCells: occupied(cells), live: history.flat().filter(Boolean).length },
    },
  };
}
