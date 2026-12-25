import { Scene, left } from '../scene.js';
import { random } from '../random.js';
import { materials } from '../ornaments.js';

// Live words alternate with any number of cuts from a drawing. Compute every
// truncation edge before painting. A pin on the layout can change the drawing,
// the alphabet or the type's emphasis without moving any of these cuts.
export function lettering(config) {
  const rng = random(config.roleSeed, 'structure:' + config.engine + ':words');
  const words = [];
  if (config.info) {
    if (config.user) words.push({ role: 'username', width: config.label.length > 12 ? 6 : 8 });
    words.push({ role: 'directory' });
    if (rng.chance(0.27)) words.reverse();
  }
  if (config.label) words.splice(rng.pick([0, 0, words.length]), 0, { role: 'label', width: config.label.length });
  return words;
}

// One flow operation even with several interleaved fragments. Keep layout
// coordinates at full capacity for inspect. zsh releases unused cells.
export function typeset(config, items, x = 0) {
  const scene = new Scene(config.height, config.glyphs);
  const roles = [], boxes = [], parts = [];
  const start = x;
  for (const item of items) {
    if (item.cells) {
      boxes.push({ x, y: 0, width: item.cells.length, rows: 1 });
      parts.push(...item.cells);
      x += item.cells.length;
    } else if (item.role) {
      roles.push({ role: item.role, x, row: 0, width: item.width });
      parts.push(item.role === 'label' ? { text: config.label, ink: item.ink } : item);
      x += item.width;
    } else {
      parts.push(item);
      x += item.text.length;
    }
  }
  if (config.info) scene.live(0, left(start), x - start, parts, { flow: true });
  else {
    let at = start;
    for (const part of parts) {
      scene.text(0, left(at), part.text, part.ink);
      at += part.text.length;
    }
  }
  return { scene, end: x, roles, boxes };
}

// Open a window at a word boundary. A second (or third) window can be any
// size down to a single cell. They expose successive parts of ONE image.
// A mirrored pair instead shows a complete miniature at either end.
export function plate(config, layout, ornament, artist) {
  const { engine, label, info, spread, fragments, weight, connectivity, symmetry } = config;
  const links = random(config.interactionSeed, 'structure:' + engine + ':backing');
  const cuts = random(config.motifSeed, 'structure:' + engine + ':cuts');
  const words = lettering(config);
  const n = words.length;
  const mirror = symmetry === 'mirror' && fragments >= 2 && label.length <= 12;
  const focus = mirror ? 0 : layout.int(0, n);
  const slots = [focus];
  const other = Array.from({ length: n + 1 }, (_, i) => i).filter((i) => i !== focus);
  if (mirror) slots.push(n);
  else if (fragments >= 2 && label.length <= 12 && layout.chance(0.61)) {
    slots.push(...other.splice(layout.int(0, other.length - 1), 1));
    if (other.length && fragments >= 3 && layout.chance(0.32)) slots.push(layout.pick(other));
  }

  // Paper can run under the entire image, stop at the edge of one word,
  // or appear only behind the illustration. Accent fills are kept local.
  const panel = weight > 0 && links.chance(connectivity);
  const badge = !panel && links.chance(weight * 0.85) ? links.pick(words).role : null;
  const mount = !badge && (panel || links.chance(weight * 0.38));
  const reverse = weight > 0.55 && links.chance(weight * 0.8);
  const items = [];
  const space = (bg) => items.push({ text: ' ', ink: bg ? { fg: bg, bg } : 0 });
  const marks = {
    geometric: ['·', '◇', '▸'], granular: ['·', materials[config.material][5], '·'],
    punctuation: [':', '/', '+'], runic: ['ᚠ', 'ᛉ', 'ᛟ'], technical: [':', '|', '/'],
  };
  const mark = ornament.pick(artist?.marks?.[config.alphabet] ?? marks[config.alphabet]);
  const line = panel ? { fg: 3, bg: 6 } : 1;
  const boxes = [];
  for (let i = 0; i <= n; i++) {
    if (slots.includes(i)) {
      const box = { slot: i };
      boxes.push(box);
      if (i && words[i - 1].role !== badge) space(panel && 6);
      items.push(box);
      if (i < n && words[i].role !== badge) space(panel && 6);
    } else if (i && i < n) {
      space(panel && 6);
      if (slots.length === 1 && !label && weight && !badge && cuts.chance(0.58)) {
        items.push({ text: mark, ink: line });
        space(panel && 6);
      }
    } else if (panel) space(6);
    if (i === n) continue;
    const word = words[i], filled = word.role === badge;
    const bg = filled && reverse ? (badge === 'username' ? 3 : 2) : filled || panel ? 6 : null;
    const fg = filled && reverse ? 6 : { username: 2, directory: 5, label: 4 }[word.role];
    word.ink = { fg, bg, bold: weight > 0.24 && word.role === 'directory' };
    if (filled) space(bg);
    items.push(word);
    if (filled) space(bg);
  }
  const limit = label && info ? 44 : 37;
  const room = limit - items.reduce((sum, item) => sum + (item.width ?? item.text?.length ?? 0), 0);
  const path = words.find((word) => word.role === 'directory');
  const reserve = !info ? 0 : !label ? 16 : Math.min(13, 30 - label.length);
  const preferred = Math.max(4, layout.int(3, 5) + Math.round(spread * (info && config.user ? 4 : 8)));
  let width = Math.min(preferred, room - reserve);
  if (mirror) width -= width % 2;
  if (path) path.width = Math.min(room - width, layout.int(19, 22));
  // Give each cut two cells where possible. Even on a very short strip the
  // focus still has enough room for a two-cell subject.
  const minimum = width >= boxes.length * 2 ? 2 : 1;
  for (const box of boxes) box.width = mirror ? width / 2 : minimum;
  if (!mirror) {
    const main = boxes.find((box) => box.slot === focus);
    for (let i = boxes.length * minimum; i < width; i++) {
      (main.width === minimum || cuts.chance(0.35) ? main : cuts.pick(boxes)).width++;
    }
  }
  const arrangement = mirror ? 'wings' : slots.length === 3 ? 'chain'
    : slots.length === 2 ? !slots.includes(0) ? 'wrap' : slots.includes(n) ? 'split' : 'echo'
      : focus === 0 ? 'lead' : focus === n ? 'trail' : 'between';
  return { items, boxes, width: mirror ? width / 2 : width, mirror, traits: { arrangement, panel, badge, mount } };
}
