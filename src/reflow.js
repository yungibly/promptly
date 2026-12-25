import { Scene, left } from './scene.js';
import { random } from './random.js';

// Small echoes of the full artwork. A split pane should still feel like the
// same prompt, including its material, accent colors, and input marker.
const marks = {
  ticket: ['▖┆▗', '▝┊▘'], garden: ['⢀✿⡀', '❧✳☙'], prism: ['◢◤◣', '▞▚▞'], tide: ['⣀⠞⢄', '▂▅▃'], transit: ['─○─', '╶◉╴'],
  skyline: ['▃▆▅', '▆▄▇'], lunar: ['·◐·', '✦○·'], weave: ['╳╱╳', '╲╳╱'], ribbon: ['▐▌', '▌▐'],
  field: ['▂▅▃', '▃▆▇'], tiles: ['╱╲╱', '╲╱╲'], growth: ['⡠⠜⠁', '⢀⣔⠊'],
  automaton: ['▀▄▀', '▄█▄'], plot: ['⣀⠔⠒', '⠑⠤⠊'], assembly: ['▪ ▪', '▂ ▆'],
  network: ['╶┬╴', '╶┴╴'], surface: ['▌▌', '▐▌'], prompt: ['╶─╴', '╶┄╴'],
};

export function narrowIdentity(config, width) {
  const { engine, glyphs, info, label, weight } = config;
  const scene = new Scene(1, glyphs);
  const detail = random(config.ornamentSeed, 'ornament:narrow');
  const original = config.version >= 11 && config.scene.runs.find((run) => run.flow);
  const small = config.version >= 11 && width >= 33 && width < 39;
  let accent = detail.pick(marks[engine]);
  // At 34 columns two marks leave ten cells each for the path and input.
  if (small && width < 36) accent = accent.replace(' ', '').slice(0, 2);
  const hasMark = weight > 0 && (width >= 39 || small && (info || label.length + accent.length + 1 <= width - 13));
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
    const words = [
      ...(userWidth ? [{ role: 'username', width: userWidth, ink: 2 }, { text: separator, ink: 1 }] : []),
      { role: 'directory', width: pathWidth, ink: 5 },
    ];
    if (original) {
      if (original.role === 'directory') words.reverse();
      for (const word of words) {
        if (!word.role) continue;
        const ink = original.parts.find((part) => part.role === word.role)?.ink;
        if (ink?.bg == null) word.ink = ink ?? word.ink;
        else if (ink.bold) word.ink = { fg: word.ink, bold: true };
      }
    }
    scene.live(0, left(x), cells, [
      ...(showLabel ? [{ text: label + ' ', ink: 3 }] : []),
      ...words,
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

// Shrink live reservations before replacing the actual artwork with an icon.
// Keep joins, labels and the last readable part of a path intact.
function squeeze(design, width) {
  if (design.height !== 1 || !design.info || design.version < 11) return;
  const { scene, cursor } = design;
  const live = scene.runs.find((run) => run.flow);
  if (!live || live.x.at || scene.runs.some((run) => run.kind === 'wire' ||
      run.x.at || run !== live && run.x.offset >= live.x.offset && run.purpose !== 'input')) return;
  const reserve = width < 39 ? 10 : width < 46 ? 12 : width < 52 ? 15 : 17;
  const saving = Math.max(0, cursor - width + reserve);
  if (!saving) return design;
  const parts = live.parts.map((part) => ({ ...part }));
  const user = parts.find((part) => part.role === 'username');
  const path = parts.find((part) => part.role === 'directory');
  if (!path) return;
  const take = user ? Math.max(0, Math.min(saving, user.width - 6)) : 0;
  if (user) user.width -= take;
  path.width -= saving - take;
  if (path.width < (width < 39 ? 9 : width < 46 ? 8 : 10)) return;
  const runs = scene.runs.map((run) => {
    if (run === live) return { ...run, width: run.width - saving, text: run.text.slice(saving), parts };
    if (run.purpose === 'input') return { ...run, x: left(run.x.offset - saving) };
    return run;
  });
  return { scene: { ...scene, runs }, cursor: cursor - saving };
}

export function widthPlan(design) {
  const plans = [{ min: 27, composition: design.compact }];
  if (design.version < 9) return [...plans, { min: 79, composition: design }];
  const end = fixedExtent(design);
  const min = Math.min(79, Math.max(39, end, design.cursor + (design.height === 1 ? 17 : 24)));
  plans[0].fixed = true;
  const cuts = design.version >= 11 ? [33, 36, 39, 46, 52, 58] : design.version >= 10 ? [33, 39, 46, 55] : [39, 55];
  for (const width of cuts) {
    if (width < min) plans.push({ min: width, composition: squeeze(design, width) ?? narrowIdentity(design, width), fixed: true });
  }
  plans.push({ min, composition: design, fixed: end <= 79 });
  return plans;
}

export const planAt = (plans, usable) => plans.findLast((plan) => plan.min <= usable);
