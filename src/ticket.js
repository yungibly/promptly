import { mix, ramp } from './systems/raster.js';
import { curves, mark, pad } from './lettering.js';

// A ticket is printed on one stock. The tear-off portion can contain a
// field, a code, or both. A break in the perforation exposes the terminal.
export function planTicket(strip, config) {
  const { items, place, roles, links, motif, mirror } = strip;
  const { weight, fragments, connectivity, spread, density } = config;
  const n = items.length;
  const stock = weight < 0.28 ? 'frost' : roles.pick(['tint', 'tint', 'reverse', 'a']);
  const stub = weight < 0.18 || stock === 'a' || stock === 'reverse' ? 'tint' : roles.pick(['reverse', 'a', 'b']);
  const tear = roles.pick([0, n - 1]);
  const separate = n > 1 && fragments > 1 && roles.chance(0.66);
  for (const [i, item] of items.entries()) {
    item.ground = separate && tear === i ? stub : stock;
    if (!mirror && separate && tear === i && roles.chance(0.38)) item.ground = null;
  }

  const profile = motif.pick(['bars', 'bars', 'rosette', 'seal', 'lace', 'punch']);
  const teeth = motif.pick(['notch', 'bevel', 'deckle', 'fine']);
  const edges = [0, n].filter((i) => items[i ? n - 1 : 0].ground);
  const inner = items.slice(1).map((_, i) => i + 1);
  const center = inner.filter((i) => items[i - 1].ground && items[i].ground);
  const locations = mirror ? edges : [roles.pick([...edges, ...center])];
  const count = Math.round(1 + 1.8 * weight + spread * 1.7 + density);
  const punched = edges.includes(locations[0]) && roles.chance(0.74);
  const gap = !links.chance(connectivity);
  const bare = roles.chance(0.3) && (gap || separate);
  const code = (i, width) => {
    const paper = items[i - 1]?.ground ?? items[i]?.ground;
    const ground = bare ? null : !separate && weight >= 0.3 ? stub : paper;
    const block = { i, op: 'code', width, profile, ground, reverse: mirror && i === n };
    if (!punched || width === 1) return [block];
    const seam = gap ? { i, op: 'space' } : { i, op: 'tear', ground: paper };
    return i ? [seam, block] : [block, seam];
  };

  // A stamp has priority over trim. Condense a wide code before giving
  // up a field. The two mirrored copies always shrink together.
  for (let w = count; w > 0; w--) {
    if ((profile === 'seal' || profile === 'rosette') && w % 2 === 0) continue;
    if (place(...locations.flatMap((i) => code(i, w)))) break;
  }
  for (const i of inner) {
    if (locations.includes(i)) continue;
    if (!links.chance(connectivity) && place({ i, op: 'space' })) continue;
    const ground = items[i - 1].ground === stock ? stock : items[i].ground;
    place({ i, op: 'tear', ground });
  }
  const trim = edges.filter((i) => !locations.includes(i));
  if (weight > 0.16 && trim.length) place(...trim.map((i) => ({ i, op: 'trim', profile: teeth })));
  return { stock, stub, profile, teeth, separate };
}

// Color bars encode a repeatable run-length pattern. More elaborate
// documents gain register dots, printed seals, or woven curves.
function printCode({ width, profile, ground, reverse }, paint) {
  const { ascii, accent, spark, dot, phase, detail, a, b, paper, text } = paint;
  const bg = paint[ground];
  const inverted = ground === 'reverse' || ground === 'a' || ground === 'b';
  const primary = inverted ? paper : a, secondary = inverted ? mix(paper, bg, 0.25) : b;
  const colors = ramp([primary, secondary, inverted ? paper : text], width);
  const line = profile === 'lace' && !ascii ? curves(width, Math.max(1, Math.round(width / 2)), phase, true, reverse) : null;
  const bars = detail >= 5 ? ['╏▏│▍┃▐│┆', '╏▕│▐┃▌│┆'] : ['┃│┃│▌║│┃', '┃│┃│▐║│┃'];
  const center = Math.floor(width / 2);
  return Array.from({ length: width }, (_, i) => {
    const x = reverse ? width - i - 1 : i;
    const k = (phase + x * 5 + Math.floor(x / 2)) % 8;
    const ink = detail >= 5 ? colors[x] : primary;
    const draw = (glyph) => mark(glyph, ink, bg);
    if (width === 1 && profile !== 'bars') return draw(profile === 'rosette' ? spark : accent);
    switch (profile) {
      case 'bars': return draw((ascii ? '||:|||.|' : bars[Number(reverse)])[k]);
      case 'punch': return draw((ascii ? '::*.::..' : reverse ? '⠿⣶⠑⠶⢸⣿⠛⠒' : '⠿⣶⠊⠶⡇⣿⠛⠒')[k]);
      case 'lace': return draw(ascii ? '/\\'[(x + Number(reverse)) % 2] : line[i]);
      case 'rosette': return draw(i === center ? spark : (i - center) % 2 ? '·' : '✧');
      case 'seal': {
        if (i === center) return draw(accent);
        if (i === 0 || i === width - 1) return pad(bg);
        return draw(detail >= 5 ? reverse ? '╲' : '╱' : dot);
      }
    }
  });
}

export function ticketMark(block, left, right, paint) {
  const { ascii, perforation, line, paper } = paint;
  if (block.op === 'code') return printCode(block, paint);
  if (block.op === 'tear') {
    const bg = paint[block.ground];
    const ink = block.ground === 'a' || block.ground === 'reverse' ? paper : line;
    return [mark(perforation, ink, bg)];
  }
  const end = Boolean(left);
  const pair = { notch: '▟▙', bevel: '◢◤', deckle: '▚▞', fine: '▕▏' }[block.profile];
  return [mark(ascii ? '|' : pair[Number(end)], left ?? right)];
}
