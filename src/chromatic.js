import { random } from './random.js';

// These relationships are sampled continuously, not selected from palette names.
// sRGB matrices: https://bottosson.github.io/posts/oklab/ (public-domain reference).
// Contrast: https://www.w3.org/TR/WCAG22/#dfn-relative-luminance
export const DARK_REFERENCE = '#242733';
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const round = (n) => Math.round(n * 1e6) / 1e6;
const hue = (n) => round((n % 360 + 360) % 360);

function linearRGB(lightness, chroma, angle) {
  const radians = angle * Math.PI / 180;
  const a = chroma * Math.cos(radians), b = chroma * Math.sin(radians);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  ];
}

const inGamut = (channels) => channels.every((n) => n >= -1e-7 && n <= 1 + 1e-7);
const encode = (channels) => '#' + channels.map((n) => {
  const linear = clamp(n, 0, 1);
  const srgb = linear <= 0.0031308 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - 0.055;
  return Math.round(srgb * 255).toString(16).padStart(2, '0');
}).join('');

function mappedColor(lightness, chroma, angle) {
  if (![lightness, chroma, angle].every(Number.isFinite) || lightness < 0 || lightness > 1 || chroma < 0) {
    throw new Error('OKLCH requires finite lightness 0–1, nonnegative chroma, and hue.');
  }
  lightness = round(lightness); angle = hue(angle); chroma = round(chroma);
  // Reduce chroma on the same hue/lightness ray. Independent RGB clipping would
  // change the relationship we sampled and make saturated colors bunch together.
  if (!inGamut(linearRGB(lightness, chroma, angle))) {
    let lo = 0, hi = Math.min(chroma, 1);
    for (let i = 0; i < 24; i++) {
      const middle = (lo + hi) / 2;
      if (inGamut(linearRGB(lightness, middle, angle))) lo = middle;
      else hi = middle;
    }
    chroma = Math.floor(lo * 1e6) / 1e6;
  }
  return { lightness, chroma, hue: angle, hex: encode(linearRGB(lightness, chroma, angle)) };
}

// Useful to other generation-time material operators; never emitted to zsh.
export const oklchToHex = (lightness, chroma, angle) => mappedColor(lightness, chroma, angle).hex;

const linear = (n) => n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
export function oklch(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  return { l: 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, c: Math.hypot(A, B), h: (Math.atan2(B, A) * 180 / Math.PI + 360) % 360 };
}

function luminance(hex) {
  if (typeof hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(hex)) throw new Error('Expected a six-digit sRGB color.');
  const channels = [1, 3, 5].map((offset) => {
    const n = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

export function contrastRatio(a, b) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function readableColor(lightness, chroma, angle, backgrounds, minimum, light = false) {
  let color = mappedColor(lightness, chroma, angle);
  // Test the quantized sRGB result, not an approximate OKLCH lightness. Only
  // lightness moves for readability; chroma reduction remains the gamut mapper's
  // responsibility. Bounded CLI work, independent of text/geometry generation.
  while (backgrounds.some((background) => contrastRatio(color.hex, background) < minimum)) {
    if (light ? color.lightness <= 0 : color.lightness >= 1) throw new Error('No readable foreground exists for the specified backgrounds.');
    color = mappedColor(clamp(color.lightness + (light ? -0.002 : 0.002), 0, 1), chroma, angle);
  }
  return color;
}

export function generateColors(colorSeed) {
  if (typeof colorSeed !== 'string' || !colorSeed.length || colorSeed.length > 256) throw new Error('Color seed must contain 1–256 characters.');
  const relationships = random(colorSeed, 'color:relationships');
  const values = random(colorSeed, 'color:lightness');
  const chromas = random(colorSeed, 'color:chroma');
  const baseHue = hue(relationships.next() * 360);
  const hueSpread = round(relationships.next() ** 1.6 * 220);
  const balance = round(relationships.next() - 0.4);
  const chroma = round(0.005 + chromas.next() ** 1.3 * 0.21);
  const lightness = round(0.64 + values.next() * 0.17);
  const lightnessSpread = round(0.02 + values.next() * 0.13);
  const surface = mappedColor(0.18 + values.next() * 0.11, 0.004 + chroma * 0.24, baseHue + hueSpread * balance);
  const backgrounds = [DARK_REFERENCE, surface.hex];
  const roles = [
    { role: 'quiet', ...readableColor(0.49 + values.next() * 0.1, chroma * 0.24, baseHue, backgrounds, 2.4) },
    { role: 'line', ...readableColor(0.57 + values.next() * 0.1, chroma * 0.4, baseHue + hueSpread * balance, backgrounds, 3) },
  ];
  for (const [index, angle] of [baseHue, baseHue + hueSpread, baseHue + hueSpread * balance].entries()) {
    roles.push({ role: `accent${index + 1}`, ...readableColor(
      clamp(lightness + (values.next() - 0.5) * lightnessSpread, 0.58, 0.91),
      chroma * (0.7 + chromas.next() * 0.5), angle, backgrounds, 4.5,
    ) });
  }
  roles.push({ role: 'text', ...readableColor(0.89 + values.next() * 0.07, chroma * 0.1, baseHue, backgrounds, 7) });
  roles.push({ role: 'surface', ...surface });
  return {
    colors: roles.map(({ hex }) => hex),
    colorProgram: {
      generator: 'chromatic-relationships/1', space: 'oklch',
      baseHue, hueSpread, balance, chroma, lightness, lightnessSpread,
      referenceBackground: DARK_REFERENCE, surfaceIndex: 6, roles,
    },
  };
}

// v9 gives each accent a job. Two related hues carry long gradients, a
// smaller, brighter third accent marks command entry. Vary their separation
// and temperature continuously, including muted and complementary palettes.
export const LIGHT_REFERENCE = '#f7f6f2';

export function promptColors(seed, background) {
  const light = background === 'light';
  const harmonics = random(seed, 'color:harmony');
  const tones = random(seed, 'color:tones');
  const baseHue = hue(harmonics.next() * 360);
  const direction = harmonics.chance(0.5) ? 1 : -1;
  const spread = direction * (12 + harmonics.next() ** 1.6 * 74);
  const counter = harmonics.chance(0.32) ? direction * (145 + harmonics.next() * 50) : -spread * (0.3 + harmonics.next());
  const chroma = 0.045 + tones.next() ** 0.8 * 0.12;
  const referenceBackground = light ? LIGHT_REFERENCE : DARK_REFERENCE;
  const surface = mappedColor(light ? 0.925 : 0.305, 0.014 + chroma * 0.12, baseHue);
  const backgrounds = [referenceBackground, surface.hex];
  const ink = (role, l, c, h, ratio) => ({ role, ...readableColor(l, c, h, backgrounds, ratio, light) });
  const roles = [
    ink('quiet', light ? 0.64 : 0.56, chroma * 0.32, baseHue, 2.5),
    ink('line', light ? 0.545 : 0.68, chroma * 0.55, baseHue + spread / 2, 3.5),
    ink('accent1', light ? 0.47 : 0.79, chroma, baseHue, 4.5),
    ink('accent2', light ? 0.405 : 0.72, chroma * 1.06, baseHue + spread, 4.5),
    ink('accent3', light ? 0.49 : 0.84, chroma * 1.1, baseHue + counter, 4.5),
    ink('text', light ? 0.28 : 0.945, 0.018, baseHue, 8),
    { role: 'surface', ...surface },
  ];
  return {
    colors: roles.map(({ hex }) => hex),
    colorProgram: {
      generator: 'chromatic-relationships/2', space: 'oklch', baseHue, hueSpread: round(spread),
      counter: round(counter), chroma: round(chroma), referenceBackground, surfaceIndex: 6, roles,
    },
  };
}

// Bookmarks are authored for dark terminals. In light mode keep their hue
// and relative saturation, remapping value for ink on a pale ground.
export function bookmarkColors(colors, background) {
  const light = background === 'light';
  const { h } = oklch(colors[2]);
  const surface = mappedColor(light ? 0.925 : 0.285, 0.024, h).hex;
  const references = [light ? LIGHT_REFERENCE : DARK_REFERENCE, surface];
  const minimum = [2.4, 3, 4.5, 4.5, 4.5, 7];
  const inks = colors.map((hex, i) => {
    if (!light && (i < 2 || references.every((bg) => contrastRatio(hex, bg) >= minimum[i]))) return hex;
    const { l, c, h } = oklch(hex);
    const level = light ? clamp(1.18 - l, 0.3, 0.7) : l;
    return readableColor(level, c, h, references, minimum[i], light).hex;
  });
  return [...inks, surface];
}
