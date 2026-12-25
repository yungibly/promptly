import { Scene, left as l, right as r } from './scene.js';
import { transit } from './transit.js';
import { garden, prism, tide } from './systems/etchings.js';
import { composeRelationsV11 } from './relations-v11.js';
import { ribbon } from './ribbon.js';
import { skyline, lunar, weave } from './systems/artists.js';
import { strand } from './strand.js';
import { compose } from './compose.js';
import { assemble } from './assembly.js';
import { composeRelations } from './relations.js';
import { composeRelationsV7 } from './relations-v7.js';
import { composeRelationsV8 } from './relations-v8.js';
import { composeRelationsV9 } from './relations-v9.js';
import { engines } from './engines.js';
import { field } from './systems/field.js';
import { tiles } from './systems/tiles.js';
import { automaton } from './systems/automaton.js';
import { growth } from './systems/growth.js';
import { plot } from './systems/plot.js';

// Builders for engines that do not use the shared compact role composer.
export const builders = { network: compose, assembly: assemble, field, tiles, automaton, growth, plot, skyline, lunar, weave, transit, garden, prism, tide };

// Compact engines share the role composer; larger engines build their own art.
export function build(config) {
  if (config.engine === 'ribbon') return ribbon(config);
  if (config.version >= 9 && config.height < engines[config.engine].legacyMin) return strand(config);
  if (!engines[config.engine].compact) return builders[config.engine](config);
  const composer = { 6: composeRelations, 7: composeRelationsV7, 8: composeRelationsV8, 9: composeRelationsV9, 10: composeRelationsV9, 11: composeRelationsV11 };
  return composer[config.version](config);
}

export function compact({ glyphs, label, sigil }) {
  const s = new Scene(2, glyphs);
  s.text(0, l(), `╭─ ${label}`, 2)
    .fill(0, l(label.length + 5), r(-5), '·', 0)
    .text(0, r(), `⟨${sigil}⟩`, 3, 'right')
    .text(1, l(), '╰─', 1).text(1, l(3), sigil, 4);
  return { scene: s, cursor: 5, rightPrompt: '' };
}
