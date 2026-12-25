import { createDesign, recipe } from './design.js';
import { flatten } from './flatten.js';

const WIDTH = 79;
const position = (a) => Math.trunc(a.at * (WIDTH - 1) / 1000) + a.offset;
const strokes = /[\u2500-\u257f]/;

// On one line the difference between two designs can be entirely within
// the cells. Reduce the miniatures to four quadrants per glyph, including
// the two dots in each quarter of a braille character.
const shapes = new Map();
for (const [i, ch] of [...' ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█'].entries()) {
  if (i) shapes.set(ch, [1, 2, 4, 8].map((bit) => Number(Boolean(i & bit))));
}
for (const [i, ch] of [...' ▁▂▃▄▅▆▇█'].entries()) if (i) {
  const top = Math.max(0, i / 4 - 1), bottom = Math.min(1, i / 4);
  shapes.set(ch, [top, top, bottom, bottom]);
}
for (let bits = 1; bits < 256; bits++) {
  shapes.set(String.fromCodePoint(0x2800 + bits), [3, 24, 68, 160].map((mask) =>
    (bits & mask).toString(2).replaceAll('0', '').length / 2));
}
shapes.set('◤', [1, 0.5, 0.5, 0]);
shapes.set('◥', [0.5, 1, 0, 0.5]);
shapes.set('◢', [0, 0.5, 0.5, 1]);
shapes.set('◣', [0.5, 0, 1, 0.5]);

// Approximate the area painted by each glyph. Even a full braille cell
// leaves half of its area between dots.
const fractions = new Map([[' ', 0], ['░', 0.25], ['▒', 0.5], ['▓', 0.75]]);
for (const [char, pixels] of shapes) {
  fractions.set(char, pixels.reduce((a, b) => a + b, 0) / (/[⠁-⣿]/.test(char) ? 8 : 4));
}
// A diagonal stroke has the direction of a checkerboard pair, but only
// paints a small fraction of each of its two quadrants.
shapes.set('╱', [0, 0.32, 0.32, 0]);
shapes.set('╲', [0.32, 0, 0, 0.32]);

export function quadrants(kind, char) {
  return shapes.get(char) ?? Array(4).fill(coverage(kind, char));
}

export function coverage(kind, char) {
  if (!kind) return 0;
  if (kind === 3) return 1;
  return fractions.get(char) ?? (kind === 2 ? 0.16 : 0.25);
}

// Widths in terminal cells, independent of whoever is running the generator.
// The long case deliberately exercises truncation of both live values.
const profiles = [
  { name: 'home', username: 4, directory: 1 },
  { name: 'project', username: 6, directory: 15 },
  { name: 'deep', username: 12, directory: 42 },
];

// Measure the visible cells in the final spans. Only lengths are needed here.
// The actual prompt and every preview still get their text from native zsh.
function raster(design, spans, profile) {
  const rows = spans.length;
  const matrix = (value) => Array.from({ length: rows }, () => Array(WIDTH).fill(value));
  const grid = matrix(0), roleGrid = matrix(false), glyphs = matrix(' '), inks = matrix(null);
  const fields = [], pads = [];
  function cell(y, x, char, ink, role = false) {
    const filled = ink?.bg != null;
    if (filled || role || char !== ' ') grid[y][x] = filled ? 3 : strokes.test(char) ? 2 : 1;
    roleGrid[y][x] = role;
    glyphs[y][x] = char;
    inks[y][x] = ink;
  }
  // A flowing run releases its unused reservation, including on the command
  // line. Move all following spans and the cursor by precisely that amount.
  const released = Array(rows).fill(0);
  for (const [y, line] of spans.entries()) for (const span of line) {
    const pos = (anchor) => position(anchor) - released[y];
    const start = Math.max(0, pos(span.from)), end = Math.min(WIDTH, pos(span.to));
    const origin = pos(span.origin);
    if (!span.role) {
      const chars = [...span.text];
      for (let x = start; x < end; x++) cell(y, x, chars[((x - origin) % chars.length + chars.length) % chars.length], span.ink);
      continue;
    }
    // Suffixes and following fields flow immediately after each actual value.
    // A legacy plain slot keeps its own ink over the remaining blank cells.
    let x = start;
    for (const part of span.parts ?? [{ role: span.role, width: end - start, ink: span.ink }]) {
      if (part.role) {
        const stop = Math.min(end, x + Math.min(profile[part.role], part.width));
        fields.push({ row: y, role: part.role, start: x, end: stop });
        while (x < stop) cell(y, x++, ' ', part.ink, true);
      } else {
        // A joining word is intentional typography, unlike a stray digit.
        const word = part.text.trim() === 'in';
        for (const char of part.text) if (x < end) cell(y, x++, char, part.ink, word && char !== ' ');
      }
    }
    if (span.flow) {
      released[y] += end - x;
      continue;
    }
    // A pad's phase is relative to the run's origin, including hidden cells.
    const pad = span.pad ?? { text: ' ', ink: span.ink }, pattern = [...pad.text];
    if (x < end) pads.push({ row: y, start: x, end });
    for (; x < end; x++) {
      const i = (x - origin) % pattern.length;
      cell(y, x, pattern[i], Array.isArray(pad.ink) ? pad.ink[i] : pad.ink);
    }
  }
  // Static inscriptions may be part of a compound run or ordinary text spans.
  if (design.label?.trim()) for (let y = 0; y < rows; y++) {
    const line = glyphs[y].join('');
    for (let x = line.indexOf(design.label); x >= 0; x = line.indexOf(design.label, x + 1)) {
      roleGrid[y].fill(true, x, x + design.label.length);
    }
  }
  const cursor = design.cursor - released.at(-1);
  return { design, profile, rows, width: WIDTH, cursor, grid, roleGrid, glyphs, inks, fields, pads };
}

// Normalize fallback glyphs and flatten just once for all three path lengths.
export function measure(input, cases = profiles) {
  const design = !input.glyphs || input.glyphs === 'unicode' ? input : createDesign({ ...recipe(input), glyphs: 'unicode' });
  const spans = flatten(design, WIDTH);
  return cases.map((profile) => raster(design, spans, profile));
}

export function occupancy(input, profile = profiles[1]) {
  return measure(input, [profile])[0];
}
