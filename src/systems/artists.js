import { miniature, stroke } from './miniature.js';
import { braille, clamp, grid, mix, ramp } from './raster.js';

// Each artist paints the full strip before the layout cuts it into pieces.
// Only the visible strokes change in ASCII. Their orientation, position and
// the number of columns available to zsh remain the same.
const city = {
  marks: { geometric: ['▸', '·', '▴'], granular: ['▂', '·', '│'] },
  ascii: {
    '▂': '_', '▃': '.', '▄': ':', '▅': '=', '▆': '|', '▇': '#', '●': 'o',
    '⠿': '#', '⠶': '=', '⠉': '-', '⠛': '=', '⠒': ':', '⡇': '|', '⢸': '|', '⣿': '#',
  },
};
const sky = {
  marks: { geometric: ['✦', '·', '✧'], granular: ['°', '·', '⋆'] },
  reflect: '☽☾◐◑',
  ascii: { '☽': ')', '☾': '(', '◐': '(', '◑': ')', '◉': 'O', '●': 'O', '◦': '.' },
};
const textile = {
  marks: { geometric: ['⋈', '◇', '·'], granular: ['·', '╳', '·'] },
  ascii: { '∞': '8', '⋈': 'X', '⧖': 'X', '◈': 'o', '◇': 'o', '⣿': 'X', '⢮': '>', '⡵': '<', '⠶': '=' },
};

export const skyline = (config) => miniature(config, buildings, city);
export const lunar = (config) => miniature(config, moons, sky);
export const weave = (config) => miniature(config, threads, textile);

const across = (width, fn) => Array.from({ length: width }, (_, x) => fn(x));
const levels = ' ▁▂▃▄▅▆▇█';

// A city block has a street level and a roof line. A tall lot crowds out
// most of its neighbours, leaving a little space on each side of a spire.
function buildings({ width, rows, rng, ornament, inks, colors, detail, density, fragments, symmetry }) {
  const kind = rng.pick(['towers', 'windows', 'steps', 'sunset', 'blueprint']);
  const peak = rng.int(width > 3 ? 1 : 0, width > 3 ? width - 2 : width - 1);
  const lean = rng.chance(0.5) ? 1 : -1;
  const gap = Math.max(3, Math.round(width / Math.min(fragments + 1, 4)));
  const floors = 8 * rows;
  const lots = across(width, (x) => {
    const d = Math.abs(peak - x);
    if (d === 0) return floors;
    const noise = rng.next();
    const lower = 0.24 + 0.2 * density + 0.14 * detail;
    const rise = kind === 'steps' ? 0.86 - 0.24 * (d % 3) + (noise - 0.5) * detail * 0.25
      : d % gap === 0 ? 0.7 + 0.28 * noise : lower + (noise - 0.25) * (d === 1 ? 0.29 : 0.56);
    return clamp(Math.round(rise * floors), 2, floors - 1);
  });
  if (symmetry === 'mirror') {
    for (let i = 0; i < width / 2; i++) lots[i] = lots[width - 1 - i] = Math.max(lots[i], lots[width - 1 - i]);
  }
  const wash = ramp(lean === 1 ? [inks.b, inks.a, inks.light] : [inks.light, inks.a, inks.b], width);
  const masonry = mix(colors[6], inks.b, 0.28);
  const cells = grid(width, rows);
  if (kind === 'blueprint') {
    // Trace the roof and drop vertical strokes to the street. A stepped
    // corner crosses a cell boundary on the same dot row on both sides.
    const dots = grid(width * 2, rows * 4);
    const roof = lots.map((h) => Math.min(dots.length - 2, Math.round((floors - h) / 2)));
    for (const [x, y] of roof.entries()) {
      const u = 2 * x;
      for (let v = Math.min(y, roof[x - 1] ?? y); v <= Math.max(y, roof[x - 1] ?? y); v++) dots[v][u] = wash[x];
      dots[y][u + 1] = wash[x];
      for (let v = y + 1; v < dots.length; v++) {
        dots[v][u] = wash[x];
        if ((x + v) % 2 === 0 && rng.chance(detail)) dots[v][u + 1] = inks.spark;
      }
    }
    return { kind, cells: braille(dots) };
  }
  for (let x = 0; x < width; x++) {
    const storeys = lots[x];
    const high = x === peak || (storeys >= floors * 0.78 && kind === 'windows');
    for (let y = 0; y < rows; y++) {
      const level = clamp(storeys - 8 * (rows - y - 1), 0, 8);
      if (kind === 'sunset') {
        const sun = x === (peak < width / 2 ? width - 1 : 0) && !y;
        cells[y][x] = { ch: sun ? '●' : levels[y ? level : Math.min(7, level)], fg: colors[6], bg: wash[x] };
      } else if (level) {
        const window = kind === 'windows' && high || level === 8 && kind !== 'steps' && rng.chance(0.12 + detail * 0.42);
        if (window) {
          const pane = ornament.pick(detail > 0.5 ? ['⠿', '⠶', '⠛', '⡇', '⢸'] : ['⠒', '⠛', '⠉']);
          cells[y][x] = { ch: pane, fg: ornament.chance(0.5) ? inks.light : colors[5], bg: masonry };
        } else {
          const rooftop = kind === 'towers' && high && level === 8;
          const ch = rooftop ? (lean > 0 ? '▟' : '▙') : levels[level];
          cells[y][x] = { ch, fg: x === peak ? inks.spark : wash[x] };
        }
      }
    }
  }
  return { cells, kind };
}

// A moon has position as well as phase. Vary the interval that is visible
// along its cycle, and the orientation of the plane of the orbit.
function moons({ width, rows, rng, ornament, inks, colors, detail, density, symmetry }) {
  const kind = rng.pick(['phases', 'orbit', 'constellation', 'eclipse', 'comet']);
  const mirrored = symmetry === 'mirror';
  const flip = rng.chance(0.5);
  const bright = ornament.pick(['✦', '✧', '✶']);
  const stars = detail < 0.4 ? [bright, '°', '·'] : [bright, '°', '⋆', '✧'];
  const phase = ornament.pick(['☽', '☾', '◐', '◑', '●', '◉']);
  const center = mirrored ? Math.floor(width / 2) : rng.int(Math.floor(width / 3), Math.floor(2 * width / 3));
  const angle = rng.next() * Math.PI * 2;
  const sweep = rng.pick([Math.PI, Math.PI * 1.5, Math.PI * 2]);
  const yAt = (t) => Math.round((rows - 1) * (0.5 + 0.46 * Math.cos(angle + sweep * t)));
  const band = ramp([inks.b, inks.light, inks.a], width);
  const cells = grid(width, rows);
  if (kind === 'orbit' || kind === 'comet') {
    const head = kind === 'comet' ? flip ? 0 : width - 1 : center;
    const dots = grid(width * 2, rows * 4);
    const arc = across(4 * width, (x) => {
      const t = x / (4 * width - 1);
      const swing = rows === 1 ? 1.2 : 2 * rows - 0.7;
      return [t * (2 * width - 1), 2 * rows - 0.5 + swing * Math.sin(sweep * t + angle)];
    });
    stroke(dots, arc, 0.66 + detail * 0.25, (x) => band[Math.floor(x / 2)]);
    const trace = braille(dots);
    const at = Math.floor(arc[4 * head + 1][1] / 4);
    trace[at][head] = { ch: kind === 'comet' ? bright : phase, fg: inks.spark };
    if (kind === 'orbit' && width >= 5) {
      const satellite = head < width / 2 ? width - 1 : 0;
      trace[yAt(satellite / (width - 1))][satellite] = { ch: '◦', fg: inks.a };
    }
    return { kind, cells: trace };
  }
  // Sample a short interval of a cycle on a tiny badge. At mural widths,
  // repeat the cycle instead of printing the same phase several times.
  const phases = '○☽◐●◑☾';
  const start = rng.int(0, 2);
  const cadence = width > 7 || (width > 4 && detail < 0.5) ? 2 : 1;
  const step = Math.min(2, Math.max(1, 6 / Math.ceil(width / cadence)));
  for (let x = 0; x < width; x++) {
    const k = flip ? width - x - 1 : x;
    const t = k / (width - 1), y = yAt(t);
    if (kind === 'phases') {
      const cycle = (start + Math.round(k / cadence * step)) % phases.length;
      const ch = k % cadence ? (detail > 0.7 && cycle === 3 ? bright : '·') : phases[cycle];
      cells[y][x] = { ch, fg: ch === '●' ? inks.spark : band[x] };
    } else if (kind === 'eclipse') {
      const distance = Math.abs(x - center);
      const ch = !distance ? (detail < 0.4 ? '●' : '◉') : distance === 1 ? (x < center ? '◐' : '◑') : ornament.pick(stars);
      const bg = distance > 1 ? colors[6] : band[x];
      cells[y][x] = { ch, fg: distance > 1 ? inks.spark : colors[6], bg };
    } else {
      const beacon = center < width / 2 ? width - 1 : 0;
      const ch = x === center ? phase : x === beacon ? bright : Math.abs(x - center) === 1 ? '·' : ornament.pick(stars);
      cells[y][x] = { ch, fg: x === center ? inks.spark : band[x] };
    }
    if (rows > 1) {
      const other = (y + rng.int(1, rows - 1)) % rows;
      if (rng.chance(0.2 + density * 0.4 + detail * 0.25)) cells[other][x] = { ch: rng.pick(stars), fg: inks.a };
    }
  }
  return { cells, kind };
}

// Two moving threads. Each crossing switches the upper thread. The pitch
// controls how many unbroken stitches fit between knots in the same width.
function threads({ width, rows, rng, ornament, inks, colors, detail, density, weight, fragments, symmetry, glyphs }) {
  const kind = rng.pick(['cord', 'plait', 'links', 'satin', 'knots']);
  const pitch = clamp(Math.round(width / (fragments + 1) + 2 - 2.3 * detail), 2, Math.min(width, 5));
  const phase = rng.int(0, pitch - 1);
  const reverse = rng.chance(0.5);
  const knot = ornament.pick(['⋈', '∞', '⧖']);
  const steps = 3 + Math.round(6 * detail);
  const silk = ramp([inks.a, inks.light, inks.b], steps);
  const thread = (x) => silk[Math.round(clamp(x / (width - 1)) * (steps - 1))];
  if (kind === 'cord' || rows > 1) {
    const w = width * 2, h = rows * 4;
    const dots = grid(w, h);
    const turns = Math.max(1, Math.round(width / pitch));
    const depth = rng.next() * Math.PI;
    const theta = (t) => (t * turns + phase / pitch) * Math.PI;
    const radius = 0.5 + 0.09 * weight + 0.09 * detail;
    for (const layer of [1, -1]) {
      const points = across(w * 3, (x) => {
        const t = x / (w * 3 - 1);
        const offset = kind === 'links' ? Math.sin(theta(t) * 2) : 0;
        return [(w - 1) * t + offset, (h - 1) / 2 + layer * (h / 2 - 0.7) * Math.cos(theta(t))];
      });
      stroke(dots, points, radius, (x) => Math.sin(theta(x / (w - 1)) + depth) < 0 ? thread(x / 2) : inks.spark);
    }
    const cells = braille(dots);
    // Most double-strand cells touch both the top and bottom dot rows.
    // Show the crossings explicitly in ASCII so they don't flatten to #.
    if (rows === 1 && glyphs === 'ascii') {
      for (const [x, cell] of cells[0].entries()) {
        const bend = Math.cos(theta((x + 0.5) / width));
        cell.ch = Math.abs(bend) < 0.4 ? 'X' : bend < 0 ? '╱' : '╲';
      }
    }
    if (kind === 'knots' || kind === 'plait') {
      for (let x = phase; x < width; x += pitch) cells[Math.floor(rows / 2)][x] = { ch: knot, fg: inks.spark };
    }
    return { kind, cells };
  }
  const row = across(width, (x) => {
    const reflected = symmetry === 'mirror' && x >= width / 2;
    const u = reflected ? width - 1 - x : x;
    const n = u + phase, crossing = n % pitch === 0;
    const up = (Math.floor(n / pitch) % 2 === 0) !== reverse;
    const fg = thread(x);
    if (kind === 'satin') {
      const ch = crossing ? (up !== reflected ? '▞' : '▚') : up ? '▀' : '▄';
      return { ch, fg: crossing ? inks.spark : fg, bg: mix(inks.b, colors[6], crossing ? 0.68 : 0.45) };
    }
    if (kind === 'links') {
      const ring = detail > 0.5 ? '◈' : '◇';
      const ch = n % 2 ? (up ? '─' : '═') : up ? ring : '○';
      return { ch, fg: n % 2 ? fg : inks.spark };
    }
    if (kind === 'knots') {
      const ch = crossing ? knot : (up !== reflected ? '╲' : '╱');
      return { ch, fg: crossing ? inks.spark : fg };
    }
    const descending = (n % 2 === 0) !== up;
    const ch = crossing ? '╳' : (descending !== reflected ? '╲' : '╱');
    return { ch, fg: crossing ? inks.spark : fg, ...(crossing && density > 0.55 ? { bg: colors[6] } : {}) };
  });
  return { kind, cells: [row] };
}
