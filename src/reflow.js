import { Scene, left } from './scene.js';
import { random } from './random.js';

// Small echoes of the full artwork. A split pane should still feel like the
// same prompt, including its material, accent colors, and input marker.
const marks = {
  skyline: ['▃▆▅', '▆▄▇'], lunar: ['·◐·', '✦○·'], weave: ['╳╱╳', '╲╳╱'], ribbon: ['▐▌', '▌▐'],
  field: ['▂▅▃', '▃▆▇'], tiles: ['╱╲╱', '╲╱╲'], growth: ['⡠⠜⠁', '⢀⣔⠊'],
  automaton: ['▀▄▀', '▄█▄'], plot: ['⣀⠔⠒', '⠑⠤⠊'], assembly: ['▪ ▪', '▂ ▆'],
  network: ['╶┬╴', '╶┴╴'], surface: ['▌▌', '▐▌'], prompt: ['╶─╴', '╶┄╴'],
};

export function narrowIdentity(config, width) {
  const { engine, glyphs, info, label, weight } = config;
  const scene = new Scene(1, glyphs);
  const detail = random(config.ornamentSeed, 'ornament:narrow');
  const accent = detail.pick(marks[engine]);
  const hasMark = weight > 0 && width >= 39;
  const x = hasMark ? accent.length + 1 : 0;
  if (hasMark) [...accent].forEach((ch, i) => scene.text(0, left(i), ch, [1, 2, 4][i]));
  const budget = width - (width < 39 ? 10 : 15) - x - 3;
  let cells;
  if (info) {
    const userWidth = config.user ? width < 39 ? 6 : width < 55 ? 7 : 8 : 0;
    const separator = !userWidth ? '' : width < 55 ? ' ' : ' · ';
    const room = budget - userWidth - separator.length;
    const showLabel = label && room >= label.length + 14;
    const pathWidth = Math.min(24, room - (showLabel ? label.length + 1 : 0));
    cells = budget - room + pathWidth + (showLabel ? label.length + 1 : 0);
    scene.live(0, left(x), cells, [
      ...(showLabel ? [{ text: label + ' ', ink: 3 }] : []),
      ...(userWidth ? [{ role: 'username', width: userWidth, ink: 2 }, { text: separator, ink: 1 }] : []),
      { role: 'directory', width: pathWidth, ink: 5 },
    ], { flow: true });
  } else {
    cells = Math.min(budget, label.length);
    scene.text(0, left(x), label.slice(0, cells), 5);
  }
  const marker = config.scene.runs.find((r) => r.purpose === 'input')?.text ?? '›';
  scene.text(0, left(x + cells + 1), marker, 4);
  scene.runs.at(-1).purpose = 'input';
  return { scene, cursor: x + cells + 3, rightPrompt: '' };
}

// Usable cells exclude zsh's last column. Left-anchored scenes are independent
// of the viewport once all painted cells and enough cells of editable input fit.
// Relative anchors still need the original 79-cell planning canvas.
function fixedExtent({ scene, cursor }) {
  let end = cursor;
  for (const run of scene.runs) {
    if (run.kind === 'wire' || run.x.at || run.end?.at || run.minWidth || run.align && run.align !== 'left') return Infinity;
    end = Math.max(end, run.end?.offset ?? run.x.offset + [...run.text].length);
  }
  return end;
}

export function widthPlan(design) {
  const plans = [{ min: 27, composition: design.compact }];
  if (design.version < 9) return [...plans, { min: 79, composition: design }];
  const end = fixedExtent(design);
  const min = Math.min(79, Math.max(39, end, design.cursor + (design.height === 1 ? 17 : 24)));
  plans[0].fixed = true;
  for (const width of design.version >= 10 ? [33, 39, 46, 55] : [39, 55]) {
    if (width < min) plans.push({ min: width, composition: narrowIdentity(design, width), fixed: true });
  }
  plans.push({ min, composition: design, fixed: end <= 79 });
  return plans;
}

export const planAt = (plans, usable) => plans.findLast((plan) => plan.min <= usable);
