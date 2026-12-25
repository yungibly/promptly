#!/usr/bin/env node
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { createDesign, fromRecipe, mutateDesign, recipe } from '../src/design.js';
import { compile } from '../src/compile.js';
import { preview } from '../src/preview.js';
import { engines } from '../src/engines.js';
import { palettes } from '../src/palettes.js';
import { randomSeed } from '../src/random.js';
import { curate, quality } from '../src/quality.js';
import { widgetList } from '../src/widgets.js';
import { materials, alphabets } from '../src/ornaments.js';
import { gallery } from '../src/gallery.js';
import packageInfo from '../package.json' with { type: 'json' };

const help = `
  P R O M P T L Y
  One-line zsh prompts with live paths and command feedback.

  promptly [options]               Print a fresh, sourceable zsh prompt to stdout
  promptly | pbcopy                Copy it to the clipboard on macOS
  promptly > prompt.zsh            Save it, then source ./prompt.zsh
  source <(promptly)               Try a fresh prompt immediately in zsh

  promptly preview [options]       Render a design using its actual zsh runtime
  promptly gallery [options]       Compare designs and find a seed to keep
  promptly explore [options]       Reroll, pin parts, compare favorites, export a winner
  promptly export [options]        Write a standalone, sourceable .zsh prompt
  promptly inspect [options]       Print a recipe, or --program for details and quality checks
  promptly mutate [options]        Vary a recipe while preserving its art direction
  promptly styles                 List engines, palettes, materials, and alphabets

  --seed TEXT                     Repeatable seed, random when omitted
  --engine auto|surface|prompt|assembly|network|field|tiles|automaton|growth|plot
                                  Mixed exploration by default, or focus one engine
  --palette NAME                  generated (default), or a named color collection
  --background dark|light         Tune contrast for your terminal (default dark)
  --color-seed TEXT               Resample color relationships independently
  --widgets LIST                  status,jobs (default), clock, clock12, host,
                                  history, level, or none to hide everything
  --clock                         Add a 24-hour clock on the right
  --status N                      Preview exit status 0–255 (preview or gallery)
  --weight 0..1                   Visual mass, independently sampled by default
  --complexity 1..10               Growth/detail budget (random by default)
  --material NAME                 rounded, square, double, heavy, dashed
  --alphabet NAME                 geometric, punctuation, technical, granular, runic
  --symmetry none|mirror           Reflect the composition, or keep it asymmetric
  --height 1..12                   One row by default. More rows are opt-in.
  --spread 0..1                    Extent of the artwork (except network)
  --fragments 1..12                Role-group/repeat or region target
  --connectivity 0..1              Link eligible neighbors (except network)
  --density 0.15..0.85             Detail/field density; network occupancy target
  --label TEXT                    Static inscription, up to 20 characters
  --no-user                       Keep the path and hide your username
  --path-depth N                  Last N path components, 0 for the full path
  --no-info                       Omit live username and directory (on by default)
  --info                          Enable live information on an older recipe
  --glyphs unicode|ascii|powerline Unicode by default; powerline adds full-height round ends
  --width N                       Preview width (default: terminal width or 100)
  --count N                       Gallery size (default: 5; maximum: 24)
  --from FILE                     Load a saved JSON recipe
  --favorites FILE                Explorer favorites library (otherwise session-only)
  --variation TEXT                Mutation suffix (default: fresh random seed)
  --scope all|structure|ornament   Mutate independently (default: all)
  --program                       Inspect primitive operations, ancestry, and stats
  --out FILE                      Export destination; otherwise writes to stdout
  --force                         Allow replacing an existing output file
  --no-color                      Plain previews
  --preview                       Render instead of printing shell code
  --version                       Print the CLI version
  --help                          Show this help

  promptly gallery --clock --status 1 --seed possibility
  promptly explore --favorites favorites.json --out winner.zsh
  promptly --clock --seed moth --out moth.zsh
  source ./moth.zsh
  promptly_off                    Restore the previous prompt in that shell

  Export never edits your shell startup files. The binary needs no Node or Bun
  installation. Preview and generated prompts use zsh 5.8+.
`;

function save(file, content, force) {
  const destination = resolve(file);
  mkdirSync(dirname(destination), { recursive: true });
  writeFileSync(destination, content, { flag: force ? 'w' : 'wx' });
  process.stderr.write(`Saved ${destination}\n`);
}

function integer(value, fallback, min, max, name) {
  const n = value === undefined ? fallback : Number(value);
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(`${name} must be an integer from ${min} to ${max}.`);
  return n;
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      seed: { type: 'string' }, palette: { type: 'string' },
      widgets: { type: 'string' }, clock: { type: 'boolean' }, status: { type: 'string' },
      background: { type: 'string' }, weight: { type: 'string' }, 'color-seed': { type: 'string' },
      complexity: { type: 'string' }, label: { type: 'string' }, glyphs: { type: 'string' },
      material: { type: 'string' }, alphabet: { type: 'string' }, symmetry: { type: 'string' },
      engine: { type: 'string' }, spread: { type: 'string' }, fragments: { type: 'string' }, connectivity: { type: 'string' },
      height: { type: 'string' }, density: { type: 'string' }, scope: { type: 'string' }, program: { type: 'boolean' },
      width: { type: 'string' }, count: { type: 'string' }, from: { type: 'string' }, favorites: { type: 'string' },
      variation: { type: 'string' }, out: { type: 'string' },
      force: { type: 'boolean' }, 'no-color': { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
      'no-user': { type: 'boolean' }, 'path-depth': { type: 'string' },
      info: { type: 'boolean' }, 'no-info': { type: 'boolean' },
      preview: { type: 'boolean' }, version: { type: 'boolean', short: 'v' },
    },
  });
  if (values.help) return process.stdout.write(help);
  if (values.version) return process.stdout.write(`promptly ${packageInfo.version}\n`);
  if (values.preview && positionals.length) throw new Error('--preview is a standalone shortcut; omit the subcommand.');
  const command = positionals[0] ?? (values.preview ? 'preview' : 'export');
  if (positionals.length > 1) throw new Error('Unexpected positional arguments. See --help.');
  if (command === 'styles') {
    process.stdout.write('\nCOLOR GENERATION\n  generated      Continuous, coherent color relationships (default)\n');
    process.stdout.write('\nPALETTES\n');
    for (const [name, data] of Object.entries(palettes)) process.stdout.write(`  ${name.padEnd(14)} ${data.description}\n`);
    process.stdout.write(`\nENGINES\n  auto (mixed), ${Object.keys(engines).join(', ')}\n\nMATERIALS\n  ${Object.keys(materials).join(', ')}\n\nALPHABETS\n  ${Object.keys(alphabets).join(', ')}\n`);
    return;
  }
  if (!['preview', 'gallery', 'explore', 'export', 'inspect', 'mutate'].includes(command)) throw new Error(`Unknown command: ${command}. See --help.`);
  if (values.out && !['export', 'inspect', 'mutate', 'explore'].includes(command)) throw new Error('--out is available for export, inspect, mutate, and explore.');
  if (values.favorites && command !== 'explore') throw new Error('--favorites is available for explore.');
  if (values.program && command !== 'inspect') throw new Error('--program is available for inspect.');
  if (values.scope && command !== 'mutate') throw new Error('--scope is available for mutate.');
  const base = values.from ? recipe(fromRecipe(JSON.parse(readFileSync(values.from, 'utf8')))) : {};
  const options = { ...base };
  if (base.version >= 7 && values.seed !== undefined && values.seed !== base.seed) {
    // Resolved component seeds make saved pin state replayable, but an explicit
    // new master seed asks for new geometry rather than a renamed old recipe.
    for (const key of ['artSeed', 'layoutSeed', 'roleSeed', 'motifSeed', 'interactionSeed', 'fragmentSeeds', 'ornamentSeed']) delete options[key];
  }
  if (values.engine !== undefined && values.engine !== base.engine) {
    delete options.fragmentSeeds;
    if (values.engine === 'network') for (const key of ['spread', 'fragments', 'connectivity']) delete options[key];
  }
  const explorerOptions = {};
  if (values.status !== undefined && !['preview', 'gallery'].includes(command)) throw new Error('--status is available for preview and gallery.');
  if (values.widgets !== undefined || values.clock) {
    const widgets = widgetList(values.widgets ?? base.widgets);
    if (values.clock && !widgets.includes('clock')) widgets.push('clock');
    options.widgets = explorerOptions.widgets = widgetList(widgets);
  }
  if (values['path-depth'] !== undefined) options.pathDepth = explorerOptions.pathDepth = integer(values['path-depth'], 0, 0, 64, 'Path depth');
  if (values['no-user']) options.user = explorerOptions.user = false;
  else if (values.info && base.version >= 9) options.user = explorerOptions.user = true;
  if (values.info && values['no-info']) throw new Error('Choose either --info or --no-info.');
  if (values.info || values['no-info']) options.info = explorerOptions.info = !!values.info;
  for (const key of ['seed', 'palette', 'background', 'complexity', 'label', 'glyphs', 'engine', 'material', 'alphabet', 'symmetry', 'height', 'density', 'spread', 'fragments', 'connectivity', 'weight']) {
    if (values[key] !== undefined) options[key] = explorerOptions[key] = values[key];
  }
  if (values.background !== undefined && values.background !== base.background) {
    delete options.colors;
    delete options.colorProgram;
  }
  if (values['color-seed'] !== undefined) {
    options.colorSeed = explorerOptions.colorSeed = values['color-seed'];
    options.palette = explorerOptions.palette = values.palette ?? 'generated';
    delete options.colors;
    delete options.colorProgram;
  }
  // Without a seed, roll several and keep the strongest of the first roll's
  // engine. Explicit seeds and saved recipes are always reproduced exactly.
  const design = options.seed === undefined
    ? curate((seed) => createDesign({ ...options, seed }), Array.from({ length: 6 }, randomSeed), options)
    : createDesign(options);
  const width = integer(values.width, Math.min(1000, Math.max(10, process.stdout.columns || 100)), 10, 1000, 'Width');
  const color = !values['no-color'] && process.env.NO_COLOR === undefined;
  const renderOptions = { width, color, status: integer(values.status, 0, 0, 255, 'Status') };

  if (command === 'explore') {
    const { runExplorer } = await import('../src/explorer.js');
    const result = await runExplorer({ design, options: explorerOptions, favoritesFile: values.favorites, out: values.out, force: values.force, color });
    if (result.source) process.stdout.write(result.source);
    if (result.path) process.stderr.write(`Saved ${result.path}\n`);
    if (result.exitCode) process.exitCode = result.exitCode;
  } else if (command === 'export') {
    const source = compile(design);
    if (values.out) save(values.out, source, values.force);
    else process.stdout.write(source);
  } else if (command === 'inspect' || command === 'mutate') {
    const result = command === 'mutate' ? mutateDesign(design, values.variation ?? randomSeed(), values.scope ?? 'all') : design;
    const json = JSON.stringify(values.program ? { recipe: recipe(result), ...result.program, quality: quality(result) } : recipe(result), null, 2) + '\n';
    if (values.out) save(values.out, json, values.force);
    else process.stdout.write(json);
  } else if (command === 'preview') {
    process.stderr.write(`${design.engine ?? design.style} / ${design.palette} / seed ${JSON.stringify(design.seed)}\n`);
    process.stdout.write(preview(design, renderOptions));
  } else {
    const count = integer(values.count, 5, 1, 24, 'Count');
    const light = design.background === 'light';
    const tone = light ? '80;91;108' : '165;177;196';
    const faint = (s) => color ? `\x1b[38;2;${tone}m${s}\x1b[0m` : s;
    const title = color ? '\x1b[1mP R O M P T L Y\x1b[0m' : 'P R O M P T L Y';
    const context = [`${width} columns`, design.glyphs, ...(design.widgets ?? []), renderOptions.status && `exit ${renderOptions.status}`].filter(Boolean).join('  /  ');
    process.stdout.write(`\n  ${title}    ${faint(context)}\n`);
    const specimens = gallery({ ...options, seed: design.seed }, count);
    for (const [i, specimen] of specimens.entries()) {
      const number = String(i + 1).padStart(2, '0');
      const caption = `${number}   ${specimen.engine.padEnd(10)}  --seed ${JSON.stringify(specimen.seed)}`;
      process.stdout.write(`\n${faint(caption)}\n`);
      process.stdout.write(preview(specimen, renderOptions));
    }
    process.stdout.write('\n');
  }
}

process.stdout.on('error', (error) => {
  if (error.code === 'EPIPE') process.exit(0);
  process.stderr.write(`promptly: ${error.message}\n`);
  process.exit(1);
});

try { await main(); }
catch (error) {
  process.stderr.write(`promptly: ${error.message}\n`);
  process.exitCode = 1;
}
