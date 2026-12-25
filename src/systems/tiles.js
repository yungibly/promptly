import { miniature } from './miniature.js';
import { Scene, left } from '../scene.js';
import { random } from '../random.js';
import { materials } from '../ornaments.js';
import { ramp, mix, palette, emit, fixed, smooth, clamp, occupied, grid } from './raster.js';
import { fbm } from './noise.js';
import { roles, line, clearance, paint, marker } from './stage.js';
import { compact } from './compact.js';
import { texture } from './texture.js';

// Tile fields: every cell chooses a tile from local rules, and the pattern
// emerges from neighbors agreeing. Contours use marching squares on corner
// values, so every line continues into the next cell. The maze is the classic
// diagonal 10-PRINT.
const N = 1, E = 2, S = 4, W = 8;

// A smooth field sampled at cell corners (square units). The live text sits on
// a plateau, so contour lines ring it instead of running through it.
function terrain(rng, cols, rows, complexity, fragments) {
  const source = rng.pick(['noise', 'strata', 'strata', 'peaks']);
  if (source === 'strata') {
    // Sediment: mostly a function of depth, folded by low-frequency noise.
    const n = fbm(rng, 2), fold = 0.2 + rng.next() * 0.5, scale = 8 + rng.next() * 20;
    return { source, f: (x, y) => clamp(y / (rows * 2) * 0.9 + (n(x / scale, y / 9) - 0.5) * fold * 2 + 0.05) };
  }
  if (source === 'noise') {
    const n = fbm(rng, 1 + Math.floor(complexity / 5)), scale = 9 + rng.next() * 22;
    return { source, f: (x, y) => clamp(0.5 + (n(x / scale, y / scale) - 0.5) * 2.4) };
  }
  const peaks = Array.from({ length: clamp(fragments, 1, 4) }, () => ({ x: rng.next() * cols, y: rng.next() * rows * 2, r: rows + rng.next() * cols / 3 }));
  return { source, f: (x, y) => clamp(peaks.reduce((sum, p) => sum + Math.exp(-((x - p.x) ** 2 + (y - p.y) ** 2) / (p.r * p.r)), 0)) };
}

// Bands of inlaid tiles. Each repeat shares its edge with the next, so the
// rows register even at the ends of a very short strip.
function inlay({ width, rows, rng, ornament, inks, material, density, fragments, weight, detail, symmetry }) {
  const kind = rows === 1 ? rng.pick(['fold', 'lozenge', 'weave', 'prism']) : rng.pick(['lattice', 'links', 'weave']);
  const cells = grid(width, rows), mirror = symmetry === 'mirror';
  const steps = 4 + Math.round(detail * 6);
  const wash = ramp([mix(inks.deep, inks.a, detail * 0.6), inks.a, inks.light], steps);
  const color = (x) => wash[Math.round((steps - 1) * (1 - Math.abs(x / (width - 1) * 2 - 1)))];
  const period = clamp(Math.round(width / (fragments + 1) + 1 - 2 * detail), 2, 5);
  const start = rng.int(0, period - 1);
  const bead = ornament.pick(['◆', '◇', '◈']);
  const border = materials[material];
  const size = clamp(Math.round(width / Math.max(1, Math.round(width / (2.5 + 2 * (1 - detail))))), 2, width);
  const pitch = rng.int(0, 1);
  for (let y = 0; y < rows; y++) for (let x = 0; x < width; x++) {
    const r = mirror && x >= width / 2, i = r ? width - 1 - x : x;
    const t = (i + start) % period;
    const flip = (Math.floor((i + start) / period) + y) % 2 === 1;
    const fg = color(x);
    if (kind === 'prism') {
      const upper = (Math.floor(i / 2) + pitch) % 2 === 0;
      const ch = (upper ? '◢◣' : '◥◤')[(i + Number(r)) % 2];
      cells[y][x] = { ch, fg: detail > 0.5 && i % 2 === pitch ? inks.spark : fg };
    } else if (kind === 'fold') {
      const ch = (flip !== r ? '◣◥' : '◤◢')[(t + pitch) % 2];
      cells[y][x] = { ch, fg };
    } else if (kind === 'lozenge') {
      const accent = t === 0;
      const ch = accent ? bead : (flip !== r ? '╱' : '╲');
      cells[y][x] = { ch, fg: accent ? inks.spark : fg };
    } else if (kind === 'weave') {
      const swap = (i + y + pitch + Math.floor(i / (period * 2))) % 2;
      const ch = (swap ? '▞▚' : '▚▞')[+r];
      cells[y][x] = { ch, fg: flip || (detail > 0.5 && i % 2) ? fg : inks.b, ...(weight > 0.55 ? { bg: inks.shadow } : {}) };
    } else if (kind === 'lattice') {
      const ch = (t + y) % 2 === +r ? '╲' : '╱';
      const shade = flip && weight > 0.3 ? { bg: inks.shadow } : {};
      cells[y][x] = { ch, fg, ...shade };
    } else {
      const at = x % size;
      const begin = at === 0, end = at === size - 1 || x === width - 1;
      if (begin && end) continue;
      const edge = begin || end;
      const bits = (edge && y > 0 ? N : 0) | (!end && (y === 0 || y === rows - 1) ? E : 0)
        | (edge && y < rows - 1 ? S : 0) | (!begin && (y === 0 || y === rows - 1) ? W : 0);
      if (bits) cells[y][x] = { ch: border[bits], fg };
      else if (density + detail > 0.8 && at === Math.floor(size / 2)) cells[y][x] = { ch: bead, fg: inks.spark };
    }
  }
  return { kind, cells };
}

export function tiles(config) {
  if (config.version >= 9 && config.height <= 3) return miniature(config, inlay);
  // One to three rows: continuous runs only. One row is a strictly
  // alternating cap-and-cup chain or a dense 10-PRINT run; two rows add the
  // rounded meander. Nothing fades or cuts through them.
  if (config.height <= 3) return compact(config, 'tiles', { kinds: (rows) => rows > 1 ? ['meander', 'meander', 'maze'] : ['chain', 'chain', 'maze'],
    arrangements: ['trail', 'lead', 'beside', 'above'], fades: false, art: (kind, rng, options) => {
      if (kind === 'meander') return texture('truchet', rng, options);
      const inks = ramp([options.colors.stops[1], options.colors.stops.at(-1)], 6);
      const ink = (x) => inks[Math.min(5, Math.floor(x / options.width * 6))];
      if (kind === 'maze') {
        // Every cell holds a diagonal; low detail repeats them into calm
        // zigzags, high detail randomizes them into a busier maze.
        const keep = 0.75 - options.detail * 0.55, bias = 0.35 + rng.next() * 0.3;
        return Array.from({ length: options.rows }, () => {
          let last = rng.next() < bias;
          return Array.from({ length: options.width }, (_, x) => {
            if (rng.next() >= keep) last = rng.next() < bias;
            const ch = last ? '╱' : '╲';
            return { ch: options.ascii ? (last ? '/' : '\\') : ch, fg: ink(x) };
          });
        });
      }
      const line = Array(options.width).fill(null);
      let cap = rng.chance(0.5);
      for (let x = 0; x < options.width;) {
        // Straight runs shorten as detail rises, so the chain turns more often.
        const run = Math.min(rng.next() < 0.7 - options.detail * 0.6 ? rng.int(1, 2) : 0, options.width - x - 2);
        if (run < 0) break;
        line[x] = { ch: cap ? '╭' : '╰', fg: ink(x) };
        for (let i = 1; i <= run; i++) line[x + i] = { ch: '─', fg: ink(x) };
        line[x + run + 1] = { ch: cap ? '╮' : '╯', fg: ink(x) };
        x += run + 2; cap = !cap;
      }
      return [options.ascii ? line.map((cell) => cell && { ...cell, ch: { '╭': '/', '╯': '/', '╮': '\\', '╰': '\\', '─': '-' }[cell.ch] }) : line];
    } });
  const seed = config.artSeed ?? config.seed;
  const rng = random(seed, 'structure:tiles');
  const layout = random(config.layoutSeed ?? config.seed, 'structure:tiles:layout');
  const material = random(seed, 'material:tiles');
  const detail = random(config.ornamentSeed ?? config.seed, 'ornament:tiles');
  const { height, complexity } = config;
  const colors = palette(config.colors, material);
  const text = roles(config, layout);
  const scene = new Scene(height, config.glyphs);
  const inputRow = height - 1;
  const kind = rng.pick(['contours', 'contours', 'contours', 'maze']);
  const textWidth = text.reduce((sum, r) => sum + r.width + 2, -2);
  const cols = layout.int(Math.min(79, Math.max(44, textWidth + 18)), 79);
  const side = cols > 70 ? 'left' : layout.pick(['left', 'left', 'center', 'right']);
  const place = side === 'left' ? fixed(0, 0) : side === 'center' ? fixed(500, -Math.floor(cols / 2)) : fixed(1000, 1 - cols);
  const inside = inputRow > 1 && layout.chance(0.7);
  const rows = config.version >= 9 && !inside ? inputRow - 1 : inputRow;
  if (inside) line(text, layout.int(0, rows - 1), layout.pick([1, 2, layout.int(1, Math.max(1, cols - textWidth - 1))]));
  else line(text, rows, 1);
  const art = inside ? text : [];
  const near = clearance(art, 1);
  // Density field: where tiles may appear. Text keeps a clearing; the region
  // can dissolve toward one side, gather in an ellipse, or fill the canvas.
  const choice = rng.pick(['full', 'fade', 'fade', 'ellipse', 'halo']), mask = choice === 'halo' && !art.length ? 'full' : choice;
  const reach = 2 + rng.next() * 10, flip = rng.chance(0.5);
  const fill = 0.5 + config.density * 0.8;
  const density = (x, y) => {
    let d = fill;
    if (mask === 'fade') d *= smooth(0, 1, flip ? 1 - x / cols : x / cols) * 1.4;
    if (mask === 'ellipse') d *= 1.3 * smooth(1, 0.55, Math.hypot((x - cols / 2) / (cols / 2), (y - rows) / Math.max(1, rows)));
    if (mask === 'halo') d *= 1.4 * smooth(reach * 3, reach, near(x, y));
    return art.length ? d * smooth(1.5, 1.5 + reach * 0.6, near(x, y)) : d;
  };
  let cells = grid(cols, rows), traits;
  if (kind === 'contours') {
    const land = terrain(rng, cols, rows, complexity, config.fragments ?? 3);
    const bands = 2 + Math.floor(complexity / 3) + rng.int(0, 1);
    const value = (x, y) => {
      const v = land.f(x, y) * clamp(density(x, y) * 1.5);
      return art.length ? v + (1.02 - v) * smooth(reach + 3, 1.5, near(x, y)) : v;
    };
    const band = Array.from({ length: rows + 1 }, (_, y) => Array.from({ length: cols + 1 }, (_, x) => Math.min(bands, Math.floor(value(x, y * 2) * bands))));
    const inks = ramp(colors.stops, bands + 1);
    // Hypsometric tint: optionally shade the bands between the lines.
    const tint = material.chance(0.3 * (config.weight ?? 0.5) + 0.1) ? ramp([colors.ground, mix(colors.ground, colors.stops[1], 0.45)], bands + 2).slice(1) : null;
    const glyphs = materials[material.chance(0.7) ? 'rounded' : config.material ?? 'rounded'];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const [a, b, c, d] = [band[y][x], band[y][x + 1], band[y + 1][x + 1], band[y + 1][x]];
      const bits = (a !== b ? N : 0) | (b !== c ? E : 0) | (c !== d ? S : 0) | (d !== a ? W : 0);
      const top = Math.max(a, b, c, d), low = Math.min(a, b, c, d);
      if (bits) cells[y][x] = tint && low > 0 ? { ch: glyphs[bits], fg: inks[top], bg: tint[low] } : { ch: glyphs[bits], fg: inks[top] };
      else if (tint && low > 0) cells[y][x] = { ch: ' ', bg: tint[low] };
    }
    traits = { kind, source: land.source, bands, tint: !!tint };
  } else {
    const bias = 0.5 + (rng.next() - 0.5) * 0.6;
    const inks = ramp(colors.stops, 6), along = material.pick(['x', 'distance', 'random']);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      if (rng.next() > density(x + 0.5, y * 2 + 1) * 1.3) continue;
      const t = along === 'x' ? x / cols : along === 'distance' ? clamp(near(x, y * 2 + 1) / (reach * 3)) : material.next();
      cells[y][x] = { ch: rng.next() < bias ? '╱' : '╲', fg: inks[clamp(Math.floor(t * 6), 0, 5)] };
    }
    traits = { kind, bias: +bias.toFixed(3), color: along };
  }
  for (const role of art) for (let x = role.x - 1; x <= role.x + role.width; x++) if (cells[role.row]?.[x]) cells[role.row][x] = null;
  emit(scene, cells, place);
  paint(scene, text, (role) => role.row === rows ? left(role.x) : place.at(role.x));
  const markerX = inside || config.version >= 9 ? layout.pick([0, 0, 1]) : Math.max(...text.map((r) => r.x + r.width), 0) + 2;
  const cursor = marker(scene, inputRow, markerX, detail);
  return {
    scene, cursor, rightPrompt: '',
    program: {
      engine: 'tiles/1',
      traits: { ...traits, mask, side, palette: colors.family },
      derivation: { columns: cols, rows, inside, roles: text.map(({ role, row, x, width }) => ({ role, row, x, width })) },
      stats: { occupiedCells: occupied(cells) },
    },
  };
}
