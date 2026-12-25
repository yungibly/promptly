import { contrastRatio, DARK_REFERENCE, LIGHT_REFERENCE } from './chromatic.js';
import { contrastInk } from './palettes.js';
import { alphabets, materials } from './ornaments.js';
import { random } from './random.js';
import { mix, ramp, braille, grid } from './systems/raster.js';

// Live text and short marks share an ink set. The unpainted terminal is
// transparent all the way to the rim of a panel, even on a custom theme.
export function stationery(config) {
  const { colors, weight, complexity, alphabet, material, glyphs } = config;
  const ink = random(config.artSeed, 'material:lettering');
  const detail = random(config.ornamentSeed, 'ornament:lettering');
  const [quiet, line, , , cue, text, paper] = colors;
  const [a, b] = ink.chance(0.6) ? [colors[2], colors[3]] : [colors[3], colors[2]];
  const symbols = {
    geometric: ['◆', '◇', '◈', '◉', '✦', '✧'], granular: ['▪', '•', '◦', '◆'],
    technical: ['⊕', '⊙', '◫'], punctuation: ['*', '+', ':'], runic: alphabets.runic.atoms,
  };
  const accent = detail.pick(symbols[alphabet]);
  const spark = detail.pick(['✦', '✧', '✣', '✳', '❖']);
  const fence = detail.pick([...alphabets[alphabet].pairs, ['⌊', '⌋'], ['⌈', '⌉'], ['⟦', '⟧']]);
  return {
    a, b, cue, text, paper, line,
    type: { username: mix(line, text, 0.42), directory: mix(a, text, 0.76), label: b, word: line },
    tint: mix(paper, a, 0.06 + 0.12 * weight),
    frost: mix(paper, b, 0.04 + 0.07 * weight),
    reverse: mix(a, text, 0.58), shadow: mix(quiet, paper, 0.5),
    reference: config.background === 'light' ? LIGHT_REFERENCE : DARK_REFERENCE,
    strokes: materials[material], detail: complexity, accent, fence, spark,
    phase: detail.int(0, 7), dot: detail.pick(['·', '·', '•', '∙', '▪', '◇']),
    marker: detail.pick(['❯', '❯', '›', '›', '▸', '»']),
    perforation: detail.pick(['┊', '┆', '┇', '╎']),
    ascii: glyphs === 'ascii', powerline: glyphs === 'powerline',
  };
}

// Move colored type toward the stronger ink only as far as necessary. Keep
// each printed foreground readable on the quantized, actual background.
function readable(preferred, strong, bg) {
  if (contrastRatio(preferred, bg) >= 4.5) return preferred;
  const mid = mix(preferred, strong, 0.55);
  return contrastRatio(mid, bg) >= 4.5 ? mid : contrastInk(bg, strong);
}

export function typeInk({ role, ground, bold, tone }, paint) {
  const { paper, text, reference } = paint;
  const reverse = ['a', 'b', 'reverse'].includes(ground);
  const bg = paint[ground];
  const strong = reverse ? paper : text;
  const preference = reverse ? mix(paper, bg, bold ? 0 : 0.16) : paint[tone] ?? paint.type[role];
  const fg = readable(preference, strong, bg ?? reference);
  return { fg, ...(bg ? { bg } : {}), ...(bold ? { bold } : {}) };
}

export const mark = (text, fg, bg) => ({ text, ink: bg ? { fg, bg, exact: true } : fg });
export const pad = (bg) => mark(' ', bg ?? 0, bg);

// Two related threads share a small braille grid. The phase difference
// produces a guilloché for printing, or a single stroke in running text.
export function curves(width, waves, phase, twin = false, reverse = false) {
  const pixels = grid(width * 2, 4);
  for (let x = 0; x < width * 2; x++) {
    const t = x / (2 * width - 1);
    const angle = Math.PI * (waves * (reverse ? 1 - t : t) + phase / 4);
    const y = Math.round(1.5 + 1.45 * Math.sin(angle));
    pixels[y][x] = true;
    if (twin) pixels[3 - y][x] = true;
  }
  return braille(pixels)[0].map((cell) => cell.ch);
}

// A flourish occupies one previously reserved interval. A reflected
// interval reverses both the outline and its ink gradient.
export function flourish({ width, profile, side }, paint) {
  const { a, b, cue, line, strokes, detail, dot, accent, spark, ascii, phase } = paint;
  const middle = side === 'center', end = side === 'end';
  const center = (width - 1) / 2;
  const stops = detail >= 5 ? [line, b, cue] : [line, a];
  const shades = ramp(stops, width);
  const wave = profile === 'wave' && width > 1 ? curves(width, detail >= 7 && width >= 5 ? 2 : 1, phase, false, end) : null;
  return Array.from({ length: width }, (_, i) => {
    const x = end ? width - 1 - i : i;
    const t = middle ? 1 - Math.abs(i - center) / Math.max(center, 1) : x / (width - 1 || 1);
    const tint = shades[Math.round(t * (width - 1))];
    const jewel = middle ? i === Math.floor(center) : x === width - 1;
    const reverse = middle ? i > center : end;
    if (width === 1) return mark(profile === 'star' ? spark : accent, a);
    switch (profile) {
      case 'wave': return mark(ascii ? '~' : wave[i], tint);
      case 'star': return mark(jewel ? spark : detail >= 7 && t > 0.4 ? '✧' : '·', jewel ? cue : tint);
      case 'ticks': {
        const bars = ascii ? '.:|#' : reverse ? '▏│┃▌' : '▕│┃▐';
        return mark(bars[Math.round(3 * t)], tint);
      }
      case 'slash': return mark(jewel && detail >= 8 && middle ? '╳' : reverse ? '╲' : '╱', tint);
      case 'beads': return mark(jewel ? accent : detail >= 6 && x % 2 ? dot : strokes[10], tint);
      case 'rule': {
        if (detail >= 7 && jewel) return mark(accent, cue);
        const cap = reverse ? strokes[8] : strokes[2];
        return mark(t < 0.01 ? cap : t > 0.75 && detail >= 4 ? '━' : strokes[10], tint);
      }
      case 'pulse': return mark((ascii ? '.:-=+' : reverse ? '⠒⠶⠿⣾⣿' : '⠒⠶⠿⣷⣿')[Math.round(4 * t)], tint);
    }
  });
}

// Neighboring panels meet at a single cut or across a run of nested
// cuts. Outside, each successive contour can expose the real terminal.
// A margin protects the word even where the shoulder is completely open.
export function contour({ width, profile, side, mirror }, from, to, paint) {
  const { ascii, powerline, a, b, cue, shadow, detail, phase } = paint;
  const bridge = side === 'center';
  const end = side === 'end';
  const tipped = end && !mirror;
  const inner = end ? from : to;
  const accent = inner === a ? b : a;
  const stops = bridge ? [from, detail >= 7 ? cue : accent, to]
    : [shadow, detail >= 5 ? cue : accent, accent, inner];
  const colors = ramp(stops, width + 1);
  return Array.from({ length: width }, (_, i) => {
    const x = end ? width - 1 - i : i;
    const t = (x + 1) / width;
    const flip = side === 'center' ? Boolean(phase & 1) : end;
    const cut = (pair) => pair[Number(flip)];
    const fg = colors[x + 1];
    const bg = !x && !bridge ? null : colors[x];
    const slash = (phase % 2 === 0) !== tipped;
    switch (profile) {
      case 'facet': {
        const glyph = ascii ? slash ? '/' : '\\' : cut(slash ? '◢◣' : '◥◤');
        return mark(glyph, fg, bg);
      }
      case 'step': {
        const levels = ascii ? '.-+##' : '▂▃▄▆▇';
        return mark(levels[Math.floor(t * 4)], inner, x && detail > 4 ? colors[x] : bridge ? from : null);
      }
      case 'shelf': {
        // One pigment recedes under a second, staggered half-height band.
        const deep = mix(inner, accent, (1 - t) * 0.8);
        const front = x === 0 && !bridge ? null : mix(deep, shadow, 0.32);
        return mark(ascii ? '=' : phase % 2 ? '▀' : '▄', fg, front);
      }
      case 'prism': {
        const up = (x + phase) % 2 === 0;
        return mark(ascii ? up ? '/' : '\\' : cut(up ? '◢◣' : '◥◤'), fg, bg);
      }
      case 'flare': return mark((ascii ? '.:#' : '░▒▓')[Math.floor(2 * t)], fg, bg);
      case 'vanes': {
        const split = x % 2 && width > 2;
        const tip = slash ? '◢◣' : '◥◤';
        return mark(ascii ? split ? ':' : '/' : cut(split ? '▐▌' : tip), fg,
          !bridge && split ? null : bg);
      }
      case 'comb': {
        const bars = ascii ? '|:|' : cut('▐▌') + '│' + cut('▐▌');
        return mark(bars[detail >= 5 ? x % 3 : 0], fg, x % 2 || bridge ? bg : null);
      }
      case 'round':
      case 'point': {
        const pair = profile === 'round' ? '◖◗' : '◀▶';
        if (powerline) return mark(cut(pair), fg, bg);
        const face = profile === 'round' ? '▐▌' : '▟▙';
        return mark(ascii ? '|' : cut(face), fg, bg);
      }
    }
  });
}
