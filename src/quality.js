import { resolveFootprint } from './design.js';
import { coverage, measure } from './measure.js';
import { materials } from './ornaments.js';

const clamp = (x) => Math.max(0, Math.min(1, x));
const round = (x) => Number(x.toFixed(4));
const directions = new Map();
for (const table of Object.values(materials)) for (const [mask, char] of [...table].entries()) {
  directions.set(char, (directions.get(char) ?? 0) | mask);
}

// A break has two opposing open ends separated by a hole. An intentional
// endpoint, the natural end of a rule, and an isolated dash are all fine.
function breaks({ grid, glyphs, rows, width }) {
  const line = (x, y) => directions.get(glyphs[y]?.[x]) ?? 0;
  let n = 0;
  for (let y = 0; y < rows; y++) for (let x = 0; x < width; x++) if (!grid[y][x]) {
    if ((line(x - 1, y) & 2) && (line(x + 1, y) & 8) && ((line(x - 2, y) & 2) || (line(x + 2, y) & 8))) n++;
    if ((line(x, y - 1) & 4) && (line(x, y + 1) & 1)) n++;
  }
  return n;
}

// Repeated motifs have a place. Penalize only long, mechanical stretches
// exposed by short values, leaving gradually varying textures alone.
function repetition(chars) {
  let longest = 0;
  for (let period = 1; period <= 4; period++) {
    let run = period;
    for (let i = period; i < chars.length; i++) {
      run = chars[i] === chars[i - period] ? run + 1 : period;
      if (run >= 2 * period && run > longest && chars[i] !== ' ') longest = run;
    }
  }
  return longest;
}

function typography({ grid, glyphs, roleGrid, fields, pads, profile, rows, width, cursor }) {
  const last = rows - 1, commandCells = width - cursor;
  const indent = grid[last].findIndex(Boolean);
  let gapCells = 0, crowding = 0, truncation = 0;
  // On the command line any internal gap competes with typing space.
  let gap = 0;
  for (let x = indent; x < cursor; x++) {
    if (!grid[last][x]) { gap++; continue; }
    gapCells = Math.max(gapCells, gap);
    gap = 0;
  }
  const prefix = glyphs[last].slice(0, cursor - 2).map((ch, x) => roleGrid[last][x] ? ' ' : ch);
  let repeatedCells = repetition(prefix);
  for (const { row, start, end } of pads) {
    if (row === last) continue;
    // Only slack before a neighbor is costly. Blank space at the end of a
    // line and the gutter before a distant, aligned column are intentional.
    let gap = 0;
    for (let x = start; x < Math.min(width, end + 4); x++) {
      if (!grid[row][x]) { gap++; continue; }
      gapCells = Math.max(gapCells, gap);
      gap = 0;
      if (x >= end) break;
    }
    repeatedCells = Math.max(repeatedCells, repetition(glyphs[row].slice(start, end)));
  }
  const visible = {};
  for (const { row, role, start, end } of fields) {
    visible[role] = end - start;
    // Enough for a meaningful path tail. Don't reward ever-wider reservations.
    const target = Math.min(profile[role], role === 'directory' ? 20 : 8);
    truncation = Math.max(truncation, 1 - (end - start) / target);
    if (fields.some((f) => f.row === row && f.start === end)) crowding = 1;
    // Brackets and caps may hug text. A texture pressed directly into a
    // word or path loses the boundary between the two.
    for (const x of [start - 1, end]) {
      if (/[⠁-⣿▁-█░▒▓─━═╌┄╱╲]/.test(glyphs[row][x])) crowding = Math.max(crowding, 0.5);
    }
  }
  return {
    sample: { profile: profile.name, username: profile.username, directory: profile.directory, visible, commandCells, gapCells, repeatedCells },
    metrics: {
      input: clamp(Math.max((40 - commandCells) / 24, (indent - 4) / 24)),
      blocked: Number(Boolean(grid[last][cursor - 1])),
      spacing: clamp((gapCells - 3) / 12),
      filler: clamp((repeatedCells - 12) / 14),
      crowding, truncation,
    },
  };
}

function artwork(view) {
  const { design, rows, width, cursor, grid, roleGrid, glyphs } = view;
  const marker = (x, y) => y === rows - 1 && x === cursor - 2;
  const art = (x, y) => grid[y][x] && !marker(x, y) && (!roleGrid[y][x] || grid[y][x] === 3);
  const seen = new Uint8Array(width * rows);
  const rowArt = Array(rows).fill(0), substantial = new Set();
  let total = 0, textlike = 0, stray = 0, attached = false, ink = 0, marks = 0;
  const counts = new Map();
  // Eight-connected components. A pair of caps can be two singletons, but
  // neither is confetti if it frames live text or belongs to a rhythm.
  for (let y = 0; y < rows; y++) for (let x = 0; x < width; x++) {
    const id = y * width + x;
    if (seen[id] || !art(x, y)) continue;
    const queue = [id];
    seen[id] = 1;
    let near = false;
    for (let i = 0; i < queue.length; i++) {
      const cx = queue[i] % width, cy = Math.floor(queue[i] / width);
      total++; rowArt[cy]++;
      const ch = glyphs[cy][cx];
      // A background behind a word or a pixel supports its foreground.
      // Count it once, more quietly than a solid foreground block.
      if (roleGrid[cy][cx]) ink += 0.1;
      else {
        ink += grid[cy][cx] === 3 ? 0.2 + 0.8 * coverage(1, ch) : coverage(grid[cy][cx], ch);
        if (/[A-Za-z0-9?!=+*~]/.test(ch)) textlike++;
        if (ch !== ' ') {
          counts.set(ch, (counts.get(ch) ?? 0) + 1);
          marks++;
        }
      }
      for (let ny = Math.max(0, cy - 1); ny <= Math.min(rows - 1, cy + 1); ny++) {
        for (let nx = Math.max(0, cx - 2); nx <= Math.min(width - 1, cx + 2); nx++) {
          if (roleGrid[ny][nx] || marker(nx, ny)) near = true;
          const next = ny * width + nx;
          if (Math.abs(nx - cx) > 1 || seen[next] || !art(nx, ny)) continue;
          seen[next] = 1;
          queue.push(next);
        }
      }
    }
    attached ||= near;
    if (queue.length >= 6) for (const cell of queue) substantial.add(Math.floor(cell / width));
    if (queue.length <= 2 && !near) {
      const rhythm = [2, 3, 4].some((step) => [-2, -1, 0].some((k) =>
        [k, k + 1, k + 2].every((j) => glyphs[y][x + j * step] === glyphs[y][x])));
      if (!rhythm) stray += queue.length;
    }
  }
  let thin = 0;
  for (let y = 0; y < rows - 1; y++) {
    if (!roleGrid[y].some(Boolean) && rowArt[y] < 3 && !substantial.has(y)) thin++;
  }
  const broken = breaks(view);
  // Gentle tie breakers for otherwise sound compositions. Balance artwork
  // against the visible words, with extra room for each additional row.
  // Discount pairs so matching bookends and short framing strokes do not
  // read as mechanical repetition.
  const letters = roleGrid.reduce((n, line) => n + line.filter(Boolean).length, 0);
  // A delicate accent can be the right amount of detail on a light roll.
  // Respect its intended weight while retaining a floor for legibility.
  const weight = (design.engine === 'prompt' ? 0.06 : 0.16) * (0.6 + 0.8 * (design.weight ?? 0.5));
  const target = Math.max(10, letters) * (weight + 0.075 * (rows - 1));
  const repeats = [...counts.values()].reduce((sum, n) => sum + n * Math.max(0, n - 2), 0);
  return {
    sample: { artCells: total, ink: round(ink), strayCells: stray, breaks: broken },
    metrics: {
      balance: letters && (ink || design.weight) ? Math.abs(ink - target) / (ink + target) : 0,
      repetition: marks > 4 ? repeats / (marks * (marks - 2)) * (1 - 4 / marks) : 0,
      textlike: textlike / Math.max(1, total),
      scatter: stray / Math.max(1, total),
      thinRows: thin / Math.max(1, rows - 1),
      tallSparse: rows > 3 ? clamp(1 - total / ((rows - 1) * 8)) : 0,
      broken: clamp(broken / 2),
      // Freeform assemblies and independent networks are allowed to float.
      detached: total && !attached && view.fields.length && !['assembly', 'network'].includes(design.engine) ? 1 : 0,
    },
  };
}

// Compare like with like. Scores are a guide for selection within one family,
// not a rating of an engine. Keep the raw cell counts for inspect --program.
const costs = {
  input: 0.2, blocked: 0.3, spacing: 0.24, filler: 0.16, crowding: 0.18, truncation: 0.14,
  balance: 0.06, repetition: 0.04,
  textlike: 0.3, scatter: 0.2, thinRows: 0.25, tallSparse: 0.15, broken: 0.18, detached: 0.1,
};

export function scoreViews(views) {
  const metrics = {}, samples = [];
  for (const view of views) {
    const type = typography(view), art = artwork(view);
    samples.push({ ...type.sample, ...art.sample });
    for (const [key, value] of Object.entries({ ...type.metrics, ...art.metrics })) {
      metrics[key] = (metrics[key] ?? 0) + value / views.length;
    }
  }
  let penalty = 0;
  for (const key of Object.keys(metrics)) {
    metrics[key] = round(metrics[key]);
    penalty += costs[key] * metrics[key];
  }
  return { score: round(clamp(1 - penalty)), metrics, samples };
}

export const quality = (design) => scoreViews(measure(design));

// A fractional difference in estimated ink should not systematically
// displace quieter compositions from fresh rolls or gallery shortlists.
export const scoreTolerance = 0.008;

// Filter by the first roll's footprint before doing any drawing. Search for
// naturally matching seeds so replaying one never needs a hidden override.
function matchingSeeds(first, seeds, options) {
  const result = new Set([first.seed]);
  for (let i = 1; result.size < seeds.length && i <= 4096; i++) {
    const suffix = '/' + i;
    const seed = seeds[i] ?? first.seed.slice(0, 256 - suffix.length) + suffix;
    const { engine, height } = resolveFootprint(options, seed);
    if (engine === first.engine && height === first.height) result.add(seed);
  }
  return [...result];
}

export function curate(make, seeds, options) {
  const first = make(seeds[0]);
  // Explicit pools (including local pins) already define their candidate set.
  const pool = options ? matchingSeeds(first, seeds, options) : seeds;
  const ranked = [{ design: first, score: quality(first).score }];
  for (const seed of pool.slice(1)) {
    const design = make(seed);
    if (design.engine !== first.engine) continue;
    ranked.push({ design, score: quality(design).score });
  }
  const best = Math.max(...ranked.map((item) => item.score));
  const margin = options ? scoreTolerance : 0;
  return ranked.find((item) => item.score >= best - margin).design;
}
