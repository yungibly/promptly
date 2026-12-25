import { Scene, anchor, left } from './scene.js';
import { random } from './random.js';
import { alphabets, materials } from './ornaments.js';
import { roleMasks, rolePorts } from './interactions.js';
import { mix, ramp } from './systems/raster.js';
import { contrastRatio } from './chromatic.js';

// In a one-line prompt, input follows the last visible cell of the text,
// without filling out the maximum username or path. In a stack, reservations
// instead hold the alignment of the lines as the directory changes length.
function planRoles(config) {
  const { roleSeed, height, fragments, connectivity, spread, label, info } = config;
  const rng = random(roleSeed, 'structure:relations-v9:layout');
  const stack = info && config.user && fragments > 1 && height > 1 && rng.chance(height === 3 ? 0.85 : 0.32);
  const split = !stack && info && config.user && !label && fragments > 1 && height > 1 && rng.chance(spread ** 4 * 0.35);
  const follow = height === 1 || stack && height === 2;
  const rail = height > 1 && rng.chance(connectivity);
  const indent = rail ? rng.int(3, 5) : 0;
  const step = stack && rng.chance(spread) ? rng.int(2, 3) : 0;
  const groups = [];
  function reserve(names, row, at = 0) {
    const inline = follow && row === height - 1;
    const flow = height === 1 && info;
    const x = at ? 0 : indent + (row ? step : 0);
    const items = names.map((role) => {
      if (role === 'label') return { role, text: label, width: label.length };
      if (role === 'username') return { role, width: inline ? 8 : rng.int(10, 12) };
      return { role, width: inline ? rng.int(17, 19) : rng.int(28, 36) };
    });
    const path = items.find((item) => item.role === 'directory');
    // Make room for both margins of a frame, a real gutter before any
    // leader, then a clear cell, the marker and a final space for typing.
    const limit = (inline ? (label ? 47 : 40) - 3 : 78) - x;
    const gutters = items.length - 1;
    const joint = flow && names.length > 1 && rng.chance(connectivity);
    let gap = joint ? rng.int(4, 6) : rng.chance(0.24) && items[0].role === 'username' ? 4 : 3;
    let allowance = flow ? rng.int(4, 6) + Math.round(spread * 2) : inline ? rng.int(4, 6) : rng.int(5, 8);
    const extent = () => items.reduce((n, item) => n + item.width, allowance + gutters * gap + Number(inline && !flow));
    if (extent() > limit) allowance = Math.max(4, allowance - (extent() - limit));
    if (extent() > limit) gap = 3;
    if (extent() > limit && gutters) gap = 1;
    if (extent() > limit && path) path.width = Math.max(11, path.width - (extent() - limit));
    if (extent() > limit) allowance -= extent() - limit;
    const width = extent();
    groups.push({ id: groups.length, row, x: at ? 79 - width : x, at, items, inline, flow, joint, gap, allowance, width });
  }
  const labelItems = label ? ['label'] : [];
  if (!info) reserve(labelItems, 0);
  else if (!config.user) reserve([...labelItems, 'directory'], 0);
  else if (split) {
    reserve(['directory'], 0);
    reserve(['username'], 0, 1000);
  } else if (stack) {
    const pathFirst = rng.chance(follow ? 0.68 : 0.24);
    reserve(pathFirst ? ['directory'] : [...labelItems, 'username'], 0);
    reserve(pathFirst ? [...labelItems, 'username'] : ['directory'], 1);
  } else {
    const roles = rng.chance(0.66) ? ['username', 'directory'] : ['directory', 'username'];
    reserve([...labelItems, ...roles], 0);
  }
  const last = groups.at(-1);
  const divider = height === 3 && !stack ? { row: 1, width: rng.int(9, 16) + Math.round(7 * spread) } : null;
  const marker = { row: height - 1, x: follow ? last.x + last.width + 1 : rail ? rng.int(2, 4) : rng.pick([0, 0, 1, 2]) };
  return { groups, marker, divider, follow, attach: follow ? 'follow' : rail ? 'rail' : 'align', rail };
}

// Proposals compete inside a reservation. Fill accounts for the maximum
// number of live text cells on a surface. Edge counts the extra outside cells,
// including the inner space that keeps each cap clear of the text.
function treatments(config, plan) {
  const { weight, complexity, engine, fragments, density, roleSeed } = config;
  const rng = random(roleSeed, 'structure:relations-v9:treatments');
  const surface = engine === 'surface';
  const budgets = {
    fill: surface ? Math.ceil(weight * 1.85 * plan.groups.reduce((sum, group) => sum + group.width, 0)) : 0,
    edge: weight ? 2 + Math.round(weight * 13) : 0,
    treatments: fragments,
  };
  const used = { fill: 0, edge: 0, treatments: 0 };
  const proposals = [], accepted = [];
  for (const group of plan.groups) {
    const { items, id, allowance, gap, flow } = group;
    const path = items.findIndex((item) => item.role === 'directory');
    const user = items.findIndex((item) => item.role === 'username');
    const whole = items.map((_, i) => i);
    const length = Math.min(allowance, 2 + Math.round(8 * density * weight + (flow && weight ? 1 : 0)));
    const paired = 2 * Math.floor(length / 2);
    const offer = (op, targets, edge, bias, filled = false, side = 'both') => {
      const fill = filled ? targets.reduce((sum, i) => sum + items[i].width, 0) : 0;
      proposals.push({ group: id, op, targets, side, edge, fill, priority: Number((rng.next() + bias).toFixed(5)) });
    };
    const side = flow && rng.chance(0.28) ? 'right' : 'left';
    if (surface) {
      offer('stripe', whole, length, flow ? 0.22 : 0, false, side);
      if (length > 2) offer('stripe', whole, 2, -1, false, 'left');
      offer('panel', whole, paired, 0.3 + weight, true);
      if (items.length > 1) {
        if (fragments > 1 && gap >= 3 && complexity >= 4) offer('segments', whole, paired, 0.45 + weight, true);
        if (flow && fragments > 1 && gap >= 3) offer('islands', whole, paired, 0.3 + 0.7 * weight, true);
        for (const target of [path, user]) if (target >= 0) offer('chip', [target], Math.min(4, paired), target === path ? 0.7 : 0.45, true);
      }
    } else {
      offer('pin', whole, 2, 0, false, 'left');
      if (!plan.rail) offer('rule', whole, length, flow ? 0.38 : 0.18, false, side);
      offer('brackets', whole, 4, 0.06 + weight * 0.25);
      if (!plan.rail && (!group.inline || flow)) offer('wings', whole, Math.max(4, paired), 0.3 * weight);
      if (flow && fragments > 1 && user >= 0) offer('brackets', [user], 4, 0.15);
      if (items.length > 1 && path >= 0 && complexity >= 4) offer('brackets', [path], 4, 0.2);
    }
    offer('plain', whole, 0, !surface && plan.rail ? 0.5 : -2);
  }
  // Let the directory have first choice when only one line can be treated.
  const primary = plan.groups.find((group) => group.items.some((item) => item.role === 'directory'))?.id;
  for (const group of [...plan.groups].sort((a, b) => Number(b.id === primary) - Number(a.id === primary))) {
    const choices = proposals.filter((p) => p.group === group.id).sort((a, b) => b.priority - a.priority);
    for (const p of choices) {
      if (accepted.some((a) => a.group === group.id)) p.reason = 'group-already-treated';
      else if (p.edge > group.allowance) p.reason = 'no-room';
      else if (used.edge + p.edge > budgets.edge || used.fill + p.fill > budgets.fill) p.reason = 'visual-weight-budget';
      else if (used.treatments >= budgets.treatments && p.op !== 'plain') p.reason = 'treatment-budget';
      p.accepted = !p.reason;
      if (!p.accepted) continue;
      accepted.push(p);
      used.edge += p.edge;
      used.fill += p.fill;
      used.treatments += Number(p.op !== 'plain');
    }
  }
  const repeats = Math.min(fragments, Math.floor((complexity + 1) / 4));
  // A short stroke can sit outside a group or carry its internal joint. Its
  // profile has a separate stream so it can never displace a reservation.
  const motif = random(config.motifSeed, 'structure:relations-v9:motif');
  const profile = motif.pick(surface ? ['steps', 'inlay', 'fade', 'ridge'] : ['taper', 'prism', 'bead', 'stitch']);
  return { accepted, proposals, budgets, used, repeats, profile };
}

const literal = (text, ink = 0) => ({ text, ink });
const space = (bg) => literal(' ', bg ? { fg: bg, bg } : 0);
const pixel = (text, fg, bg) => literal(text, bg ? { fg, bg, exact: true } : fg);

// The directory leads in value contrast. Tints and dividers borrow from one
// accent pair. Ink on a panel still goes through the compiler's contrast test.
function finish(config, treatment) {
  const rng = random(config.roleSeed, 'material:relations-v9');
  const detail = random(config.ornamentSeed, 'ornament:relations-v9');
  const { colors, weight, complexity, alphabet, material, symmetry } = config;
  const [accent, secondary] = rng.pick([[2, 3], [3, 2]]).map((index) => colors[index]);
  const paper = colors[6], ink = colors[5];
  const shade = mix(paper, accent, 0.10 + weight * 0.12);
  const line = materials[material];
  const pins = { geometric: '◇◆○◈', granular: '▪•▸', technical: '⊕⊙', punctuation: ':*+', runic: alphabets.runic.atoms };
  const pin = detail.pick([...pins[alphabet]]);
  const corners = detail.pick([...alphabets[alphabet].pairs, [line[5], line[5]]]);
  const caps = [['▐', '▌'], ['◖', '◗'], ['◀', '▶'], ['░', '░'], [' ', ' ']];
  const firstCap = detail.pick(caps);
  const lastCap = symmetry === 'mirror' || detail.chance(0.80) ? firstCap : detail.pick(caps);
  const solid = rng.chance(0.22 + weight * 0.25);
  const join = detail.pick(['·', '·', '│', '›', '◇', ...alphabets[alphabet].separators.filter((glyph) => glyph !== ' ')]);
  const marker = detail.pick(['❯', '❯', '›', '▸', '›']);
  return {
    line, pin, corners, caps: [firstCap[0], lastCap[1]], marker, solid,
    mirror: symmetry === 'mirror', profile: treatment.profile, repeats: treatment.repeats,
    join: complexity <= 2 ? '·' : join, detailed: complexity >= 6,
    powerline: config.glyphs === 'powerline', wash: rng.chance(0.68),
    ink, paper, accent, secondary, shade, quiet: colors[0], rule: colors[1],
    username: mix(colors[1], ink, 0.36), directory: mix(accent, ink, 0.63), label: secondary,
    seam: detail.pick(['▌', '◗', '▶', '▐']), stroke: detail.pick(['┈', '┄', '─']),
    bead: complexity >= 5 && detail.chance(0.5),
  };
}

// A tiny mark, bounded by the same edge or joint as an ordinary separator.
// Sample the silhouette at cell centers. Reflected profiles meet in the
// middle, while the others point either into or out of the text.
function motifStroke(width, paint, bg, reverse = false) {
  const { profile, accent, secondary, rule, line, pin, detailed, mirror, repeats } = paint;
  const center = (width - 1) / 2;
  const colors = ramp(detailed ? [rule, secondary, accent] : [rule, accent], width);
  return Array.from({ length: width }, (_, x) => {
    const t = width === 1 ? 1 : (reverse ? width - x - 1 : x) / (width - 1);
    const peak = 1 - Math.abs(x - center) / Math.max(1, center);
    const tone = mirror ? peak : t;
    const fg = colors[Math.round(tone * (width - 1))];
    const dot = (ch) => pixel(ch, fg, bg);
    switch (profile) {
      case 'steps': return dot('▂▄▆█'[Math.round(3 * tone)]);
      case 'ridge': return dot('▂▃▄▅▆▇█'[Math.round(6 * peak)]);
      case 'fade': return dot('░▒▓█'[Math.round(3 * tone)]);
      case 'inlay': return pixel('▐', fg, mix(fg, bg ?? paint.paper, 0.52));
      case 'prism': return dot(x < center ? '╱' : x > center ? '╲' : '╳');
      case 'taper': return dot(tone < 0.35 ? '┄' : tone < 0.75 ? '─' : '━');
      case 'bead': return dot(x === Math.round(center) ? pin : line[10]);
      case 'stitch': return dot(repeats > 0 && x % Math.max(2, Math.ceil(width / repeats)) === 0 ? pin : line[10]);
    }
  });
}

function edge(op, count, side, paint, bg) {
  if (!count) return [];
  const { pin, corners, caps, line, accent, rule, secondary } = paint;
  // Work from the inside out. Keep the same nearest margin even when the
  // other end is shorter, and reverse only the leading edge.
  const parts = [space(bg)];
  if (count >= 3 && (op === 'stripe' || op === 'rule')) {
    const mark = motifStroke(count - 1, paint, null, Boolean(side));
    return side ? parts.concat(mark) : mark.concat(parts);
  }
  const fade = count === 2 ? [accent] : ramp([accent, rule], count - 1);
  for (let i = 1; i < count; i++) {
    const outer = i === count - 1;
    if (bg) {
      // Full-height round and pointed ends require Powerline. Font triangles
      // tend to float off the edge, so the default uses two-tone half blocks.
      const cap = caps[side];
      const tint = mix(bg, bg === accent ? paint.paper : secondary, i / count * 0.65);
      if (!outer || cap === ' ') parts.push(space(paint.detailed ? tint : bg));
      else if (!paint.powerline && /[◖◗◀▶]/u.test(cap)) parts.push(pixel(side ? '▌' : '▐', bg, tint));
      else parts.push(pixel(cap, bg));
    } else if (op === 'stripe') parts.push(pixel(side ? '▌' : '▐', accent));
    else if (op === 'brackets') parts.push(literal(corners[side], accent));
    else if (op === 'pin' || op === 'rule' && outer || op === 'wings' && outer && paint.detailed) parts.push(literal(pin, accent));
    else parts.push(literal(outer ? line[side ? 8 : 2] : line[10], fade[i - 1]));
  }
  return side ? parts : parts.reverse();
}

// Keep the lighter voice of the username even on an inverted panel. A
// slightly softer ink is used only when the actual pair remains readable.
function typeInk(role, bg, paint) {
  if (!bg) return paint[role];
  const high = bg === paint.shade ? paint.ink : paint.paper;
  if (role === 'directory') return { fg: high, bg };
  const softened = mix(high, bg, 0.22);
  const candidates = [paint[role], softened, high];
  return { fg: candidates.find((fg) => contrastRatio(fg, bg) >= 4.5) ?? high, bg };
}

function joinFields(group, op, i, backgrounds, paint, weight) {
  const { items, gap, joint } = group;
  const previous = backgrounds[i - 1], bg = backgrounds[i];
  const connect = joint && gap > 3 && i === items.length - 1 && weight > 0.1;
  if (!weight || gap === 1 || Boolean(bg) !== Boolean(previous)) {
    return { kind: 'space', parts: [space(bg && previous ? bg : null)] };
  }
  if (op === 'segments') {
    const blend = ramp([previous, bg], connect ? gap - 1 : 2);
    const parts = [space(previous)];
    for (let j = 1; j < blend.length; j++) parts.push(pixel(paint.seam, blend[j - 1], blend[j]));
    return { kind: connect ? 'gradient' : 'seam', parts: parts.concat(space(bg)) };
  }
  if (op === 'islands') {
    const depth = connect && gap >= 5 ? 2 : 1;
    return { kind: 'gap', parts: [...edge(op, depth, 1, paint, previous), space(), ...edge(op, depth, 0, paint, bg)] };
  }
  if (connect && !['rule', 'stripe', 'wings'].includes(op)) {
    return { kind: 'stroke', parts: [space(bg), ...motifStroke(gap - 2, paint, bg), space(bg)] };
  }
  const word = gap === 4 && items[i - 1].role === 'username' && items[i].role === 'directory';
  return { kind: word ? 'word' : 'separator', parts: [space(bg), literal(word ? 'in' : paint.join, typeInk('rule', bg, paint)), space(bg)] };
}

function lettering(group, proposal, paint, config) {
  const { op, targets, fill, edge: count } = proposal;
  const { items } = group;
  const before = proposal.side === 'left' ? count : proposal.side === 'right' ? 0 : count / 2;
  const { shade, accent, secondary, solid } = paint;
  const parts = [], joins = [];
  const wash = group.inline && !group.flow && paint.wash && fill > 0 && targets.includes(items.length - 1);
  const backgrounds = items.map((item, i) => {
    if (!fill || !targets.includes(i)) return null;
    if (wash) return i === items.length - 1 || op === 'panel' ? shade : secondary;
    if (op === 'segments' || op === 'islands') return (item.role === 'directory') === solid ? accent : shade;
    if (items.length === 1 && item.role === 'username') return shade;
    return solid ? accent : shade;
  });
  for (const [i, item] of items.entries()) {
    const bg = backgrounds[i];
    if (i > 0) {
      const join = joinFields(group, op, i, backgrounds, paint, config.weight);
      joins.push(join.kind);
      parts.push(...join.parts);
    }
    if (i === targets[0]) parts.push(...edge(op, before, 0, paint, bg));
    const ink = typeInk(item.role, bg, paint);
    parts.push(item.role === 'label' ? literal(item.text, ink) : { ...item, ink });
    if (i === targets.at(-1)) parts.push(...(wash ? [space(bg)] : edge(op, count - before, 1, paint, bg)));
  }
  return { parts, wash, joins };
}

// A continuous, low-contrast guide occupies only the unused part of a live
// inline reservation. Brightness converges on the input end, even at HOME.
function leader(width, paint, config, wash) {
  const { quiet, paper, accent, stroke, shade, secondary } = paint;
  const terminal = Math.min(width, 3 + Math.round(6 * config.density));
  if (wash) {
    const stops = paint.detailed ? [shade, secondary, accent] : [shade, accent];
    const colors = [...Array(width - terminal).fill(shade), ...ramp(stops, terminal)];
    return { text: ' '.repeat(width), ink: colors.map((bg) => ({ fg: bg, bg })) };
  }
  const glow = mix(quiet, accent, 0.2 + 0.5 * config.weight);
  const rest = mix(paper, quiet, 0.53);
  const ink = ramp([rest, quiet, glow], width);
  const text = Array.from({ length: width }, (_, i) => {
    const distance = width - i;
    if (distance === 1) return '╴';
    if (distance < terminal) return '─';
    if (distance === terminal && paint.bead) return '•';
    if (!paint.detailed) return (distance - terminal) % 12 < 6 ? '┄' : '─';
    return (distance - terminal) % 10 < 5 ? stroke : stroke === '─' ? '┄' : '─';
  }).join('');
  return { text, ink };
}

function drawGroup(scene, group, proposal, paint, config) {
  const { row, x, at, width, inline } = group;
  const start = (dx = 0) => anchor(at, x + dx - Math.floor(at * 78 / 1000));
  const { parts, wash, joins } = lettering(group, proposal, paint, config);
  const guide = inline && config.height > 1 && config.weight > 0;
  if (guide && !wash) parts.push(space());
  const pad = guide ? leader(width, paint, config, wash) : undefined;
  const result = { group: group.id, op: proposal.op, joins, guide: guide ? wash ? 'wash' : 'rule' : null };
  if (config.info) {
    scene.live(row, start(), width, parts, group.flow ? { flow: true } : pad);
  } else {
    let offset = 0;
    for (const part of parts) {
      scene.text(row, start(offset), part.text, part.ink);
      offset += part.text.length;
    }
    result.width = offset;
  }
  return result;
}

// A spare baseline becomes a short rule under the first line. Its end points
// back into the input rail where one exists. Marks subdivide that same stroke.
function drawConnections(scene, plan, treatment, paint, config) {
  const { groups, marker, rail, divider, follow } = plan;
  const { accent, secondary, quiet, line, pin } = paint;
  if (!config.weight) return;
  if (divider) {
    const width = Math.round(divider.width * (0.45 + 0.55 * config.density));
    const fade = ramp([accent, secondary, quiet], width);
    const nodes = new Set();
    const count = Math.min(treatment.repeats, Math.floor(width / 5));
    for (let i = 1; i <= count; i++) nodes.add(Math.round(i * (width - 1) / (count + 1)));
    for (let i = rail ? 1 : 0; i < width; i++) {
      const ch = config.engine === 'surface' && config.weight > 0.3 ? '▀'
        : nodes.has(i) ? pin : i === 0 ? line[2] : i === width - 1 ? line[8] : line[10];
      scene.text(divider.row, left(i), ch, fade[i]);
    }
  }
  if (rail) {
    const inks = ramp([quiet, accent], scene.rows);
    for (let row = 0; row < scene.rows; row++) {
      const bottom = row === scene.rows - 1;
      const group = groups.find((g) => g.row === row);
      const length = bottom && !follow ? marker.x : group ? group.x - 1 : 1;
      const corner = line[row === 0 ? 6 : bottom ? 3 : 7];
      scene.text(row, left(), corner, inks[row]);
      const pinned = group && paint.detailed && treatment.accepted.some((p) => p.group === group.id && p.op === 'plain');
      for (let i = 1; i < length; i++) {
        const ink = paint.detailed ? mix(inks[row], bottom ? config.colors[4] : secondary, i / length) : inks[row];
        scene.text(row, left(i), pinned && i === length - 1 ? pin : line[10], ink);
      }
    }
  } else if (!follow && marker.x) {
    scene.text(marker.row, left(), marker.x === 1 ? paint.marker : line[2] + line[10], paint.rule);
  }
}

export function composeRelationsV9(config) {
  const plan = planRoles(config);
  const treatment = treatments(config, plan);
  const paint = finish(config, treatment);
  const scene = new Scene(config.height, config.glyphs);
  const finishes = plan.groups.map((group) => drawGroup(scene, group, treatment.accepted.find((p) => p.group === group.id), paint, config));
  if (!config.info && config.height === 1) plan.marker.x = finishes[0].width + 1;
  drawConnections(scene, plan, treatment, paint, config);
  scene.text(plan.marker.row, left(plan.marker.x), paint.marker, 4);
  scene.runs.at(-1).purpose = 'input';
  const rows = [...new Set(scene.runs.map((run) => run.row))].sort((a, b) => a - b);
  const rowMap = Object.fromEntries(rows.map((row, index) => [row, index]));
  scene.rows = rows.length;
  for (const run of scene.runs) run.row = rowMap[run.row];
  const roles = plan.groups.map(({ id, row, x, width, at }) => ({ id, row: rowMap[row], x, width: finishes[id].width ?? width, at }));
  const { accepted, proposals, used } = treatment;
  const links = finishes.flatMap((f) => f.joins).filter((kind) => ['gradient', 'stroke'].includes(kind)).length
    + finishes.filter((f) => f.guide).length + Number(plan.rail && config.weight > 0);
  return {
    scene, cursor: plan.marker.x + 2, rightPrompt: '',
    program: {
      engine: 'role-relations/4', lattice: { columns: 79, rows: config.height }, rowMap,
      traits: { weight: config.weight, density: config.density, alphabet: config.alphabet, material: config.material },
      derivation: { ...plan, roles, ...treatment },
      paint: finishes,
      annotations: { marker: scene.runs.at(-1).text, join: paint.join, caps: paint.caps, pin: paint.pin },
      interactions: { mode: 'roles', ports: rolePorts(roles), masks: roleMasks(roles), attachments: [] },
      stats: { fragments: plan.groups.length, groups: plan.groups.length, links,
        filledCells: used.fill, edgeCells: used.edge, treatments: used.treatments,
        accepted: accepted.length, rejected: proposals.length - accepted.length,
        span: Math.max(...roles.map((role) => role.x + role.width)) },
    },
  };
}
