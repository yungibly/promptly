import { miniature } from './miniature.js';
import { Scene, left } from '../scene.js';
import { random } from '../random.js';
import { ramp, mix, palette, silhouettes, halftone, emit, stretch, fixed, smooth, clamp, occupied, grid } from './raster.js';
import { fbm } from './noise.js';
import { roles, line, clearance, paint, marker } from './stage.js';
import { compact } from './compact.js';

const contrast = (n, k = 2.2) => clamp(0.5 + (n - 0.5) * k);

// Layered ridges in eighth-block precision. Far layers are drawn first; each
// fades toward the dark ground below its crest, so land dissolves downward.
function horizon(rng, material, { cols, rows, complexity, colors, valley }) {
  const count = 2 + Math.min(3, Math.floor(rng.next() * (1 + complexity / 2.5)));
  const shape = rng.pick(['smooth', 'ridged', 'dunes', 'swell']);
  const inks = ramp(colors.stops, count + 1).slice(1);
  if (material.chance(0.5)) inks.reverse();
  // Paper-cut layers stay flat; atmospheric layers sink toward the ground.
  const fall = material.chance(0.5) ? 0 : 0.8 + material.next() * 2;
  const layers = Array.from({ length: count }, (_, i) => {
    const noise = fbm(rng, shape === 'ridged' ? 2 + Math.ceil(complexity / 3) : 2);
    const scale = cols / (shape === 'dunes' || shape === 'swell' ? 2 + rng.next() * 4 : 1.2 + rng.next() * 4), phase = rng.next() * 60;
    const top = rows * (0.02 + 0.55 * i / count), amp = rows * (0.75 - 0.35 * i / count);
    const ridge = (x) => {
      let n = contrast(noise(x / scale + phase));
      if (shape === 'ridged') n = 1 - Math.abs(2 * n - 1) ** 0.8;
      if (shape === 'dunes') n = (1 - Math.abs(Math.sin(x / scale * 2 + phase))) * 0.7 + n * 0.3;
      if (shape === 'swell') n = (Math.sin(x / scale * 5 + phase + Math.sin(x / scale * 2)) + 1) / 2 * 0.6 + n * 0.4;
      return Math.max(top + amp * (1 - n), valley(x));
    };
    // Color depends on the row only, so equal neighbors coalesce into runs.
    const color = fall ? (y) => mix(inks[i], colors.ground, clamp(Math.floor(y - top) / (rows * fall / count + 1)) * 0.8) : () => inks[i];
    return { ridge, color };
  });
  return { traits: { form: 'horizon', shape, layers: count }, layersAt: (x) => layers.map((l) => ({ top: l.ridge(x), color: l.color })) };
}

// Ripples as braille halftone: density carries the wave, foreground color
// its strength. They spread from the text (or the input marker) and fade.
function ripples(rng, { cols, rows, text }) {
  const h = rows * 2, c = text ? { x: text.center, y: text.middle } : { x: 1, y: h + 1 };
  const wavelength = 3 + rng.next() * 4, reach = cols * (0.4 + rng.next() * 0.6), sharp = 0.6 + rng.next() * 1.6;
  const second = rng.chance(0.35) ? { x: cols * (0.6 + rng.next() * 0.35), y: rng.next() * h } : null;
  const ring = (p, x, y) => { const d = Math.hypot(x - p.x, (y - p.y) * 1.1); return [((Math.cos(d * 6.283 / wavelength) + 1) / 2) ** sharp, clamp(1.3 - d / reach)]; };
  return { kind: second ? 'interference' : 'rings', value: (x, y) => {
    const [a, fa] = ring(c, x, y);
    if (!second) return a * fa;
    const [b, fb] = ring(second, x, y);
    return Math.max(a * fa, b * fb * 0.8) * (0.6 + 0.4 * a * b);
  } };
}

// A panorama in eighths of a cell. Two out-of-phase silhouettes alternate
// which one owns the skyline. Where the skyline reaches the row above, use
// both inks in the cell below to put the foothills in front of the peaks.
function landscape({ width, rows, rng, ornament, inks, symmetry, density, fragments, weight, detail }) {
  const kind = rows > 1 ? rng.pick(['alpine', 'dunes', 'skyline'])
    : rng.pick(['alpine', 'alpine', 'dunes', 'skyline', 'haze', ...(width > 3 ? ['moonrise'] : [])]);
  const mirrored = symmetry === 'mirror';
  const period = Math.max(5, width / Math.min(fragments + 1, 1 + Math.floor(width / rng.int(6, 10))));
  const shift = rng.next() * period;
  const steps = 4 + Math.round(detail * 6);
  const mist = ramp([inks.deep, inks.b, inks.a], steps), sun = ramp([inks.a, inks.light], steps);
  if (kind === 'haze') {
    // A low mass of ordered dots grading up into solid eighth blocks.
    const flip = rng.chance(0.5);
    const weightAt = (x) => mirrored ? 1 - Math.abs(2 * x / width - 1) : flip ? 1 - x / width : x / width;
    const cells = halftone(width, 1, (x, y) => 0.18 + 0.68 * weightAt(x) + 0.09 * Math.sin(x + y * (2 + 5 * detail)),
      (_, x) => mist[Math.round((steps - 1) * weightAt(x + 0.5))]);
    for (let x = 0; x < width; x++) {
      const t = weightAt(x + 0.5);
      if (t >= 0.65 || !cells[0][x]) cells[0][x] = { ch: '▂▃▄▅▆▇█'[Math.round(t * 6)], fg: sun[Math.round(t * (steps - 1))] };
    }
    return { kind, cells };
  }
  const cells = grid(width, rows);
  const total = rows * 8;
  const profile = (x, scale) => {
    const t = (x / period + shift) / scale;
    const v = 1 - Math.abs(t - Math.round(t)) * 2;
    return kind === 'dunes' ? (1 - Math.cos(v * Math.PI)) / 2 : v;
  };
  const buildings = [];
  for (let x = 0; x < width;) {
    const span = rng.int(1, detail > 0.5 ? 2 : 3);
    const rise = rng.next();
    for (let i = 0; i < span; i++) buildings[x++] = rise;
  }
  for (let i = 0; i < width; i++) {
    const x = mirrored ? Math.min(i, width - i - 1) : i;
    const p = kind === 'skyline' ? buildings[x] : profile(x, 1);
    const q = profile(x + period / 3, 0.71);
    const edge = Math.min(1, (1 + Math.min(i, width - i - 1)) / Math.min(4, width / 3));
    const crest = p * (0.88 + 0.12 * density) + 0.09 * detail * Math.sin(x * 2.3);
    const far = Math.round(total * (0.2 + edge * (0.65 + 0.15 * weight) * crest));
    const near = Math.round(total * (0.12 + edge * (0.36 + weight * 0.2) * q));
    const back = mist[Math.round((steps - 1) * clamp(crest))];
    const front = sun[Math.round((steps - 1) * q)];
    for (let y = 0; y < rows; y++) {
      const a = clamp(far - y * 8, 0, 8), b = clamp(near - y * 8, 0, 8);
      const lower = ' ▁▂▃▄▅▆▇█';
      if (a || b) cells[rows - y - 1][i] = a > b && a < 8
        ? { ch: lower[a], fg: back }
        : { ch: lower[b || a], fg: b ? front : back, ...(a === 8 && b && b < 8 ? { bg: back } : {}) };
    }
  }
  if (rows === 1) {
    // Very narrow crops may contain only the flat flank of a hill.
    const levels = cells[0].map((c) => ' ▁▂▃▄▅▆▇█'.indexOf(c.ch));
    if (Math.max(...levels) - Math.min(...levels) < 2) {
      const crest = Math.floor(width / 2);
      cells[0][crest] = { ch: levels[crest] > 4 ? '▂' : '▇', fg: inks.light };
    }
    if (kind === 'moonrise') {
      const x = levels[0] <= levels.at(-1) ? 0 : width - 1;
      cells[0][x] = { ch: ornament.pick(['◉', '●', '○']), fg: inks.spark };
    }
  } else {
    const sky = cells[0].flatMap((c, x) => c ? [] : [x]);
    if (sky.length) {
      const moon = rng.pick(sky);
      cells[0][moon] = { ch: ornament.pick(['○', '◉', '●']), fg: inks.spark };
      for (const x of sky) if (Math.abs(x - moon) > 2 && rng.chance(detail * 0.25)) cells[0][x] = { ch: '·', fg: inks.a };
    }
  }
  return { kind, cells };
}

export function field(config) {
  if (config.version >= 9 && config.height <= 3) return miniature(config, landscape);
  // One to three rows: a ridge, a dissolve, or the text on a gradient bed.
  if (config.height <= 3) return compact(config, 'field', { kinds: ['ridge', 'ridge', 'dissolve'], bed: true });
  const seed = config.artSeed ?? config.seed;
  const rng = random(seed, 'structure:field');
  const layout = random(config.layoutSeed ?? config.seed, 'structure:field:layout');
  const material = random(seed, 'material:field');
  const detail = random(config.ornamentSeed ?? config.seed, 'ornament:field');
  const { height, complexity } = config;
  const colors = palette(config.colors, material);
  const text = roles(config, layout);
  const scene = new Scene(height, config.glyphs);
  const inputRow = height - 1;
  // The form decides the canvas and text placement, so it is a layout choice.
  const form = inputRow >= 4 && layout.chance(0.3) ? 'ripples' : 'horizon';
  const mode = layout.chance(form === 'horizon' ? 0.45 : 0.2) ? (config.version >= 9 ? 'below' : 'inline') : 'inside';
  const rows = mode === 'below' ? inputRow - 1 : inputRow;
  const textWidth = text.reduce((sum, r) => sum + r.width + 2, -2);
  let place, cols;
  if (form === 'horizon') {
    // Up to five rows the land stays near the text; taller horizons may span.
    const from = layout.chance(0.75) ? 0 : layout.int(80, 300);
    const to = height <= 5 ? Math.min(1000, from + layout.int(450, 650)) : layout.chance(0.65) ? 1000 : layout.int(Math.max(from + 450, 700), 1000);
    // Text inside the land must fit within it; otherwise the land spans the row.
    place = stretch(from, to);
    if (mode === 'inside' && place.columns < textWidth + 4) place = stretch(0, 1000);
    cols = place.columns;
  } else {
    // The dot lattice stays exact, so ripples do not stretch; they are
    // anchored to the left edge, the center, or the right edge instead.
    cols = layout.int(Math.min(79, Math.max(48, textWidth + 20)), 79);
    const side = layout.pick(['left', 'left', 'center', 'right']);
    place = side === 'left' ? fixed(0, 0) : side === 'center' ? fixed(500, -Math.floor(cols / 2)) : fixed(1000, 1 - cols);
  }
  if (mode !== 'inside') line(text, rows, 1);
  else line(text, form === 'horizon' ? 0 : layout.int(0, rows - 1), layout.pick([1, 2, 3, layout.int(1, Math.max(1, cols - textWidth - 1))]));
  const inside = mode === 'inside' ? text : [];
  const near = clearance(inside, 1);
  const right = Math.max(...inside.map((r) => r.x + r.width), 0);
  const info = inside.length ? { center: (inside[0].x + right) / 2, middle: inside[0].row * 2 + 1, right } : null;
  const reach = 2 + rng.next() * 8;
  let cells, traits;
  if (form === 'horizon') {
    // A valley opens under text in the sky; at ground level it simply rests.
    const valley = info ? (x) => (inside[0].row + 1.25) * (1 - smooth(1, 4 + reach, near(x, inside[0].row * 2 + 1))) : () => 0;
    // Mirror symmetry becomes still water: solid land above the waterline and
    // a dotted reflection below it, broken by ripples and fading with depth.
    const water = config.symmetry === 'mirror' && rows >= 4 ? Math.floor(rows * 0.4) : 0, sky = rows - water;
    const land = horizon(rng, material, { cols, rows: sky, complexity, colors, valley });
    cells = silhouettes(cols, sky, land.layersAt);
    if (water) {
      const inks = ramp([colors.ground, ...colors.stops], 6).slice(1);
      cells.push(...halftone(cols, water, (x, y) => {
        const depth = y / 2, layers = land.layersAt(x + Math.sin(y * 1.9 + x * 0.15) * 0.9);
        const index = layers.findLastIndex((layer) => sky - depth >= layer.top);
        return index < 0 ? 0 : (0.2 + 0.45 * (index + 1) / layers.length) * (1 - depth / (water + 1));
      }, (v) => inks[clamp(Math.floor(v * 5), 0, 4)]));
    }
    traits = { ...land.traits, water };
  } else {
    const field = ripples(rng, { cols, rows, text: info });
    // Density already carries the value; inks stay in the luminous half.
    const steps = 3 + Math.floor(complexity / 3), inks = ramp([colors.stops[1], ...colors.stops.slice(2), colors.accents[1]], steps);
    const gain = 1.2 + (config.weight ?? 0.5) * 0.8, edge = Math.max(4, cols * 0.12);
    const value = (x, y) => {
      if (inside.length && near(x, y) < 1.2) return 0;
      return clamp(field.value(x, y) * gain * smooth(1.2, 1.2 + reach, inside.length ? near(x, y) : 99)
        * (place.at(0).at === 0 ? 1 : smooth(0, edge, x)) * (place.at(0).at === 1000 ? 1 : smooth(cols, cols - edge, x)));
    };
    cells = halftone(cols, rows, value, (v) => inks[clamp(Math.floor(v * steps), 0, steps - 1)]);
    traits = { form: 'ripples', kind: field.kind, steps };
  }
  for (const role of inside) for (let x = role.x - 1; x <= role.x + role.width; x++) if (cells[role.row]?.[x]) cells[role.row][x] = null;
  emit(scene, cells, place);
  paint(scene, text, (role) => role.row === rows ? left(role.x) : place.at(role.x));
  const markerX = mode === 'inline' ? Math.max(...text.map((r) => r.x + r.width), 0) + 2 : layout.pick([0, 0, 1]);
  const cursor = marker(scene, inputRow, markerX, detail);
  return {
    scene, cursor, rightPrompt: '',
    program: {
      engine: 'field/1',
      traits: { ...traits, mode, palette: colors.family },
      derivation: { columns: cols, rows, roles: text.map(({ role, row, x, width }) => ({ role, row, x, width })) },
      stats: { occupiedCells: occupied(cells) },
    },
  };
}
