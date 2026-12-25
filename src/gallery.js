import { createDesign, resolveFootprint, LATEST } from './design.js';
import { engines } from './engines.js';
import { coverage, quadrants, measure } from './measure.js';
import { scoreTolerance, scoreViews } from './quality.js';

// Compare art before, between and after the words in separate strips. A
// leading crest, a divider and a trailing crest are different compositions.
function inlineShape({ rows, fields, roleGrid, cursor, grid, glyphs }) {
  const result = Array(3 * 17).fill(0);
  if (rows !== 1) return [...result, 0, 0, 0];
  const start = fields[0]?.start ?? roleGrid[0].findIndex(Boolean);
  const end = fields.at(-1)?.end ?? roleGrid[0].findLastIndex(Boolean) + 1;
  const strips = [[], [], []];
  for (let x = 0; x < cursor - 2; x++) {
    const kind = grid[0][x], char = glyphs[0][x];
    if (!kind || roleGrid[0][x]) continue;
    const strip = strips[x < start ? 0 : x >= end ? 2 : 1];
    strip.push(quadrants(kind, char));
  }
  // Each strip contributes a length and four bins of four quadrants.
  for (const [i, strip] of strips.entries()) {
    const index = i * 17;
    result[index] = Math.min(1, strip.length / 10);
    for (const [x, pixels] of strip.entries()) {
      const bin = Math.floor(x * 4 / strip.length);
      for (const [j, value] of pixels.entries()) result[index + 1 + bin * 4 + j] += value * 0.25 / Math.ceil(strip.length / 4);
    }
  }
  const surface = (role) => fields.some((f) => f.role === role && grid[0][f.start] === 3) ? 0.5 : 0;
  return [...result, fields[0]?.role === 'directory' ? 0.55 : 0, surface('username'), surface('directory')];
}

// Compare silhouettes, live text positions and the medium around the words.
// Two equally sized boxes can hold a trace, a solid bed, or a staircase.
function geometry([home, project, deep]) {
  const { cursor, rows, width: WIDTH, grid, roleGrid, glyphs, fields } = project;
  const total = grid.flat().filter(Boolean).length;
  const count = (predicate) => grid.reduce((n, row, y) => n + row.filter((cell, x) => predicate(cell, x, y)).length, 0);
  const rowMass = grid.map((row) => row.filter(Boolean).length / WIDTH);
  const columnMass = Array.from({ length: WIDTH }, (_, x) => grid.filter((row) => row[x]).length / rows);
  let minX = WIDTH, maxX = 0, sumX = 0, sumY = 0, transitions = 0, gaps = 0, maxGap = 0;
  for (let y = 0; y < rows; y++) {
    let gap = 0, started = false;
    for (let x = 0; x < WIDTH; x++) {
      if (grid[y][x]) {
        minX = Math.min(minX, x); maxX = Math.max(maxX, x); sumX += x; sumY += y;
        if (started && gap) { gaps++; maxGap = Math.max(maxGap, gap); }
        gap = 0; started = true;
      } else if (started) gap++;
      if (x && !!grid[y][x] !== !!grid[y][x - 1]) transitions++;
    }
  }
  const seen = new Set(), components = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < WIDTH; x++) {
    if (!grid[y][x] || seen.has(y * WIDTH + x)) continue;
    let size = 0; const queue = [[x, y]];
    seen.add(y * WIDTH + x);
    for (let i = 0; i < queue.length; i++) {
      const [cx, cy] = queue[i]; size++;
      for (const [nx, ny] of [[cx - 1, cy], [cx + 1, cy], [cx, cy - 1], [cx, cy + 1]]) {
        if (nx < 0 || nx >= WIDTH || ny < 0 || ny >= rows || !grid[ny][nx] || seen.has(ny * WIDTH + nx)) continue;
        seen.add(ny * WIDTH + nx); queue.push([nx, ny]);
      }
    }
    components.push(size);
  }
  const bins = (nx, ny) => {
    const result = Array(nx * ny).fill(0);
    for (let y = 0; y < rows; y++) for (let x = 0; x < WIDTH; x++) if (grid[y][x]) result[Math.min(ny - 1, Math.floor(y * ny / rows)) * nx + Math.floor(x * nx / WIDTH)]++;
    return result.map((n) => n / Math.ceil(WIDTH / nx) / Math.ceil(rows / ny) * 0.45);
  };
  const text = ['username', 'directory'].flatMap((role) => {
    const field = fields.find((f) => f.role === role);
    return field ? [field.start / WIDTH, (field.row + 0.5) / rows] : [0, 0];
  });
  const art = Math.max(1, count((cell, x, y) => cell && !roleGrid[y][x]));
  // Give dots, rules and brackets the same opportunity to stand out as
  // diagonals. A single broad "line art" category hides their differences.
  const medium = [/[⠁-⣿]/, /[▀-▟]/, /[╱╲╳]/, /[╭╮╯╰┌-╋]/,
    /[─╴╶]/, /[═━╺╸]/, /[┄┅┈┉]/, /[│┃║┆]/, /[()\[\]⟨⟩]/, /[·•▪]/, /[◇◆○◈]/].map((pattern) =>
    count((cell, x, y) => cell && cell !== 3 && !roleGrid[y][x] && pattern.test(glyphs[y][x])) / art * 0.65);
  const relief = Array(20).fill(0);
  for (let y = 0; y < rows; y++) for (let x = 0; x < WIDTH; x++) {
    if (!roleGrid[y][x]) relief[Math.floor(x / 4)] += coverage(grid[y][x], glyphs[y][x]) / (4 * rows);
  }
  // Measure how much art recedes when the path grows. A blank reservation
  // and a trail that extends all the way to the input behave differently.
  const exposed = (view) => view.pads.reduce((sum, pad) =>
    sum + view.grid[pad.row].slice(pad.start, pad.end).filter(Boolean).length, 0);
  // Keep vertical scale visible beside the many spatial bins: a tall sparse
  // specimen should not disappear from exploration behind medium-height detail.
  return [rows / 6, (maxX - minX + 1) / WIDTH, total / (rows * WIDTH),
    sumX / Math.max(1, total) / WIDTH, sumY / Math.max(1, total) / rows,
    count((c) => c === 2) / Math.max(1, total), count((c) => c === 3) / Math.max(1, total),
    count((c, x, y) => c && roleGrid[y][x]) / Math.max(1, total),
    Math.min(1, components.length / 24), Math.max(0, ...components) / Math.max(1, total),
    transitions / (rows * WIDTH), Math.min(1, gaps / 20), maxGap / WIDTH,
    ...text, ...medium, ...relief, ...inlineShape(project), exposed(home) / 40, exposed(deep) / 40,
    home.cursor / WIDTH, cursor / WIDTH, deep.cursor / WIDTH,
    ...Array.from({ length: 12 }, (_, i) => (rowMass[i] ?? 0) * 0.6),
    ...Array.from({ length: 16 }, (_, i) => columnMass.slice(i * 5, i * 5 + 5).reduce((a, b) => a + b, 0) / 5 * 0.4),
    ...bins(4, 3), ...bins(16, 6)];
}

export const signature = (input) => geometry(measure(input));

const retention = 0.6;
const sampleWindow = 256;
const quota = (count, families) => Math.max(3, Math.ceil(count * 8 / families));

// The table tells us when to stop looking. Every candidate still has to
// draw its own family from the normal sampler so its seed works on its own.
function eligibleFamilies(config) {
  const version = config.version ?? LATEST;
  if (version >= 9 && (config.engine ?? 'auto') !== 'auto') return [config.engine];
  if (version < 11) return []; // Preserve the original 256 draws and tall quota.
  const height = Number(config.height ?? 1);
  const spatial = ['spread', 'fragments', 'connectivity'].some((key) => config[key] !== undefined);
  return Object.keys(engines).filter((name) => {
    const { since, controls, weight, rows: [min, max] } = engines[name];
    return since <= version && weight > 0 && height >= min && height <= max && (!spatial || controls);
  });
}

function sample(config, count) {
  const names = eligibleFamilies(config);
  const buckets = new Map(), pending = new Set(names);
  const families = names.length;
  const target = families ? quota(count, families) : Infinity;
  // Retaining ceil(n * retention) designs must leave at least one per
  // complete round. An isolated late arrival gets a small quality pool.
  const rounds = families ? Math.max(1, Math.floor(count / families)) : 1;
  const minimum = Math.floor((rounds - 1) / retention) + 1;
  const base = String(config.seed ?? 'gallery');
  const single = families === 1 ? { engine: names[0], height: Number(config.height ?? 1) } : null;
  let tall = 0, draws = 0, full = 0;
  // Keep the original first 256 candidates. Stop sooner when all buckets
  // are full, and only extend the search for genuinely missing families.
  while (draws < 4096 && (draws < sampleWindow || pending.size)) {
    const suffix = '/' + ++draws;
    const seed = base.slice(0, 256 - suffix.length) + suffix;
    const { engine, height } = single ?? resolveFootprint(config, seed);
    if (height > 3) tall++;
    if (draws > sampleWindow && !pending.has(engine)) continue;
    if (!buckets.has(engine)) buckets.set(engine, []);
    const seeds = buckets.get(engine);
    if (seeds.length >= target) continue;
    seeds.push(seed);
    if (seeds.length >= (draws <= sampleWindow ? minimum : Math.max(minimum, 3))) pending.delete(engine);
    if (seeds.length === target) full++;
    if (families && full === families) break;
  }
  return { buckets, tallQuota: Math.round(count * tall / draws) };
}

function candidates(options, count) {
  // A saved recipe carries pinned component seeds. As with --from + --seed,
  // a new master seed asks for new geometry without changing other controls.
  const config = { ...options };
  if (config.version >= 7) {
    for (const key of ['artSeed', 'layoutSeed', 'roleSeed', 'motifSeed', 'interactionSeed', 'fragmentSeeds', 'ornamentSeed']) delete config[key];
  }
  // Sample cheap footprints first. Give infrequent engines enough attempts
  // to compete on quality, keeping drawing work near eight designs per slot.
  const { buckets, tallQuota } = sample(config, count);
  const perEngine = quota(count, buckets.size);
  const pool = [];
  for (const seeds of buckets.values()) {
    const group = seeds.slice(0, perEngine).map((seed) => {
      const design = createDesign({ ...config, seed });
      const views = measure(design);
      return { design, vector: geometry(views), score: scoreViews(views).score, distance: Infinity };
    });
    // Protect compact choices even in a pool where large art scores better.
    for (const tall of [false, true]) {
      const peers = group.filter(({ design }) => (design.height > 3) === tall);
      if (!peers.length) continue;
      peers.sort((a, b) => b.score - a.score);
      const cutoff = peers[Math.ceil(peers.length * retention) - 1].score - scoreTolerance;
      pool.push(...peers.filter((item) => item.score >= cutoff));
    }
  }
  return { pool, tallQuota };
}

const distance = (a, b) => Math.sqrt(a.reduce((sum, n, i) => sum + (n - b[i]) ** 2, 0));

export function gallery(options, count) {
  const { pool, tallQuota } = candidates(options, count);
  const counts = new Map(pool.map(({ design }) => [design.engine, 0]));
  const onlyTall = [...counts.keys()].filter((engine) => !pool.some(({ design }) => design.engine === engine && design.height <= 3));
  const rounds = Math.floor(count / counts.size);
  const center = pool[0].vector.map((_, i) => pool.reduce((sum, c) => sum + c.vector[i], 0) / pool.length);
  let remainingTall = Math.max(onlyTall.length * rounds, tallQuota);
  const chosen = [];
  while (chosen.length < count && pool.length) {
    const least = Math.min(...pool.map(({ design }) => counts.get(design.engine)));
    const reserved = onlyTall.reduce((sum, engine) => sum + Math.max(0, rounds - counts.get(engine)), 0);
    let best = -1, rank = -Infinity;
    for (const [i, item] of pool.entries()) {
      const { engine, height } = item.design;
      // Update distances even when this family must wait for the next round.
      if (chosen.length) item.distance = Math.min(item.distance, distance(item.vector, chosen.at(-1).vector));
      if (counts.get(engine) !== least) continue;
      const required = onlyTall.includes(engine) && counts.get(engine) < rounds;
      if (height > 3 && remainingTall <= reserved && !required) continue;
      // Begin near the pool center. Then favor new shapes, with diminishing
      // returns for extreme outliers so a poor composition never wins on size.
      const novelty = chosen.length ? item.distance / (1 + item.distance) : 1 / (1 + distance(item.vector, center));
      const value = item.score + novelty;
      if (value > rank) { best = i; rank = value; }
    }
    if (best < 0) best = pool.findIndex(({ design }) => counts.get(design.engine) === least);
    const [entry] = pool.splice(best, 1);
    const { engine, height } = entry.design;
    if (height > 3) remainingTall--;
    counts.set(engine, counts.get(engine) + 1);
    chosen.push(entry);
  }
  return chosen.map(({ design }) => design);
}
