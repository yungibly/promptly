import { Scene, left } from '../scene.js';
import { random } from '../random.js';
import { materials } from '../ornaments.js';
import { emit, fixed, mix, occupied } from './raster.js';
import { plate, typeset } from './plates.js';

// Horizontal reflection retains subcell resolution in the little bookends.
function reflect(row, extra = '') {
  const flips = '╱╲◤◥◣◢▚▞▌▐▘▝▖▗▛▜▙▟❧☙' + extra;
  return [...row].reverse().map((cell) => {
    if (!cell) return null;
    let { ch } = cell;
    const i = flips.indexOf(ch), dots = ch.codePointAt(0) - 0x2800;
    if (i >= 0) ch = flips[i ^ 1];
    if (dots > 0 && dots <= 255) ch = String.fromCodePoint(0x2800 + (
      (dots & 7) << 3 | (dots & 56) >> 3 | (dots & 64) << 1 | (dots & 128) >> 1));
    return { ...cell, ch };
  });
}

const inkOf = (c) => c?.bg ? { fg: c.fg ?? c.bg, bg: c.bg, exact: true } : c?.fg ?? 0;

function inset(config, paint, layout, ornament, artist) {
  const { items, boxes, width, mirror, traits } = plate(config, layout, ornament, artist);
  const cuts = mirror ? [width] : boxes.map((box) => box.width);
  const { cells: [row], ...drawing } = paint(width, 1, mirror ? 'none' : config.symmetry, cuts);
  let from = 0;
  for (const box of boxes) {
    const cells = mirror && from ? reflect(row, artist?.reflect) : row.slice(from, from + box.width);
    box.cells = cells.map((cell) => {
      const ch = cell?.ch ?? ' ';
      const text = config.glyphs === 'ascii' ? artist?.ascii?.[ch] ?? fallback(ch) : ch;
      const ink = traits.mount && !cell?.bg ? { fg: cell?.fg ?? 1, bg: 6, exact: true } : inkOf(cell);
      return { text, ink };
    });
    from += box.width;
  }
  const line = typeset(config, items);
  const input = line.end + 1;
  return finish(line.scene, config.engine, input, ornament, { ...traits, ...drawing },
    { box: line.boxes[0], boxes: line.boxes, roles: line.roles, input }, occupied([row]) * (mirror ? 2 : 1));
}

// On one line, width is a ceiling. All the type and the drawing share one
// flowing run. Even a motif between the two fields follows their actual values.
// The input mark stays separate so it can react to the last command.
function inline(config, paint, layout, ornament, artist) {
  const { engine, glyphs, label, info, weight, spread, fragments, connectivity, symmetry } = config;
  const scene = new Scene(1, glyphs);
  const extended = config.version >= 10;
  const pair = fragments > 1 && label.length <= 12;
  const choices = ['lead', 'trail'];
  if (info && config.user) choices.push('between', 'between');
  if (pair) choices.push('wings');
  if (pair && info && config.user) choices.push('echo');
  if (extended) {
    // A strip can pass behind one word, both words, or both separately.
    // Split only between cells and never consume the text gutters.
    choices.push('lead', 'trail');
    if (pair) choices.push('split');
    if (pair && info && config.user) {
      choices.push('wrap');
      if (fragments >= 3 && !label) choices.push('chain');
    }
  }
  const arrangement = pair && symmetry === 'mirror' ? 'wings' : layout.pick(choices);
  const fields = !info ? ['label'] : config.user ? ['username', 'directory'] : ['directory'];
  if (info && layout.chance(0.22)) fields.reverse();
  if (info && label) fields.unshift('label');
  const items = [...fields];
  if (['lead', 'wings', 'echo', 'split', 'chain'].includes(arrangement)) items.unshift('art');
  if (['between', 'echo', 'wrap', 'chain'].includes(arrangement)) items.splice(-1, 0, 'art');
  if (['trail', 'wings', 'split', 'wrap', 'chain'].includes(arrangement)) items.push('art');

  const copies = items.length - fields.length;
  const panel = weight > 0 && layout.chance(connectivity);
  const badge = !panel && layout.chance(weight * 0.5) ? layout.pick(fields) : null;
  const adjacent = !label && (!extended || fields.length > 1) && !items.slice(1, -1).includes('art');
  const separator = !badge && weight > 0 && layout.chance(0.56) && adjacent;
  const frame = panel || badge ? 2 : 0;
  // Settle the art budget before choosing a pattern. Complexity, color, and
  // ornament can all reroll without moving a single field or truncation edge.
  // Reserve the clear cell before the marker, the marker itself and the
  // space after it. One gutter separates each pair of items.
  const limit = label && info ? 47 : 40;
  const budget = limit - 3 - label.length - (items.length - 1) - frame - (separator ? 2 : 0);
  const user = !info || !config.user ? 0 : label.length > 12 ? 6 : 8;
  const targetPath = !info ? 0 : label ? 12 : 16;
  const available = Math.floor((budget - user - targetPath) / copies);
  const reach = extended ? (user ? 3 : 5) : 2;
  const preferred = copies > 1 ? 2 + Math.round(spread * 1.6) : layout.int(3, 5) + Math.round(spread * reach);
  const art = Math.max(copies > 1 ? 2 : 3, Math.min(preferred, available));
  const path = info ? Math.min(layout.int(19, 21), budget - user - art * copies) : 0;
  const split = ['split', 'wrap', 'chain'].includes(arrangement);
  const { cells: [row], ...traits } = paint(split ? art * copies : art, 1, arrangement === 'wings' ? 'none' : symmetry);
  const parts = [], roles = [], boxes = [];
  let x = 0;
  function push(part) {
    parts.push(part);
    x += part.width ?? part.text.length;
  }
  const base = panel ? { fg: 5, bg: 6 } : 0;
  const space = () => push({ text: ' ', ink: base });
  const marks = {
    geometric: ['·', '◇', '▸'], granular: ['·', materials[config.material][5], '·'],
    punctuation: [':', '/', '+'], runic: ['ᚠ', 'ᛉ', 'ᛟ'], technical: [':', '|', '/'],
  };
  const mark = ornament.pick(artist?.marks?.[config.alphabet] ?? marks[config.alphabet]);
  if (panel) space();
  for (const [i, role] of items.entries()) {
    if (i) {
      space();
      if (separator && role !== 'art' && items[i - 1] !== 'art') {
        push({ text: mark, ink: panel ? { fg: 1, bg: 6 } : 1 });
        space();
      }
    }
    if (role === 'art') {
      boxes.push({ x, y: 0, width: art, rows: 1 });
      const pixels = split ? row.slice((boxes.length - 1) * art, boxes.length * art)
        : arrangement === 'wings' && i ? reflect(row, artist?.reflect) : row;
      for (const cell of pixels) {
        const ch = cell?.ch ?? ' ';
        const ink = panel && !cell?.bg ? { fg: cell?.fg ?? 1, bg: 6, exact: true } : inkOf(cell);
        push({ text: glyphs === 'ascii' ? artist?.ascii?.[ch] ?? fallback(ch) : ch, ink });
      }
      continue;
    }
    const fg = { username: 2, directory: 5, label: 4 }[role];
    const filled = role === badge;
    const ink = filled && weight > 0.75 ? { fg: 6, bg: role === 'username' ? 3 : 2 } : panel || filled ? { fg, bg: 6 } : fg;
    if (filled) push(glyphs === 'powerline' ? { text: '◖', ink: ink.bg } : { text: ' ', ink });
    const width = { username: user, directory: path, label: label.length }[role];
    roles.push({ role, width, x, row: 0 });
    push(role === 'label' ? { text: label, ink } : { role, width, ink });
    if (filled) push(glyphs === 'powerline' ? { text: '◗', ink: ink.bg } : { text: ' ', ink });
  }
  if (panel) space();
  if (info) scene.live(0, left(), x, parts, { flow: true });
  else {
    let at = 0;
    for (const part of parts) {
      scene.text(0, left(at), part.text, part.ink);
      at += part.text.length;
    }
  }
  return finish(scene, engine, x + 1, ornament,
    { arrangement, badge, panel, ...traits },
    { box: boxes[0], boxes, roles, input: x + 1 }, occupied([row]) * (split ? 1 : copies));
}

function finish(scene, engine, input, ornament, traits, derivation, occupiedCells) {
  scene.text(scene.rows - 1, left(input), ornament.pick(['❯', '›', '»', '❯']), 4);
  scene.runs.at(-1).purpose = 'input';
  return {
    scene, cursor: input + 2, rightPrompt: '',
    program: {
      engine: engine + '/miniature',
      traits: { form: 'compact', ...traits },
      derivation, stats: { occupiedCells },
    },
  };
}

// Two or three rows. Keep the location of the type, the drawing and the input
// independent of the artist. A layout pin can reroll the drawing inside its box.
function plan(config, layout, ornament) {
  const { height, label, info, spread, weight } = config;
  const both = info && config.user;
  const arrangement = height === 2
    ? layout.pick(['lead', 'initial', 'lead', 'trail', ...(both ? ['between'] : [])])
    : layout.pick(['above', 'below', ...(both ? ['stack', 'stack', 'initial'] : [])]);
  const stacked = height === 3 && ['initial', 'stack'].includes(arrangement);
  const split = stacked || arrangement === 'between';
  const joined = !['initial', 'between'].includes(arrangement) && layout.chance(config.connectivity);
  const start = joined ? 2 : 0;
  const fixedWidth = layout.int(5, 8) + Math.round(spread * 4);
  const user = 10;
  const badge = both && layout.chance(weight * 0.65);
  const separator = !weight || badge ? ' ' : layout.chance(0.25) ? '  ' : ornament.pick([' · ', ' │ ', ' ▸ ', ' · ']);
  const path = arrangement === 'trail' ? 20 : layout.int(24, 30);
  const rows = arrangement === 'initial' ? height : stacked ? 2 : 1;
  const width = arrangement === 'trail' || arrangement === 'between' ? fixedWidth
    : arrangement === 'above' || arrangement === 'below' ? layout.int(15, 20) + Math.round(12 * spread)
      : layout.int(6, 9) + Math.round((arrangement === 'initial' ? 4 : 8) * spread);
  const lines = [], roles = [];
  const line = (row, x, fields) => {
    const parts = [];
    const push = (part) => {
      parts.push(part);
      x += part.width ?? part.text.length;
    };
    const run = { row, x, parts, slack: 0 };
    for (const role of fields) {
      if (role === 'label' ? !label : !info || role === 'username' && !config.user) continue;
      if (parts.length) push({ text: role === 'directory' ? separator : ' ', ink: 1 });
      const filled = badge && role === 'username';
      const ink = filled ? { fg: 2, bg: 6 } : role === 'directory' ? 5 : 2;
      if (filled) push({ text: ' ', ink });
      // A long inscription may share this line with a wide drawing.
      const width = { username: user, directory: Math.min(path, 79 - x), label: label.length }[role];
      roles.push({ role, width, x, row });
      if (role === 'label') push({ text: label, ink: 4 });
      else {
        push({ role, width, ink });
        if (filled) push({ text: ' ', ink });
        run.slack += width - 1;
      }
    }
    run.width = x - run.x;
    lines.push(run);
    return run;
  };
  const beside = ['initial', 'stack', 'lead'].includes(arrangement);
  const x = start + (beside ? width + 1 : 0);
  const first = line(arrangement === 'above' ? 1 : 0, x, split ? ['label', 'username'] : ['label', 'username', 'directory']);
  const box = { x: start, y: arrangement === 'below' ? 1 : 0, width, rows };
  const input = arrangement === 'initial' ? x : start;
  if (arrangement === 'trail' || arrangement === 'between') {
    // One literal space *after* the actual value is the drawing's left margin.
    // The prefix of the drawing is revealed in the unused live reservation.
    if (info) {
      first.parts.push({ text: ' ', ink: 0 });
      first.width++;
      first.reveal = first.slack;
    }
    box.x = first.x + first.width - first.slack + (info ? 0 : 1);
    box.width += first.slack;
    const end = box.x + box.width + 1;
    if (split) line(0, end, ['directory']);
  } else if (stacked) line(1, x, ['directory']);
  return { arrangement, badge, joined, box, lines, roles, input };
}

// In a compound run the pad's phase starts at the first character, even for
// the columns hidden by the minimum possible live text.
function revealPad(cells, width, count) {
  const prefix = Array(width - count).fill(null);
  const pixels = prefix.concat(cells[0].slice(0, count));
  return {
    text: pixels.map((c) => c?.ch ?? ' ').join(''),
    ink: pixels.map(inkOf),
  };
}

export function miniature(config, draw, artist) {
  const { engine, height, glyphs, colors } = config;
  const layout = random(config.layoutSeed, 'structure:' + engine + ':layout');
  const ornament = random(config.ornamentSeed, 'ornament:' + engine);
  // Ink order is fixed across the system. Alternate which of the two related
  // hues leads a gradient, keeping the counterpoint for the cursor and accents.
  const material = random(config.artSeed, 'material:' + engine);
  const [a, b] = material.chance(0.5) ? [colors[2], colors[3]] : [colors[3], colors[2]];
  const inks = {
    a, b, light: mix(a, colors[5], 0.55), deep: mix(b, colors[1], 0.65),
    shadow: mix(b, colors[6], 0.65), spark: colors[4],
  };
  const paint = (width, rows, symmetry = config.symmetry, cuts = [width]) => draw({
    ...config, width, rows, symmetry, cuts, detail: (config.complexity - 1) / 9,
    rng: random(config.artSeed, 'structure:' + engine),
    ornament: config.version >= 10 ? random(config.ornamentSeed, 'ornament:' + engine + ':art') : ornament, inks,
  });
  if (height === 1 && config.version >= 11) return inset(config, paint, layout, ornament, artist);
  if (height === 1) return inline(config, paint, layout, ornament, artist);
  const { arrangement, badge, joined, box, lines, roles, input } = plan(config, layout, ornament);
  const scene = new Scene(height, glyphs);
  const reveal = lines[0].reveal ?? 0;
  // Only the suffix is always visible when the live value can grow across
  // a prefix of the painting. Give a focal subject the guaranteed interval.
  const { cells, ...traits } = paint(box.width, box.rows, config.symmetry, [box.width - reveal]);
  if (glyphs === 'ascii') {
    for (const row of cells) for (const cell of row) if (cell) cell.ch = artist?.ascii?.[cell.ch] ?? fallback(cell.ch);
  }
  emit(scene, reveal ? [cells[0].slice(reveal)] : cells, fixed(0, box.x + reveal), box.y);
  for (const run of lines) {
    if (config.info) {
      const pad = run.reveal ? revealPad(cells, run.width, run.reveal) : undefined;
      scene.live(run.row, left(run.x), run.width, run.parts, pad);
    } else scene.text(run.row, left(run.x), config.label, 5);
  }
  if (joined) {
    const rule = materials[config.material];
    for (let y = 0; y < height; y++) scene.text(y, left(0), rule[y === 0 ? 6 : y === height - 1 ? 3 : 5], 1);
  }
  return finish(scene, engine, input, ornament,
    { arrangement, badge, ...traits }, { box, roles, reveal, input, joined }, occupied(cells));
}

// A small round brush for the 2 by 4 dot lattice. Interpolate through every
// dot column or row, including steep bends and the ends of closed curves.
export function stroke(dots, points, radius, ink) {
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1];
    const dx = points[i][0] - x, dy = points[i][1] - y;
    const n = Math.ceil(Math.hypot(dx, dy) * 2) || 1;
    for (let step = 0; step <= n; step++) {
      const cx = x + dx * step / n, cy = y + dy * step / n;
      for (let v = Math.ceil(cy - radius); v <= cy + radius; v++) {
        if (!dots[v]) continue;
        for (let u = Math.ceil(cx - radius); u <= cx + radius; u++) {
          if (u >= 0 && u < dots[v].length && (u - cx) ** 2 + (v - cy) ** 2 <= radius ** 2) dots[v][u] = ink(u, v);
        }
      }
    }
  }
}

// Keep height, direction, and the position of each individual pixel in ASCII.
// Scene handles ordinary strokes, punctuation and the remaining decorations.
function fallback(ch) {
  if ('❧☙'.includes(ch)) return ch === '❧' ? '(' : ')';
  if ('▁▂▃▄▅▆▇█'.includes(ch)) return '_.-=+*##'['▁▂▃▄▅▆▇█'.indexOf(ch)];
  if ('▘▝▀'.includes(ch)) return "'";
  if ('▖▗'.includes(ch)) return '.';
  if ('◤◢▞'.includes(ch)) return '/';
  if ('◥◣▚'.includes(ch)) return '\\';
  if ('▛▜▟▙'.includes(ch)) return '#';
  const bits = ch.codePointAt(0) - 0x2800;
  if (bits < 1 || bits > 255) return ch;
  if (!(bits & 0xf6)) return "'";
  if (!(bits & 0x3f)) return '_';
  if (!(bits & 0xe4)) return '-';
  if (!(bits & 0x1b)) return '.';
  if (!(bits & 0x53)) return '/';
  if (!(bits & 0xac)) return '\\';
  return (bits & 0x09) && (bits & 0xc0) ? '#' : ':';
}
