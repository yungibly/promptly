import { Scene, left } from './scene.js';
import { random } from './random.js';
import { roleMasks, rolePorts } from './interactions.js';
import { composeRelationsV9 } from './relations-v9.js';
import { stationery, typeInk, mark, pad, flourish, contour } from './lettering.js';
import { planTicket, ticketMark } from './ticket.js';
import { ramp } from './systems/raster.js';

// Protect the text before drawing. Each occupied interval keeps one clear
// cell against each of its neighbors. Unpainted words share a single space.
function margins(items, i, occupied) {
  const before = items[i - 1], after = items[i];
  if (!occupied && !before?.ground && !after?.ground) return before && after ? 1 : 0;
  return Number(Boolean(before)) + Number(Boolean(after));
}

function stripFor(config) {
  const { label, info, user, height, symmetry, weight, spread, density, engine } = config;
  const layout = random(config.layoutSeed, 'structure:lettering:layout');
  const roles = random(config.roleSeed, 'structure:lettering:fields');
  const motif = random(config.motifSeed, 'structure:lettering:cuts');
  const links = random(config.interactionSeed, 'structure:lettering:joins');
  const items = [];
  if (info) {
    if (user) items.push({ role: 'username', width: label.length > 12 ? 6 : 8 });
    items.push({ role: 'directory', width: 0 });
    if (layout.chance(0.33)) items.reverse();
  }
  if (label) items.splice(layout.pick([0, 0, items.length]), 0, { role: 'label', width: label.length });
  const focus = layout.chance(0.68) && info ? 'directory' : layout.pick(items).role;
  const strong = weight > 0 && roles.chance(0.42 + weight * 0.58);
  const voice = roles.pick(['a', 'b', 'text', null]);
  for (const item of items) {
    item.ground = null;
    item.bold = item.role === focus && strong;
    if (item.role === focus) item.tone = voice;
  }

  const path = items.find((item) => item.role === 'directory');
  const n = items.length;
  const limit = height > 1 ? 65 : label ? 44 : 37;
  const free = limit - items.reduce((sum, item) => sum + item.width, 0);
  // Even a 20-cell inscription leaves ten cells for the tail of the path.
  const minimum = path ? Math.min(user ? 17 : 21, free - 2 * n - 2) : 0;
  const footprint = (engine === 'prompt' ? n + 1 : 2 * n) + Math.round(
    weight * 3.1 + spread * 2.1 + density * 1.6 + layout.next() * 1.5);
  const budget = Math.min(free - minimum, footprint);
  const gaps = Array.from({ length: n + 1 }, () => []);
  const expense = () => gaps.reduce((sum, gap, i) => sum + margins(items, i, gap.length)
    + gap.reduce((cost, block) => cost + block.width, 0), 0);
  // Brackets, joined cuts and reflected trim have to fit as a unit.
  const place = (...parts) => {
    for (const { i, ...part } of parts) gaps[i].push({ width: 1, ...part });
    if (expense() <= budget) return true;
    for (const { i } of parts) gaps[i].pop();
    return false;
  };
  const strip = { items, gaps, place, roles, motif, links, mirror: symmetry === 'mirror' };
  const planner = { prompt: planPrompt, surface: planSurface, ticket: planTicket }[engine];
  const treatment = weight ? planner(strip, config) : {};
  const used = expense();
  if (path) path.width = Math.min(free - used, height > 1 ? 36 : 28);
  const width = items.reduce((sum, item) => sum + item.width, used);
  return { items, gaps, focus, treatment, budget, used, width };
}

function separator(strip, i, linked) {
  const { items, gaps, roles, place } = strip;
  if (gaps[i].length) return;
  const before = items[i - 1], after = items[i];
  const ground = before.ground === after.ground ? before.ground : null;
  if (!ground && (before.ground || after.ground)) return;
  if (before.role === 'username' && after.role === 'directory' && roles.chance(0.25)
    && place({ i, op: 'word', width: 2, ground })) return;
  const op = linked ? roles.pick(['line', 'dot', 'symbol']) : roles.pick(['dot', 'dot', 'space']);
  place({ i, op, ground });
}

// The narrowest style sets type directly on the terminal. Brackets can
// enclose a single word or a phrase. The longest stroke can sit outside it,
// pass between two words, or repeat in shorter strokes on opposing edges.
function planPrompt(strip, config) {
  const { items, gaps, place, motif, roles, links, mirror } = strip;
  const { fragments, connectivity, weight, density, spread } = config;
  const n = items.length;
  const profile = motif.pick(['star', 'rule', 'ticks', 'slash', 'wave', 'beads', 'pulse']);
  const inside = items.slice(1).map((_, i) => i + 1);
  const linked = inside.filter(() => links.chance(connectivity));
  const large = weight > 0.16;
  let available = fragments;
  if (large && roles.chance(0.27)) {
    const k = roles.int(0, n - 1);
    const [start, end] = mirror || roles.chance(0.42) ? [0, n] : [k, k + 1];
    if (place({ i: start, op: 'open' }, { i: end, op: 'close' })) available--;
  }

  const outside = [0, n].filter((i) => !gaps[i].length);
  const between = linked.filter((i) => !gaps[i].length);
  const spots = [...outside, ...between, ...between];
  const position = spots.length ? roles.pick(spots) : null;
  const stroke = (i, width) => ({ i, op: 'stroke', profile, width, side: i === 0 ? 'start' : i === n ? 'end' : 'center' });
  const pair = mirror || (outside.length === 2 && outside.includes(position) && roles.chance(0.18));
  const at = position === null ? [] : pair ? [...new Set([position, n - position])] : [position];
  // When words share a baseline, give their joint first refusal before
  // lengthening the flourish. Some inscriptions need no punctuation.
  for (const i of inside) if (!at.includes(i) && (linked.includes(i) || roles.chance(0.78))) {
    separator(strip, i, linked.includes(i));
  }
  if (available && at.length && (large || n === 1)) {
    const returns = outside.filter((i) => !at.includes(i));
    if (available > 1 && !mirror && returns.length && weight >= 0.32 && roles.chance(0.36)) {
      place(stroke(roles.pick(returns), 1));
    }
    const length = large ? Math.round(1 + 2 * weight + spread * 2 + density * 1.5) : 1;
    for (let w = length; w > 0; w--) if (place(...at.map((i) => stroke(i, w)))) break;
  }
  for (const i of inside) if (at.includes(i) || !gaps.some((gap) => gap.length)) separator(strip, i, linked.includes(i));
  return { profile, linked };
}

// A panel may tint a single field, carry a continuous phrase, or divide
// that phrase into contrasting sections. Cuts and joins are independently
// placed, so a heavy block of color need not imply a busy silhouette.
function planSurface(strip, config) {
  const { items, place, roles, links, motif, mirror } = strip;
  const { weight, fragments, connectivity, spread, density } = config;
  const n = items.length;
  const focus = roles.int(0, n - 1);
  const profile = motif.pick(['facet', 'round', 'comb', 'step', 'prism', 'flare', 'point', 'vanes', 'shelf']);
  const shared = fragments === 1 || roles.chance(0.3);
  const single = n > 1 && roles.chance(0.88 - weight * 0.65);
  const key = weight < 0.16 || roles.chance(0.57 - 0.36 * weight) ? 'tint' : roles.pick(['a', 'a', 'b', 'reverse']);
  const rest = key === 'tint' ? weight < 0.16 ? 'frost' : roles.pick(['reverse', 'b', 'a']) : roles.pick(['frost', 'tint']);
  for (const [i, item] of items.entries()) {
    if (!single || focus === i) item.ground = shared || i === focus ? key : rest;
  }
  const rims = [];
  const cut = (i, side, width) => ({ i, op: 'cut', profile, side, mirror, width });
  for (let i = 0; i <= n; i++) {
    const a = items[i - 1]?.ground, b = items[i]?.ground;
    if (a && b) {
      if (!links.chance(connectivity)) {
        // An isolated panel can carry an echo of the outer edge inside
        // the opening. Keep a full blank cell between opposing returns.
        if (fragments > 1 && weight > 0.36 && roles.chance(0.62)
          && place(cut(i, 'end', 1), { i, op: 'space' }, cut(i, 'start', 1))) continue;
        if (place({ i, op: 'space' })) continue;
      }
      if (a === b) separator(strip, i, true);
      else {
        const span = roles.int(1, Math.round(1 + 2 * density + spread));
        for (let w = span; w > 0; w--) if (place(cut(i, 'center', w))) break;
      }
    } else if (a || b) rims.push({ i, side: a ? 'end' : 'start' });
    else if (i && i < n) separator(strip, i, false);
  }
  const pair = mirror || roles.chance(0.46);
  const targets = pair ? rims : [roles.pick(rims)];
  // An unprinted field can carry a small registration mark of its own,
  // leaving the terminal visible through the gap between it and the plate.
  const bare = [0, n].filter((i) => !items[i === 0 ? 0 : n - 1].ground);
  if (!mirror && bare.length && fragments > 1 && weight > 0.24 && roles.chance(0.44)) {
    const i = roles.pick(bare);
    place({ i, op: 'stroke', side: i ? 'end' : 'start', width: roles.int(1, 3),
      profile: motif.pick(['ticks', 'rule', 'pulse']) });
  }
  const shorter = pair && !mirror && roles.chance(0.62) ? roles.pick(targets) : null;
  const extent = Math.round(1 + 1.8 * weight + spread * 1.6 + density);
  for (let w = extent; w > 0; w--) if (place(...targets.map((rim) => cut(rim.i, rim.side, rim === shorter ? 1 : w)))) break;
  return { profile, focus, shared, single };
}

function interval(block, before, after, paint) {
  const bg = paint[block.ground];
  switch (block.op) {
    case 'space': return [pad()];
    case 'open': return [mark(paint.fence[0], paint.b)];
    case 'close': return [mark(paint.fence[1], paint.b)];
    case 'word': return [{ text: 'in', ink: typeInk({ role: 'word', ground: block.ground }, paint) }];
    case 'dot':
    case 'line':
    case 'symbol': {
      const char = { dot: paint.dot, line: paint.strokes[5], symbol: paint.accent }[block.op];
      const fg = bg ? typeInk({ role: 'word', ground: block.ground }, paint).fg : paint.line;
      return [mark(char, fg, bg)];
    }
    case 'stroke': return flourish(block, paint);
    case 'cut': return contour(block, before, after, paint);
    default: return ticketMark(block, before, after, paint);
  }
}

function composeParts({ items, gaps }, paint, label) {
  const parts = [];
  for (const [i, gap] of gaps.entries()) {
    const before = paint[items[i - 1]?.ground], item = items[i], after = paint[item?.ground];
    const count = margins(items, i, gap.length);
    if (i && count) parts.push(pad(before));
    for (const block of gap) parts.push(...interval(block, before, after, paint));
    if (!item) break;
    if (count > Number(i > 0)) parts.push(pad(after));
    const ink = typeInk(item, paint);
    parts.push(item.role === 'label' ? { text: label, ink } : { role: item.role, width: item.width, ink });
  }
  return parts;
}

export function composeRelationsV11(config) {
  if (config.height > 1 && config.engine !== 'ticket') return composeRelationsV9(config);
  const plan = stripFor(config);
  const { items, gaps, width } = plan;
  const paint = stationery(config);
  const parts = composeParts(plan, paint, config.label);
  const scene = new Scene(config.weight ? config.height : Math.min(2, config.height), config.glyphs);
  if (config.info) scene.live(0, left(), width, parts, { flow: true });
  else {
    let x = 0;
    for (const part of parts) {
      scene.text(0, left(x), part.text, part.ink);
      x += part.text.length;
    }
  }
  if (scene.rows === 3) {
    const length = Math.min(width, 6 + Math.round(config.spread * 9));
    const inks = ramp([paint.b, paint.a, paint.shadow], length);
    inks.forEach((ink, i) => scene.text(1, left(i), i % 3 === 0 ? paint.dot : '┄', ink));
  }
  const marker = { row: scene.rows - 1, x: scene.rows === 1 ? width + 1 : 0 };
  scene.text(marker.row, left(marker.x), paint.marker, 4);
  scene.runs.at(-1).purpose = 'input';
  const roles = [{ id: 0, row: 0, x: 0, width, at: 0 }];
  return {
    scene, cursor: marker.x + 2, rightPrompt: '',
    program: {
      engine: config.engine === 'ticket' ? 'ticket/1' : 'role-relations/5',
      derivation: { ...plan, roles, marker },
      annotations: { marker: scene.runs.at(-1).text, symbol: paint.accent, fence: paint.fence },
      interactions: { mode: 'roles', ports: rolePorts(roles), masks: roleMasks(roles), attachments: [] },
      stats: { fields: items.length, panels: items.filter((item) => item.ground).length,
        accents: gaps.flat().filter((block) => block.op !== 'space').length, span: width },
    },
  };
}
