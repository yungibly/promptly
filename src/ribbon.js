import { Scene, left } from './scene.js';
import { random } from './random.js';
import { mix, ramp } from './systems/raster.js';
import { alphabets, materials } from './ornaments.js';
import { contrastInk } from './palettes.js';

// A ribbon alternates fields and short intervals. Each interval can join two
// fabrics, turn one out to the terminal, or break and show two independent
// ends. All its cells travel with the actual word on their left.
function planRibbon(config) {
  const { layoutSeed, roleSeed, motifSeed, interactionSeed, label, info, user,
    height, weight, connectivity, symmetry, spread, fragments, density } = config;
  const layout = random(layoutSeed, 'structure:ribbon:fields');
  const panels = random(roleSeed, 'structure:ribbon:panels');
  const motif = random(motifSeed, 'structure:ribbon:pattern');
  const links = random(interactionSeed, 'structure:ribbon:links');
  const items = [];
  if (info) {
    if (user) items.push({ role: 'username', width: label.length > 12 ? 6 : 8 });
    items.push({ role: 'directory', width: user ? 17 : 21 });
    if (layout.chance(0.4)) items.reverse();
  }
  if (label) items.splice(layout.pick([0, 0, items.length]), 0, { role: 'label', width: label.length });
  const n = items.length;
  // The field in reverse video can be anywhere. Other fields may recede into
  // a tinted ground or leave a window through to the terminal background.
  const focus = panels.int(0, n - 1);
  const grades = panels.chance(0.5) ? ['tint', 'accent', 'pale'] : ['accent', 'tint', 'pale'];
  for (let i = 0; i < n; i++) {
    const order = (i - focus + n) % n;
    const shade = weight < 0.22 ? 'tint' : grades[order];
    const window = order && (weight < 0.22 || panels.chance(0.88 - weight));
    items[i].ground = weight && !window ? shade : null;
  }

  // Two margins per word are untouchable. Labelled prompts can temporarily
  // trade some of the directory's capacity for the full inscription.
  const limit = height > 1 ? 65 : label ? 44 : 37;
  const path = items.find((p) => p.role === 'directory');
  let space = limit - items.reduce((sum, item) => sum + item.width + 2, 0);
  if (path && space < 2) {
    path.width -= 2 - space;
    space = 2;
  }
  const profile = motif.pick(['pleat', 'steps', 'check', 'hatch', 'fade', 'inlay', 'piping', 'fold']);
  const end = motif.pick(['bias', 'round', 'tip', 'square', 'line', 'back']);
  const mirror = symmetry === 'mirror';
  const intervals = Array.from({ length: n + 1 }, (_, i) => ({
    width: 0, cut: false, reverse: links.chance(0.5),
    edge: i === 0 || i === n ? end : motif.pick([end, 'bias', 'tip', 'round']),
  }));
  const target = layout.pick([0, n, ...items.slice(1).map((_, i) => i + 1)]);
  let spare = weight ? Math.min(space, Math.round(1 + 1.8 * weight + 2 * density + 2 * spread)) : 0;
  for (let i = 1; i < n && spare; i++) {
    if (mirror && i > n - i) break;
    const ends = mirror && i !== n - i ? [i, n - i] : [i];
    if (spare < ends.length || !ends.every((j) => items[j - 1].ground && items[j].ground)) continue;
    if (!links.chance(connectivity)) for (const j of ends) {
      intervals[j].cut = true;
      intervals[j].width++;
      spare--;
    }
  }
  // Give one interval most of the drawing. The rest of the budget can split
  // into thinner returns at selected edges. A mirror spends cells in pairs.
  const locations = [target, ...intervals.map((_, i) => i).filter((i) => i !== target)].slice(0, fragments);
  while (spare > 0) {
    const i = layout.chance(0.50) ? target : layout.pick(locations);
    const opposite = mirror ? n - i : i;
    if (opposite !== i && spare < 2) break;
    intervals[i].width++;
    spare--;
    if (opposite !== i) {
      intervals[opposite].width++;
      spare--;
    }
  }
  const ornament = intervals.reduce((sum, p) => sum + p.width, 0);
  if (path) path.width += Math.min(space - ornament, (height > 1 ? 36 : 24) - path.width);
  const rail = height > 1 && weight > 0 && links.chance(connectivity);
  return { items, intervals, profile, target, rail, mirror };
}

function material(config) {
  const { colors, alphabet, ornamentSeed, glyphs, complexity } = config;
  const ink = random(config.artSeed, 'material:ribbon');
  const detail = random(ornamentSeed, 'ornament:ribbon');
  const [a, b] = ink.chance(0.5) ? [colors[2], colors[3]] : [colors[3], colors[2]];
  const [text, paper] = colors.slice(5);
  const tint = mix(paper, b, 0.08 + 0.007 * complexity + ink.next() * 0.09);
  const pale = mix(a, text, 0.5);
  const badge = detail.pick(alphabet === 'geometric' ? ['◆', '◇', '○'] : alphabet === 'granular' ? ['▪', '•'] : alphabets[alphabet].atoms);
  return {
    text, paper, a, b, badge, accent: a, pale, tint, counter: colors[4],
    quiet: mix(colors[1], text, 0.4), line: materials[config.material],
    ascii: glyphs === 'ascii', powerline: glyphs === 'powerline',
    detail: complexity, phase: detail.int(0, 1), marker: detail.pick(['›', '❯', '❯', '▸']),
  };
}

const mark = (text, fg, bg) => ({ text, ink: bg ? { fg, bg, exact: true } : fg });
const padding = (bg) => mark(' ', bg ?? 0, bg);

function field(item, config, paint) {
  const { role, width, ground } = item;
  const bg = paint[ground];
  const inverse = ground === 'accent' || ground === 'pale';
  const preferred = role === 'directory' ? paint.text : role === 'label' ? paint.b : paint.quiet;
  const ink = bg ? { fg: contrastInk(bg, inverse ? paint.paper : preferred), bg } : preferred;
  return role === 'label' ? { text: config.label, ink } : { role, width, ink };
}

// One angled cut splits a cell between its two neighbours. Full-height
// Powerline faces are opt-in. Vanilla Unicode uses box and triangle blocks.
function splice(edge, facing, paint, fg, bg) {
  if (edge === 'line') return mark(paint.line[5], fg, bg);
  const faces = {
    bias: paint.ascii ? '/\\' : '◢◤', back: paint.ascii ? '\\/' : '◥◣', square: '▐▌',
  };
  faces.tip = paint.powerline ? '◀▶' : faces.back;
  faces.round = paint.powerline ? '◖◗' : faces.square;
  return mark(faces[edge][Number(facing)], fg, bg);
}

// Sample a pattern between two colours, including transitions only two cells
// wide. Each half block carries a second colour. A higher detail setting
// subdivides the patch without extending the prompt.
function patch(width, from, to, profile, paint) {
  if (!width) return [];
  const { a, b, text, paper, detail, phase, counter, badge, line, ascii } = paint;
  const highlight = mix(counter, text, 0.15);
  const stops = detail >= 6 ? [from, b, highlight, to] : [from, a, to];
  const strip = ramp(stops, width + 2);
  const peak = Math.floor(width / 2);
  return Array.from({ length: width }, (_, i) => {
    const tone = strip[i + 1];
    const up = (Math.floor(i / (detail >= 5 ? 1 : 2)) + phase) % 2;
    const deep = mix(tone, paper, 0.55);
    switch (profile) {
      case 'pleat': return mark((ascii ? '_-' : '▄▀')[up], tone, deep);
      case 'steps': return mark((ascii ? '_-=+*##' : '▁▂▃▄▅▆▇')[Math.floor(7 * (i + 0.5) / width)], to, from);
      case 'check': return mark((ascii ? '+#' : '▚▞')[up], tone, deep);
      case 'hatch': return mark(phase ? '╱' : '╲', deep, tone);
      case 'fade': return mark((ascii ? '.:#' : '░▒▓')[Math.floor(3 * (i + 0.5) / width)], to, from);
      case 'fold': return mark((ascii ? '/\\' : '◢◣')[up], tone, deep);
      case 'inlay': return i === peak ? mark(badge, contrastInk(tone, paper), tone) : padding(tone);
      case 'piping': return mark(i === peak ? line[5] : '▐', deep, tone);
    }
  });
}

// Make a continuous interval or split it around a one-cell opening. On an
// outside edge the terminal itself is the unpainted half of the last cell.
function interval(plan, i, paint) {
  const { width, cut, reverse, edge } = plan.intervals[i];
  if (!width) return [];
  const before = paint[plan.items[i - 1]?.ground], after = paint[plan.items[i]?.ground];
  const profile = plan.profile;
  const end = (cells, inner, right) => {
    if (!cells) return [];
    const tip = cells === 1 ? inner : inner === paint.a ? paint.tint : paint.a;
    const flip = plan.mirror && right && (edge === 'bias' || edge === 'back' || edge === 'tip' && !paint.powerline);
    const style = flip ? edge === 'bias' ? 'back' : 'bias' : edge;
    const cap = splice(style, right, paint, edge === 'line' ? paint.b : tip);
    const band = patch(cells - 1, tip, inner, profile, paint);
    return right ? [...band.reverse(), cap] : [cap, ...band];
  };
  if (cut) {
    const first = reverse ? Math.ceil((width - 1) / 2) : Math.floor((width - 1) / 2);
    return [...end(first, before, true), padding(), ...end(width - 1 - first, after, false)];
  }
  if (!before && !after) {
    // No fabric under a cap would leave an isolated, half-painted triangle.
    // Use a small free-standing mark or a rectangular swatch instead.
    if (width === 1) return [mark(paint.badge, paint.a)];
    return patch(width, paint.a, paint.tint, profile, paint);
  }
  if (!before) return end(width, after, false);
  if (!after) return end(width, before, true);
  if (width === 1) return [splice(edge, reverse, paint, reverse ? before : after, reverse ? after : before)];
  return patch(width, before, after, profile, paint);
}

export function ribbon(config) {
  const plan = planRibbon(config);
  const paint = material(config);
  const scene = new Scene(config.weight ? config.height : Math.min(config.height, 2), config.glyphs);
  const parts = [];
  const n = plan.items.length;
  for (const [i, item] of plan.items.entries()) {
    const bg = paint[item.ground];
    parts.push(...interval(plan, i, paint));
    if (bg || plan.intervals[i].width || i) parts.push(padding(bg));
    parts.push(field(item, config, paint));
    if (bg || plan.intervals[i + 1].width || plan.items[i + 1]?.ground) parts.push(padding(bg));
  }
  parts.push(...interval(plan, n, paint));
  const width = parts.reduce((sum, p) => sum + (p.width ?? p.text.length), 0);
  const x = plan.rail ? 3 : 0;
  if (config.info) scene.live(0, left(x), width, parts, { flow: true });
  else {
    let dx = x;
    for (const part of parts) {
      scene.text(0, left(dx), part.text, part.ink);
      dx += part.text.length;
    }
  }
  const y = scene.rows - 1;
  if (plan.rail) {
    scene.text(0, left(), paint.line[6] + paint.line[10], paint.a);
    scene.text(y, left(), paint.line[3] + paint.line[10], paint.b);
  }
  if (scene.rows === 3) {
    if (plan.rail) scene.text(1, left(), paint.line[5], paint.a);
    const length = Math.min(16, Math.max(4, Math.round(width / 2)));
    ramp([paint.a, paint.b, paint.tint], length).forEach((ink, i) => scene.text(1, left(i + x), '▀', ink));
  }
  const input = y ? plan.rail ? 2 : 0 : width + 1;
  scene.text(y, left(input), paint.marker, 4);
  scene.runs.at(-1).purpose = 'input';
  return {
    scene, cursor: input + 2, rightPrompt: '',
    program: {
      engine: 'ribbon/1', derivation: { ...plan, x, width, input },
      annotations: { marker: scene.runs.at(-1).text, badge: paint.badge, phase: paint.phase },
      stats: { fields: n, patches: plan.intervals.filter((p) => p.width > 1).length, span: width },
    },
  };
}
