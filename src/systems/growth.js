import { miniature, stroke } from './miniature.js';
import { Scene } from '../scene.js';
import { random } from '../random.js';
import { ramp, mix, palette, braille, halfBlocks, emit, fixed, clamp, occupied, grid } from './raster.js';
import { roles, line, paint, marker } from './stage.js';
import { compact } from './compact.js';

// Growth on the braille dot lattice (two by four dots per cell, square in
// practice). Branches rise from the input marker or the text; frost (diffusion-
// limited aggregation) crystallizes on the text's outline or on the ground.
// Text windows are obstacles: a branch that reaches one stops there.

function branches(rng, { w, h, roots, blocked, complexity, spread, thick }) {
  const dots = [];
  const depthLimit = 3 + Math.floor(complexity / 2);
  const grow = (x, y, angle, length, depth) => {
    let px = x, py = y;
    const bend = (rng.next() - 0.5) * 0.08;
    for (let i = 0; i < length; i++) {
      angle += bend + (rng.next() - 0.5) * 0.12;
      // A shallow canvas turns growth sideways: branches glance off the top
      // and bottom like a vine, and stop at the sides or at a text window.
      if (py + Math.sin(angle) < 0 || py + Math.sin(angle) >= h) angle = -angle;
      const nx = px + Math.cos(angle), ny = clamp(py + Math.sin(angle), 0, h - 1);
      if (nx < 0 || nx >= w || blocked(nx, ny)) return;
      px = nx; py = ny;
      // A two-dot brush keeps the pen line visible; the trunk is wider still.
      for (const [dx, dy] of depth < thick ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0], [1, 0]]) dots.push({ x: Math.round(px) + dx, y: Math.round(py) + dy, depth });
    }
    if (depth >= depthLimit || length < 2) { dots.push({ x: Math.round(px), y: Math.round(py), depth, tip: true }); return; }
    const children = rng.chance(0.25) ? 3 : rng.chance(0.85) ? 2 : 1;
    for (let c = 0; c < children; c++) {
      const turn = children === 1 ? (rng.next() - 0.5) * spread : (c / (children - 1) - 0.5) * spread * 2 + (rng.next() - 0.5) * 0.3;
      grow(px, py, angle + turn, length * (0.62 + rng.next() * 0.28), depth + 1);
    }
  };
  for (const root of roots) grow(root.x, root.y, root.angle, root.length, 0);
  return dots;
}

function frost(rng, { w, h, seeds, blocked, particles, stick }) {
  const stuck = new Map(), key = (x, y) => y * w + x;
  seeds.forEach((s) => stuck.set(key(s.x, s.y), { ...s, depth: 0 }));
  // Neighbors stay inside the canvas; a flat key must not wrap across rows.
  const near = (x, y) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if ((dx || dy) && nx >= 0 && nx < w && ny >= 0 && ny < h && stuck.has(key(nx, ny))) return stuck.get(key(nx, ny));
    }
    return null;
  };
  const dots = [...stuck.values()];
  // Walkers start close to the aggregate's bounding box, keeping work bounded.
  for (let p = 0; p < particles; p++) {
    const anchor = dots[rng.int(0, dots.length - 1)];
    let x = clamp(anchor.x + rng.int(-12, 12), 0, w - 1), y = clamp(anchor.y + rng.int(-10, 10), 0, h - 1);
    for (let step = 0; step < 400; step++) {
      if (!stuck.has(key(x, y)) && !blocked(x, y)) {
        const parent = near(x, y);
        if (parent && rng.next() < stick) {
          const dot = { x, y, depth: parent.depth + 1 };
          stuck.set(key(x, y), dot); dots.push(dot); break;
        }
      }
      const dir = rng.int(0, 3);
      x = clamp(x + (dir === 0 ? 1 : dir === 1 ? -1 : 0), 0, w - 1);
      y = clamp(y + (dir === 2 ? 1 : dir === 3 ? -1 : 0), 0, h - 1);
    }
  }
  return dots;
}

// A runner with alternating leaves and flowering tips. In two rows and up
// the nodes send stems upward. Every flower grows from the same root system.
function garden({ width, rows, rng, ornament, inks, density, fragments, weight, detail, symmetry }) {
  const w = width * 2, h = rows * 4, dots = grid(w, h);
  const blossom = ornament.pick(['✿', '❀', '✦', '✧', '❁']);
  const kind = rows > 1 ? rng.pick(['sprigs', 'fern']) : rng.pick(['vine', 'vine', 'frond', 'bloom']);
  if (kind === 'bloom') {
    // Grow opposite leaves in pairs, then unfurl the tips. An even strip
    // has room for one extra leaf on the side the plant leans toward.
    const middle = Math.floor(width / 2);
    const center = width % 2 || rng.chance(0.5) ? middle : middle - 1;
    const curled = rng.chance(0.5);
    const shade = mix(inks.deep, inks.a, 0.25 + 0.7 * detail);
    const band = Array.from({ length: width }, (_, i) => {
      const d = Math.abs(i - center), side = Number(i > center);
      if (!d) return { ch: blossom, fg: inks.spark };
      if ((curled && d === 1) || d === 3 && detail > 0.4) return { ch: '❧☙'[side], fg: shade };
      if (d >= 3) return { ch: d === 3 ? '·' : '✧', fg: inks.b };
      return { ch: (d === 1 ? '◣◢' : '◥◤')[side], fg: d === 1 ? shade : inks.b };
    });
    return { kind, cells: [band] };
  }
  const mirrored = symmetry === 'mirror';
  const buds = [];
  const gap = Math.max(3, Math.round(8 - 1.5 * density - 3 * detail));
  const count = clamp(Math.round(width / gap), 1, fragments + 2);
  const lean = mirrored ? 0 : rng.next() * 3 - 1.5;
  const baseY = h - (rows > 1 ? 1.6 : 2.5), swing = rows > 1 ? 0.6 : 1.05;
  const stem = (x) => kind === 'frond' ? 1.5 + Math.cos(Math.PI * x / (w - 1))
    : baseY + swing * Math.cos((x / (w - 1) - 0.5) * (count + 1) * Math.PI + lean);
  const brush = 0.64 + 0.2 * weight + 0.14 * detail;
  const leaf = (x, y, dir) => {
    stroke(dots, [[x, y], [x + dir * 2, y - 1.3]], brush, () => inks.a);
    stroke(dots, [[x + dir, y - 0.6], [x + dir * 2.5, y - 0.5]], brush, () => inks.a);
  };
  stroke(dots, Array.from({ length: w }, (_, x) => [x, stem(x)]), brush, () => inks.deep);
  if (kind === 'frond') {
    for (let x = 1; x < w - 3; x += detail > 0.5 ? 3 : 4) {
      const tip = stem(x) < 1.5 ? 3 : 0;
      stroke(dots, [[x, stem(x)], [x + 1.5, tip]], brush, () => inks.a);
    }
    const cells = braille(dots);
    cells[0][width - 1] = { ch: blossom, fg: inks.spark };
    return { kind, cells };
  }
  for (let i = 0; i < count; i++) {
    const cx = Math.floor((i + 0.5) * width / count), x = 2 * cx;
    if (rows === 1) {
      const u = Math.max(0, x - 4);
      if (stem(u) > 1.4) leaf(u, stem(u), -1);
      else stroke(dots, [[u, stem(u)], [u - 1.5, 3]], 0.9, () => inks.a);
      buds.push([cx, 0]);
      continue;
    }
    const y = rows > 2 && count > 1 && i % 2 === 0 ? 1 : 0;
    const base = clamp(x + lean * 2, 1, w - 2), top = y * 4 + 2;
    const mid = (top + stem(base)) / 2;
    stroke(dots, [[base, stem(base)], [x, mid], [x + 0.5, top]], brush, () => inks.b);
    leaf(x, mid + 0.6, i % 2 ? -1 : 1);
    if (detail > 0.4 || kind === 'fern') leaf(x, mid + 1.6, i % 2 ? 1 : -1);
    if (kind === 'fern') {
      leaf(x, top + 1, 1);
      leaf(x, top, -1);
    } else buds.push([cx, y]);
  }
  const cells = braille(dots);
  for (const [x, y] of buds) cells[y][x] = { ch: blossom, fg: inks.spark };
  return { kind, cells };
}

export function growth(config) {
  if (config.version >= 9 && config.height <= 3) return miniature(config, garden);
  // One to three rows: one braille vine rooted beside the text (or above it,
  // at the text's start or end), crawling along the band and ending in buds.
  if (config.height <= 3) return compact(config, 'growth', { kinds: ['vine'], arrangements: ['trail', 'beside', 'above'], fades: false, art: (kind, rng, options) => {
    const w = options.width * 2, h = options.rows * 4, sub = grid(w, h), fromRight = (options.anchor ?? 0) > options.width / 2;
    const root = { x: fromRight ? w - 2 : 0, y: h - 1, angle: fromRight ? Math.PI + 0.45 : -0.45, length: Math.max(h, w * (0.25 + rng.next() * 0.15)) };
    const dots = branches(rng, { w, h, roots: [root], blocked: () => false, complexity: 2 + Math.round(options.detail * 6), spread: 0.5 + rng.next() * 0.4, thick: 1 });
    const depth = Math.max(1, ...dots.map((d) => d.depth)), inks = ramp([options.colors.stops[1], options.colors.stops.at(-1)], 4), bud = options.colors.accents[rng.int(0, 2)];
    for (const d of dots) if (d.x >= 0 && d.x < w && d.y >= 0 && d.y < h) sub[d.y][d.x] = d.tip ? bud : inks[clamp(Math.floor(d.depth / (depth + 1) * 4), 0, 3)];
    return braille(sub, (color) => color === bud ? 9 : inks.indexOf(color));
  } });
  const seed = config.artSeed ?? config.seed;
  const rng = random(seed, 'structure:growth');
  const layout = random(config.layoutSeed ?? config.seed, 'structure:growth:layout');
  const material = random(seed, 'material:growth');
  const detail = random(config.ornamentSeed ?? config.seed, 'ornament:growth');
  const { height, complexity } = config;
  const colors = palette(config.colors, material);
  const text = roles(config, layout);
  const scene = new Scene(height, config.glyphs);
  const inputRow = height - 1;
  const textWidth = text.reduce((sum, r) => sum + r.width + 2, -2);
  // Frost is a bold half-block coral; branches are a fine braille pen line.
  // The kind of growth decides where the text sits, so it belongs to layout:
  // a layout pin keeps vines or coral while their shapes reroll.
  const kind = layout.pick(['branches', 'frost']), fine = kind === 'branches';
  // Frost always rises from the ground; text above it is an obstacle it
  // reaches toward. Branches leave the marker or the ends of the text line.
  const source = kind === 'frost' ? 'ground' : layout.chance(0.5) ? 'text' : 'marker';
  const above = kind === 'frost' && layout.chance(0.5);
  const inside = source === 'text' || above;
  const rows = config.version >= 9 && !inside ? inputRow - 1 : inputRow;
  let markerX;
  if (inside) {
    line(text, above ? 0 : layout.int(0, rows - 1), layout.pick([2, 4, layout.int(2, Math.max(2, 40 - textWidth))]));
    markerX = layout.pick([0, 0, 1]);
  } else {
    line(text, rows, 1);
    markerX = config.version >= 9 ? 0 : textWidth + 3;
  }
  const cols = Math.min(79, Math.max(48, layout.int(textWidth + 24, 79)));
  const sx = fine ? 2 : 1, sy = fine ? 4 : 2, w = cols * sx, h = rows * sy;
  // Text rows are art rows only when the text sits inside the canvas.
  const windows = text.filter((r) => r.row < rows).map((r) => ({ x0: (r.x - 1) * sx, x1: (r.x + r.width + 1) * sx, y0: r.row * sy, y1: r.row * sy + sy }));
  const blocked = (x, y) => windows.some((b) => x >= b.x0 - 1 && x < b.x1 + 1 && y >= b.y0 - 1 && y < b.y1 + 1);
  let dots;
  if (kind === 'branches') {
    const roots = [];
    if (source === 'marker') roots.push({ x: markerX * 2 + 1, y: h - 1, angle: -Math.PI / 2 + 0.2 + rng.next() * 0.6, length: Math.max(h * 0.7, 12) * (0.8 + rng.next() * 0.6) });
    else {
      // Tendrils leave the ends of the text line and travel outward.
      const first = windows[0], last = windows.at(-1), mid = first.y0 + 2;
      roots.push({ x: last.x1 + 1, y: mid, angle: (rng.next() - 0.5) * 0.9, length: 10 + rng.next() * 16 });
      if (first.x0 > 12 && rng.chance(0.6)) roots.push({ x: first.x0 - 2, y: mid, angle: Math.PI + (rng.next() - 0.5) * 0.9, length: 6 + rng.next() * 8 });
    }
    dots = branches(rng, { w, h, roots, blocked, complexity, spread: 0.4 + rng.next() * 0.6, thick: 2 });
  } else {
    const seeds = [], gap = rng.int(3, 8);
    for (let x = rng.int(0, gap); x < w; x += gap + rng.int(0, gap * 2)) seeds.push({ x, y: h - 1 });
    dots = frost(rng, { w, h, seeds, blocked, particles: Math.round(w * h * (0.15 + config.density * 0.35)), stick: 0.3 + rng.next() * 0.6 });
  }
  const depth = Math.max(1, ...dots.map((d) => d.depth));
  const steps = 5, bright = [colors.stops.at(-2) ?? colors.stops[0], colors.stops.at(-1), colors.text];
  const inks = ramp(material.chance(0.5) ? bright : [...bright].reverse(), steps);
  const bloom = detail.chance(0.6) ? colors.accents[detail.int(0, 2)] : null;
  const sub = grid(w, h);
  for (const d of dots) if (d.x >= 0 && d.x < w && d.y >= 0 && d.y < h) sub[d.y][d.x] = d.tip && bloom ? bloom : inks[clamp(Math.floor(d.depth / (depth + 1) * steps), 0, steps - 1)];
  const cells = fine ? braille(sub, (color) => color === bloom ? 9 : inks.indexOf(color)) : halfBlocks(sub);
  emit(scene, cells, fixed(0, 0));
  paint(scene, text);
  const cursor = marker(scene, inputRow, markerX, detail);
  return {
    scene, cursor, rightPrompt: '',
    program: {
      engine: 'growth/1',
      traits: { kind, source, above, palette: colors.family, bloom: !!bloom },
      derivation: { columns: cols, rows, dots: dots.length, depth, roles: text.map(({ role, row, x, width }) => ({ role, row, x, width })) },
      stats: { occupiedCells: occupied(cells) },
    },
  };
}
