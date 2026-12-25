import { miniature, stroke } from './miniature.js';
import { braille, clamp, grid, mix, ramp } from './raster.js';

const across = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const cell = (ch, fg, bg) => bg ? { ch, fg, bg } : { ch, fg };
const midpoint = (a, b) => (a + b) / 2;
const tiny = { '◦': '.', '◉': 'O', '●': 'o', '◐': '(', '◑': ')', '◒': 'u', '◓': 'n' };
const leaves = {
  reflect: '◜◝◟◞◐◑',
  marks: { geometric: ['❀', '·', '✦'], granular: ['·', '◦', '·'] },
  ascii: { ...tiny, '◜': '/', '◝': '\\', '◟': '\\', '◞': '/', '❧': '(', '☙': ')', '⚘': 'Y', '♧': 'o', '♣': '&' },
};
const glass = {
  reflect: '◖◗◐◑',
  marks: { geometric: ['◇', '◆', '◈'], granular: ['·', '▸', '▪'] },
  ascii: { ...tiny, '◈': '@', '◆': '+', '◇': 'o', '▛': '[', '▜': ']', '▙': '[', '▟': ']' },
};
const water = {
  reflect: '◂▸◁▷◐◑/\\',
  marks: { geometric: ['◦', '·', '≈'], granular: ['·', '°', '∿'] },
  ascii: { ...tiny, '◂': '<', '▸': '>', '◁': '<', '▷': '>', '⊙': 'o' },
};
export const garden = (config) => miniature(config, flowers, leaves);
export const prism = (config) => miniature(config, facets, glass);
export const tide = (config) => miniature(config, sea, water);

// Fit a subject (the largest flower, a fish or a curl of surf) fully inside
// one cut. The rest of the image is free to travel behind a live word.
function opening(total, cuts) {
  const width = Math.max(...cuts);
  const x = cuts.slice(cuts.indexOf(width)).reduce((n, v) => n - v, total);
  return { x, width };
}

// Place blossoms a few columns apart. Each stem meets its neighbours at a
// common runner. On one row the runner can dip to a single dot between heads.
// A garland hangs from its ends, while a spray has a single root and fans out.
function flowers({ width, rows, cuts, rng, ornament, inks, symmetry, detail, density, weight, fragments }) {
  const kind = rng.pick(['garland', 'orchard', 'spray', 'lotus', 'meadow']);
  const { x: start, width: span } = opening(width, cuts);
  const mirror = symmetry === 'mirror' && !start;
  const middle = Math.floor((width - 1) / 2);
  const focus = mirror ? middle : start + Math.floor((span - 1) * (0.3 + rng.next() * 0.55));
  const root = kind === 'spray' && !mirror ? (focus < width / 2 ? width - 1 : 0) : focus;
  const pitch = Math.max(2, Math.round(5 - density - detail - Math.min(fragments, 5) / 4));
  const options = {
    garland: ['✿', '❀', '❁'], orchard: ['♣', '♧', '❦'], spray: ['❉', '✳', '❋'],
    lotus: ['✿', '❀', '✾'], meadow: ['⚘', '❀', '✿'],
  };
  const bloom = ornament.pick(options[kind]);
  const bud = ornament.pick(['◦', '°', '✧']);
  const w = width * 2, h = rows * 4;
  const dots = grid(w, h);
  const wash = ramp([inks.deep, inks.a, inks.b, inks.light], width);
  const pen = (x) => wash[Math.floor(x / 2)];
  const lean = rng.chance(0.5) ? 1 : -1;
  const direction = (x) => x < focus ? -1 : 1;
  const base = (t) => kind === 'garland' ? 0.3 + (h - 1.3) * 4 * t * (1 - t)
    : kind === 'lotus' ? h - 1 - 1.1 * Math.abs(Math.cos(t * Math.PI * 2))
    : Math.min(h - 1, h - 1.25 - (0.3 + density) * Math.sin(t * 5 * lean));
  if (kind !== 'spray') {
    stroke(dots, across(w, (x) => [x, base(x / (w - 1))]), 0.54 + weight * 0.25, pen);
  }
  const heads = [];
  for (let x = 0; x < width; x++) {
    const d = Math.abs(x - focus);
    const flower = d % pitch === 0;
    const tall = flower || kind === 'spray' && (x % 2 || !x || x === width - 1);
    const t = (x + 0.5) / width;
    const y = kind === 'garland' ? base(t) : tall ? (d ? rng.next() * (h - 3) : 0) : h - 2 - rng.next();
    const foot = kind === 'spray' ? 2 * root + 0.5 : 2 * x + 0.5 - direction(x);
    const top = 2 * x + 0.5;
    const bottom = kind === 'spray' ? h - 1 : base(t);
    if (tall || kind === 'meadow' && detail + density > 0.95) {
      const bend = midpoint(foot, top) + lean * (0.4 + detail);
      stroke(dots, [[foot, bottom], [bend, midpoint(y, bottom)], [top, y]], 0.51 + 0.18 * weight, pen);
    }
    if (flower) heads.push({ x, y: Math.floor(y / 4), main: !d });
  }
  const cells = braille(dots);
  for (const { x, y, main } of heads) {
    const ch = main ? bloom : detail > 0.42 ? ornament.pick(options[kind]) : bud;
    cells[y][x] = cell(ch, main ? inks.spark : inks.a);
    for (const side of [-1, 1]) {
      const at = x + side;
      if (at < 0 || at >= width || !main && (detail < 0.65 || pitch <= 3)) continue;
      const leaf = kind === 'lotus' ? (weight < 0.4 ? '◟◞' : '◒◒')
        : kind === 'orchard' ? '◜◝' : '❧☙';
      if (kind === 'lotus' || main && (kind === 'orchard' || kind === 'garland' && detail > 0.48)) {
        cells[y][at] = cell(leaf[+(side > 0)], wash[at]);
      }
    }
  }
  return { kind, cells };
}

// A pane has one color on each vertical seam. A diagonal selects which of
// them also owns the top. Two neighbouring triangles therefore meet along
// a full edge even when the angle of the cut changes. Open seams let the
// terminal show through. Reflected seams keep their light / shadow pairing.
function facets({ width, rows, rng, ornament, inks, colors, detail, density, weight, fragments, symmetry }) {
  const kind = rng.pick(['quartz', 'lens', 'folds', 'shards', 'inlay', 'steps']);
  const pitch = Math.min(width, Math.max(2, Math.round(width / (1 + Math.min(4, fragments)) + 2 - 2 * detail)));
  const angle = rng.int(0, 1);
  const offset = rng.int(0, pitch - 1);
  const even = symmetry === 'mirror' || kind === 'lens';
  const bright = ramp([inks.a, inks.spark, inks.b], width + 1);
  const jewel = ornament.pick(['✦', '◇', '◈']);
  const cells = grid(width, rows);
  for (let y = 0; y < rows; y++) {
    const open = (x) => !x || x === width ||
      x > 1 && x < width - 1 && (x + offset + y) % pitch === 0 && (kind === 'shards' || weight < 0.24);
    const seams = across(width + 1, (x) => {
      if (open(x)) return null;
      const tone = bright[x];
      const shade = width <= 3 || open(x - 1) && open(x + 1) ? 0.16 : 0.39 + (1 - weight) * 0.23;
      return (x + angle + y) % 2 ? mix(tone, colors[6], shade)
        : mix(tone, colors[5], 0.04 + detail * 0.32);
    });
    for (let x = 0; x < width; x++) {
      const reflected = even && x >= width / 2;
      const u = reflected ? width - x - 1 : x;
      const a = seams[u], b = seams[u + 1];
      const band = u + offset + y;
      const rising = kind === 'folds' ? (band + angle) % 2
        : kind === 'shards' ? +rng.chance(0.5) : (Math.floor(band / pitch) + angle + y) % 2;
      const edge = !(a && b);
      const up = Boolean(rising) !== !a;
      let faces = up ? '◤◥' : '◣◢';
      if (kind === 'lens' && (edge || band % pitch === 0)) faces = '◗◖';
      if (kind === 'steps' || kind === 'inlay' && edge) faces = up ? '▛▜' : '▙▟';
      if (kind === 'quartz' && edge && weight < 0.4) faces = up ? '╱╲' : '╲╱';
      const ch = faces[+(reflected !== !a)];
      const inset = kind === 'inlay' && !edge && band % pitch === 0;
      if (inset) cells[y][x] = cell(jewel, inks.spark, colors[6]);
      else if (detail + density > 1.22 && !edge && band % pitch === 1) {
        cells[y][x] = cell('▞▚'[+(up !== reflected)], a, b);
      } else cells[y][x] = cell(ch, a ?? b, a && b);
    }
  }
  return { kind, cells };
}

// Advect points sideways as well as vertically. A crest can turn over and
// double back on itself, leaving a pocket of air in the face of a breaker.
// The line and the foam share the same path, even on a four-dot-high strip.
function sea({ width, rows, cuts, rng, ornament, inks, detail, density, weight, fragments, glyphs }) {
  const { x: start, width: span } = opening(width, cuts);
  const kind = rng.pick(['breaker', 'foam', 'eddy', 'swell', 'sail', ...(span >= 3 ? ['shoal', 'shoal'] : [])]);
  const flip = rng.chance(0.5) ? -1 : 1;
  const w = width * 2, h = rows * 4;
  const pitch = clamp(w / (1 + Math.min(fragments, 5) * (0.3 + 0.24 * density)), 5, 12);
  const anchor = start + Math.floor(span / 2);
  const gain = kind === 'swell' ? 0.48 : kind === 'foam' ? 0.95 : 1.35;
  const lift = kind === 'shoal' || kind === 'sail' ? 0.28 : 0.72 + 0.28 * weight;
  const phase = rng.next() * Math.PI;
  const wave = (x, second) => {
    const t = (x - anchor * 2) / pitch * Math.PI * 2;
    const angle = t + (second ? Math.PI * 0.75 : 0);
    const swell = 0.86 + 0.14 * Math.cos(t / 3 + phase);
    const crest = Math.cos(angle) * swell;
    const dx = gain * pitch / (2 * Math.PI) * Math.sin(angle + 0.48 * flip);
    const y = (kind === 'sail' ? 1.69 : 1) * (1 - lift * crest) * (h - 1) / 2;
    return [x - dx, second ? (h + y) / 2 - 0.5 : y];
  };
  if (kind === 'swell') {
    // Keep two water levels visible in the same cell. The underside of the
    // wave deepens towards the bottom, and shines through the next crest.
    const cells = grid(width, rows);
    const wash = ramp([inks.b, inks.spark, inks.a], width);
    for (let x = 0; x < width; x++) {
      const depth = (h - wave(2 * x + 0.5, false)[1]) * 2;
      for (let y = 0; y < rows; y++) {
        const level = clamp(Math.round(depth + detail * Math.sin(x * 2) - (rows - y - 1) * 8), 0, 8);
        if (!level) continue;
        const bg = weight > 0.6 || level > 4 ? inks.shadow : null;
        cells[y][x] = cell(' ▁▂▃▄▅▆▇█'[level], wash[x], bg);
      }
    }
    return { kind, cells };
  }
  const dots = grid(w, h);
  const wash = ramp([inks.b, inks.a, inks.light, inks.spark], h).reverse();
  const pen = (_, y) => wash[y];
  const path = (second) => across(w * 6 + 33, (i) => wave(i / 6 - 3, second));
  const crest = path(false);
  if (kind === 'breaker' && detail > 0.45) {
    for (const [x, y] of crest) {
      const u = Math.round(x);
      if (u < 0 || u >= w) continue;
      for (let v = Math.ceil(y + 1); v < h; v++) {
        if ((u + v) % 2 || weight > 0.65) dots[v][u] = inks.deep;
      }
    }
  }
  if (kind === 'eddy' || detail > 0.72 && kind !== 'sail') stroke(dots, path(true), 0.48 + density * 0.18, () => inks.b);
  stroke(dots, crest, 0.54 + 0.22 * weight, pen);
  if (kind === 'foam') {
    for (let x = 0; x < w; x++) {
      const y = Math.round(wave(x, false)[1] - 2);
      if (dots[y] && rng.chance(0.3 + detail / 2)) dots[y][x] = inks.spark;
    }
  }
  const cells = braille(dots, (ink) => wash.indexOf(ink) < 0 ? 0 : h - wash.indexOf(ink));
  const row = kind === 'sail' ? rows - 1 : Math.floor(rows / 2);
  if (rows === 1 && glyphs === 'ascii') {
    for (let x = 0; x < width; x++) {
      const y = wave(2 * x, false)[1];
      const rise = y - wave(2 * x + 1, false)[1];
      cells[row][x] = cell(Math.abs(rise) > 0.64 ? rise > 0 ? '/' : '\\' : y < 1 ? '^' : y > 2 ? '_' : '~', pen(x, Math.round(y)));
    }
  }
  if (kind === 'eddy') {
    cells[row][anchor] = cell(detail < 0.44 ? '○' : ornament.pick(['⊙', '◎']), inks.spark);
  }
  if (kind === 'foam' && span > 2) {
    cells[0][anchor + flip] = cell(detail > 0.63 ? '◦' : '°', inks.light);
  }
  if (kind === 'sail') {
    const mast = start + rng.int(0, span - 2);
    const raised = rows > 1 ? row - 1 : row;
    cells[raised][mast] = cell('◢', flip > 0 ? inks.light : inks.a);
    cells[raised][mast + 1] = cell('◣', flip < 0 ? inks.light : inks.a);
    if (rows > 1) {
      cells[row][mast] = cell('◥', inks.b);
      cells[row][mast + 1] = cell('◤', inks.b);
    }
    const sun = mast - start > 0 ? mast - 1 : mast + 2;
    if (sun < start + span) cells[0][sun] = cell(detail > 0.46 ? '◉' : '●', inks.spark);
  }
  if (kind === 'shoal') {
    const body = ornament.pick(['◉', '⊙', '◑']);
    const center = start + rng.int(1, span - 2);
    cells[row][center - flip] = cell(flip > 0 ? '◂' : '▸', inks.a);
    cells[row][center] = cell(body, inks.spark);
    cells[row][center + flip] = cell(flip > 0 ? '▷' : '◁', inks.a);
    const bubble = center + 2 * flip;
    if (bubble >= start && bubble < start + span) cells[row][bubble] = cell(detail > 0.5 ? '◦' : '°', inks.light);
  }
  return { kind, cells };
}
