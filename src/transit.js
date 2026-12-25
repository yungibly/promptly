import { left } from './scene.js';
import { random } from './random.js';
import { materials, alphabets } from './ornaments.js';
import { lettering, typeset } from './systems/plates.js';
import { mix, ramp } from './systems/raster.js';

// A route is a sequence of named stops with platforms on either side.
// Grow interchanges and sidings in the space left over by the stop names.
// An express can spend its entire allowance between names while a terminus
// puts most of it outside the first or last platform.
function route(config) {
  const { label, info, weight, spread, fragments, density, connectivity, symmetry, height } = config;
  const plan = random(config.layoutSeed, 'structure:transit:route');
  const joins = random(config.interactionSeed, 'structure:transit:joins');
  const motif = random(config.motifSeed, 'structure:transit:stations');
  const words = lettering(config);
  const n = words.length;
  const path = words.find((w) => w.role === 'directory');
  const room = (height > 1 ? 68 : label && info ? 44 : 37) - words.reduce((sum, w) => sum + (w.width ?? 0) + 2, 0);
  const allowance = path ? Math.min(room - 10, Math.max(3, room - 16)) : room;
  const length = Math.min(allowance, plan.int(3, 4) + Math.round((height > 1 ? 13 : 4) * spread));
  const mirror = symmetry === 'mirror';
  const main = plan.int(0, n);
  const lines = Array.from({ length: n + 1 }, (_, i) => ({
    length: Number(i > 0 && i < n), linked: joins.chance(connectivity), stops: [],
  }));
  // Keep the two platforms at opposite ends of a reflected route in step.
  for (let free = length - n + 1; free > 0;) {
    const i = plan.chance(0.56) ? main : plan.int(0, n);
    if (mirror && i !== n - i) {
      if (free < 2) break;
      lines[n - i].length++;
      free--;
    }
    lines[i].length++;
    free--;
  }
  if (path) path.width = Math.min(room - lines.reduce((sum, line) => sum + line.length, 0), height > 1 ? 33 : 22);
  for (const [i, line] of lines.entries()) {
    const last = line.length - 1;
    if (mirror && i > n - i) {
      const source = lines[n - i];
      line.linked = source.linked;
      line.stops = source.stops.map((x) => last - x);
      continue;
    }
    if (last < 0) continue;
    if (!i || i === n || last === 0) line.stops.push(i ? last : 0);
    else if (last > 1 && (main === i || motif.chance(0.6))) line.stops.push(motif.int(1, last - 1));
    // Insert secondary stops only where a length of rail remains on each
    // side. Empty sites between stops are available to the track painter.
    for (let j = 1; j < fragments && j < line.length; j++) {
      const x = motif.int(0, last);
      if (line.stops.every((v) => Math.abs(x - v) > 1) && motif.chance(density)) line.stops.push(x);
    }
    line.stops.sort((a, b) => a - b);
  }
  const station = plan.int(0, n - 1);
  const ground = weight && plan.chance(0.32 + weight * 0.68) ? weight > 0.62 ? 'signal' : 'platform' : null;
  return { words, lines, station, ground };
}

const signs = {
  geometric: ['◉', '◎', '◈', '⊙'], granular: ['●', '◍', '▪', '◆'],
};
const ascii = { '◉': 'O', '◍': '@', '◈': '@', '●': 'o', '▪': '#', '═': '=', '━': '=', '┄': '.', '◦': '.' };

// Steps change level in pairs. These small sections are independent of
// stop placement. Even a one-cell connection has room for a signal.
function track(config, line, i, paint) {
  const { kind, signal, station, up, strong, paper, direction } = paint;
  const { length, linked, stops } = line;
  const { colors, weight, complexity, material, glyphs } = config;
  const rail = materials[material][10];
  const tones = ramp(i % 2 ? [colors[3], colors[2]] : [colors[2], colors[3]], length);
  const raised = up === Boolean(i % 2);
  const bend = glyphs === 'ascii' ? (raised ? '/-\\' : '\\_/') : (raised ? '⠜⠉⠣' : '⢣⣀⡜');
  const entered = i > 0;
  const bed = linked && weight > 0.24 ? paper : null;
  return tones.map((tone, x) => {
    const at = stops.indexOf(x);
    const before = stops.includes(x - 1), after = stops.includes(x + 1);
    const start = before || x === 0, end = after || x === length - 1;
    let ch = rail, fg = tone, bg = bed;
    if (at >= 0) {
      ch = at ? station : signal;
      fg = colors[4];
      if (strong && !at) { fg = paper; bg = tone; }
    } else if (kind === 'bridge' && length >= 3 && !(start && end)) {
      ch = bend[start ? 0 : end ? 2 : 1];
    } else if (kind === 'express') {
      ch = (x + i + (direction ? 0 : 1)) % (complexity > 5 ? 2 : 3) ? rail : (direction ? '▸' : '◂');
    } else if (kind === 'tunnel' && length > 1) {
      ch = (x + i) % 2 && complexity > 4 ? '═' : rail;
      fg = paper;
      bg = tone;
    } else if (kind === 'local' && length >= 3) {
      ch = x % 2 && complexity > 3 ? '◦' : '┄';
    } else if (kind === 'transfer' && length > 1) {
      ch = (x === 0 && entered || x === length - 1 && !entered) ? '━' : complexity > 6 ? rail : '─';
    }
    return { text: glyphs === 'ascii' ? ascii[ch] ?? ch : ch, ink: { fg, bg, exact: true } };
  });
}

export function transit(config) {
  const { height, colors, complexity, weight, alphabet } = config;
  const { words, lines, station, ground } = route(config);
  const drawing = random(config.artSeed, 'structure:transit');
  const ink = random(config.artSeed, 'material:transit');
  const ornament = random(config.ornamentSeed, 'ornament:transit');
  const kind = drawing.pick(['express', 'transfer', 'local', 'bridge', ...(weight > 0.3 ? ['tunnel'] : [])]);
  const paper = colors[6];
  const terminals = signs[alphabet] && complexity <= 3 ? ['●', '◆', '○'] : signs[alphabet];
  const paint = {
    kind, paper, signal: ornament.pick(terminals ?? alphabets[alphabet].atoms),
    station: ornament.pick(complexity > 5 ? ['◎', '⊙', '◈'] : ['○', '◦']),
    up: drawing.chance(0.5), direction: drawing.chance(0.7), strong: weight > 0.46 && ink.chance(0.65),
  };
  const items = [];
  for (const [i, line] of lines.entries()) {
    if (line.length) items.push({ cells: track(config, line, i, paint) });
    if (!words[i]) continue;
    const { role } = words[i];
    const surface = i === station && ground;
    const reverse = surface === 'signal';
    const onLine = line.linked && lines[i + 1].linked && weight > 0.24;
    const bg = reverse ? colors[2] : surface || onLine ? paper : null;
    const fg = reverse ? paper : role === 'directory' ? 5 : role === 'label' ? 4 : 3;
    const gap = { text: ' ', ink: bg ? { fg, bg } : 0 };
    if (bg || i || line.length) items.push(gap);
    items.push({ ...words[i], ink: { fg, bg, bold: weight > 0.16 && role === 'directory' } });
    if (bg || i < words.length - 1 || lines[i + 1].length) items.push(gap);
  }
  const { scene, end, roles, boxes } = typeset(config, items, height > 1 ? 2 : 0);
  const input = height === 1 ? end + 1 : 2;
  if (height > 1) {
    const rule = materials[config.material];
    scene.text(0, left(), rule[6] + (lines[0].length ? rule[10] : ' '), 2);
    if (height === 3) {
      scene.text(1, left(), rule[7], 3);
      const length = Math.min(14, Math.floor(end / 2));
      const wash = ramp([colors[3], mix(colors[4], paper, 0.4)], length);
      wash.forEach((fg, x) => scene.text(1, left(x + 1), x === length - 1 || x % 4 === 2 ? paint.station : rule[10], fg));
    }
    scene.text(height - 1, left(), rule[3] + rule[10], 3);
  }
  scene.text(height - 1, left(input), ornament.pick(['❯', '▸', '›']), 4);
  scene.runs.at(-1).purpose = 'input';
  const arrangement = lines[0].length ? lines.at(-1).length ? 'through' : 'arrival'
    : lines.at(-1).length ? 'departure' : 'express';
  return {
    scene, cursor: input + 2, rightPrompt: '',
    program: {
      engine: 'transit/1', traits: { kind, arrangement, ground },
      derivation: { lines, station, roles, boxes, input },
      stats: { stops: lines.reduce((n, line) => n + line.stops.length, words.length), span: end },
    },
  };
}
