import { left } from './scene.js';
import { random } from './random.js';
import { materials } from './ornaments.js';
import { roleMasks, rolePorts } from './interactions.js';

// Decide where the type will live before growing artwork. A pin holds this
// reservation even when a fragment changes shape or a new graph is generated.
export function planBand(config) {
  const { engine, roleSeed, layoutSeed, label, info, spread } = config;
  const layout = random(layoutSeed, 'structure:art-band');
  const type = random(roleSeed, 'structure:art-type');
  const tag = label ? label.length + 2 : 0;
  const user = !config.user ? 0 : label.length > 12 ? 7 : 9;
  const path = Math.min(42 - tag - user - 5, type.int(18, 23));
  const width = info ? tag + user + path + (user ? 5 : 1) : label.length;
  // A graph can leave its first row open. For disjoint fragments allow a
  // gutter beside the type only if the entire requested art region fits.
  const network = engine === 'network';
  const art = Math.max(12, Math.round(76 * spread));
  const room = network || config.height <= 4 && art <= 40 && width + art + 3 <= 78;
  const inline = !room || layout.chance(network ? 0.17 : 0.45);
  return { width, user, path, inline, mode: inline ? 'inline' : network ? 'header' : 'beside' };
}

export function finishBand(composition, config) {
  const { scene, program } = composition;
  const { band, info, label, weight } = config;
  const { user, path, width, mode, inline } = band;
  const final = scene.rows - 1;
  const rail = program.inputLink?.offset ?? 0;
  const x = inline ? rail : mode === 'beside' ? program.derivation.zone.width + 2 : 0;
  const row = inline ? final : mode === 'header' ? 0 : Math.floor((final - 1) / 2);
  const detail = random(config.ornamentSeed, 'ornament:art-type');
  const line = materials[config.material];
  const highlight = weight >= 0.6;
  const ink = highlight ? { fg: 6, bg: 2 } : 2;
  const parts = [];
  if (label) parts.push({ text: label + '  ', ink: 3 });
  if (info) {
    if (user) parts.push(
      { text: ' ', ink }, { role: 'username', width: user, ink }, { text: ' ', ink },
      { text: inline ? '  ' : weight ? detail.pick([' · ', ' ╱ ', ' › ']) : '   ', ink: 1 },
    );
    parts.push({ role: 'directory', width: path, ink: 5 });
    // One blank cell always follows the actual path before a connector.
    if (inline) parts.push({ text: ' ', ink: 0 });
    scene.live(row, left(x), width, parts, inline && weight ? { text: line[10], ink: 0 } : {});
  } else scene.text(row, left(x), label, 5);
  const input = inline ? x + width + 1 : rail;
  scene.text(final, left(input), detail.pick(['›', '❯', '▸']), 4);
  scene.runs.at(-1).purpose = 'input';
  const roles = [{ id: 'identity', x, row, width }];
  const interactions = { mode, placement: { row, origin: left(x) }, ports: rolePorts(roles),
    masks: roleMasks(roles), attachments: [], occluded: [] };
  return { ...composition, cursor: input + 2, rightPrompt: '',
    program: { ...program, interactions, identity: { engine: 'art-band/1', ...band, roles } } };
}
