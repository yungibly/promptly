#!/usr/bin/env node
import { existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { createDesign, mutateDesign, recipe, LATEST } from '../src/design.js';
import { compileFor } from '../src/shell.js';
import { preview, previewBatch } from '../src/preview.js';
import { activation, availablePrompt, exportShell, openPrompt, printable, readDesign, saveNotice, setupFile, targetArgs } from '../src/cli-files.js';
import { resolveShell, shellSuffix } from '../src/detect-shell.js';
import { restorePrompt, savePrompt, snapshot } from '../src/prompt-files.js';
import { help, engineGuide } from '../src/cli-help.js';
import { doctor } from '../src/doctor.js';
import { bench, benchText, fit, fitText } from '../src/diagnostics.js';
import { palettes } from '../src/palettes.js';
import { randomSeed } from '../src/random.js';
import { curate, quality } from '../src/quality.js';
import { widgetList, widgetsFor } from '../src/widgets.js';
import { engines } from '../src/engines.js';
import { materials, alphabets } from '../src/ornaments.js';
import { gallery } from '../src/gallery.js';
import packageInfo from '../package.json' with { type: 'json' };

function saveJson(file, content, force) {
  const destination = resolve(file);
  mkdirSync(dirname(destination), { recursive: true });
  writeFileSync(destination, content, { flag: force ? 'w' : 'wx' });
  process.stderr.write(`Saved ${printable(destination)}\n`);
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
      shell: { type: 'string' }, stash: { type: 'boolean' },
      short: { type: 'boolean' }, git: { type: 'boolean' }, duration: { type: 'boolean' },
      widgets: { type: 'string' }, clock: { type: 'boolean' }, status: { type: 'string' },
      json: { type: 'boolean' }, iterations: { type: 'string' }, cwd: { type: 'string' },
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
  if (values.help || positionals[0] === 'help') return process.stdout.write(help);
  if (values.version) return process.stdout.write(`promptly ${packageInfo.version}\n`);
  if (values.preview && positionals.length) throw new Error('--preview is a standalone shortcut; omit the subcommand.');
  const interactive = process.stdin.isTTY && process.stdout.isTTY && process.stderr.isTTY;
  const implicit = interactive && !values.out && !values.force ? 'explore' : 'export';
  const setup = positionals[0] === 'setup';
  const edit = positionals[0] === 'edit', restore = positionals[0] === 'restore';
  const command = setup || edit ? 'explore' : positionals[0] ?? (values.preview ? 'preview' : implicit);
  if (positionals.length > (edit || restore ? 2 : 1)) throw new Error('Unexpected positional arguments. See --help.');
  if (edit && (values.out !== undefined || values.from !== undefined || values.force)) {
    throw new Error('Use promptly edit [FILE] to save in place. To make a copy, use promptly explore --from FILE --out COPY.');
  }
  if (restore && Object.keys(values).some((key) => key !== 'shell')) {
    throw new Error('Use promptly restore [FILE] with an optional --shell zsh or --shell bash.');
  }
  const file = positionals[1] ?? values.out;
  if (file === '' || values.from === '') throw new Error('Expected a non-empty file path.');
  // A custom export can be extensionless. Its own header still identifies
  // the shell, even when editing from a different terminal.
  const suffix = shellSuffix(file);
  const opened = edit && file && !suffix ? openPrompt(file) : undefined;
  const shell = resolveShell({ shell: values.shell ?? opened?.shell, out: file, from: values.from });
  const writing = command === 'explore' || command === 'export';
  if ((writing || restore) && suffix && suffix !== shell) throw new Error('The output extension and --shell must match.');
  const installed = (setup || edit || restore) && !file;
  const destination = installed ? setupFile(shell) : file;
  const notice = { installed, interactive, shell: values.from || values.shell ? shell : undefined };
  if (restore) {
    const result = restorePrompt(destination);
    process.stderr.write(saveNotice(result, { ...notice, restored: true }));
    const target = exportShell(snapshot(destination).text);
    if (target) process.stderr.write(activation(destination, target) + '\n');
    return;
  }
  if (command === 'doctor') {
    const report = doctor(shell);
    process.stdout.write(report.text);
    if (!report.ok) process.exitCode = 1;
    return;
  }
  if (command === 'styles') {
    process.stdout.write(`ENGINE       ROWS  ONE-LINE DESIGNS\n  auto         1     Mix all eligible families\n${engineGuide()}\n`);
    process.stdout.write('\nCOLOR GENERATION\n  generated      Continuous, coherent color relationships (default)\n');
    process.stdout.write('\nPALETTES\n');
    for (const [name, data] of Object.entries(palettes)) process.stdout.write(`  ${name.padEnd(14)} ${data.description}\n`);
    process.stdout.write(`\nMATERIALS\n  ${Object.keys(materials).join(', ')}\n\nALPHABETS\n  ${Object.keys(alphabets).join(', ')}\n`);
    return;
  }
  if (!['preview', 'gallery', 'fit', 'bench', 'explore', 'export', 'inspect', 'mutate'].includes(command)) throw new Error(`Unknown command: ${command}. See --help.`);
  if (values.json && !['fit', 'bench'].includes(command)) throw new Error('--json is available for fit and bench.');
  if (values.iterations !== undefined && command !== 'bench') throw new Error('--iterations is available for bench.');
  if (values.cwd !== undefined && !['preview', 'gallery', 'fit', 'bench'].includes(command)) throw new Error('--cwd is available for preview, gallery, fit and bench.');
  if (values.out && !['export', 'inspect', 'mutate', 'explore'].includes(command)) throw new Error('--out is available for export, inspect, mutate, and explore.');
  if (values.favorites && command !== 'explore') throw new Error('--favorites is available for explore.');
  if (values.program && command !== 'inspect') throw new Error('--program is available for inspect.');
  if (values.scope && command !== 'mutate') throw new Error('--scope is available for mutate.');
  if (setup && existsSync(destination) && !values.force) {
    const target = targetArgs(resolve(destination), notice);
    throw new Error(`${destination} already exists. Use promptly edit${target} to reopen it.`);
  }
  const editing = edit ? opened ?? openPrompt(destination, notice) : undefined;
  if (editing && editing.shell !== shell) throw new Error('The saved prompt and target shell differ. Use promptly export --from FILE --out COPY to convert it.');
  const replacing = writing && values.force && destination && existsSync(destination);
  const expected = editing?.original ?? (replacing ? snapshot(destination) : undefined);
  const input = values.from ?? ((edit || setup) && expected ? destination : undefined);
  const base = input ? readDesign(input, expected) : {};
  const options = { ...base };
  // A saved recipe is exact by default. An edit that explicitly requires a
  // newer format opts into the current renderer, preserving the saved controls.
  if (base.version < 9 && (values.short || values['no-user'] || values['path-depth'] !== undefined ||
    values.widgets !== undefined || values.clock || values.git || values.duration || values.background === 'light')) {
    options.version = LATEST;
  }
  if (base.version >= 7 && values.seed !== undefined && values.seed !== base.seed) {
    // Resolved component seeds make saved pin state replayable, but an explicit
    // new master seed asks for new geometry rather than a renamed old recipe.
    for (const key of ['artSeed', 'layoutSeed', 'roleSeed', 'motifSeed', 'interactionSeed', 'fragmentSeeds', 'ornamentSeed']) delete options[key];
  }
  if (values.engine !== undefined && values.engine !== base.engine) {
    if (engines[values.engine]?.since > base.version) options.version = LATEST;
    delete options.fragmentSeeds;
    if (values.engine === 'network') for (const key of ['spread', 'fragments', 'connectivity']) delete options[key];
  }
  const explorerOptions = {};
  if (values.status !== undefined && !['preview', 'gallery', 'fit'].includes(command)) throw new Error('--status is available for preview, gallery and fit.');
  if (values.widgets !== undefined || values.clock || values.git || values.duration || values.stash) {
    const widgets = widgetList(values.widgets ?? base.widgets);
    for (const name of ['git', 'duration', 'stash', 'clock']) if (values[name] && !widgets.includes(name)) widgets.push(name);
    if (base.version && widgets.some((name) => !widgetsFor(base.version).includes(name))) options.version = LATEST;
    options.widgets = explorerOptions.widgets = widgetList(widgets);
  }
  if (values.short) {
    options.user = explorerOptions.user = false;
    options.pathDepth = explorerOptions.pathDepth = 1;
  }
  if (values['path-depth'] !== undefined) options.pathDepth = explorerOptions.pathDepth = integer(values['path-depth'], 0, 0, 64, 'Path depth');
  if (values['no-user']) options.user = explorerOptions.user = false;
  else if (!values.short && values.info && base.version >= 9) options.user = explorerOptions.user = true;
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
  const renderOptions = { shell, width, color: color && !values.json, cwd: values.cwd, status: integer(values.status, 0, 0, 255, 'Status') };
  if (shell === 'bash' && !['inspect', 'mutate'].includes(command) && (design.version < 9 || design.height !== 1)) throw new Error('Bash requires a one-row design from recipe version 9 or later. Use --height 1 or --shell zsh.');

  if (command === 'fit' || command === 'bench') {
    const report = command === 'fit'
      ? fit(design, values.width === undefined ? [40, 60, 80, 120] : [width], renderOptions)
      : bench(design, { ...renderOptions, iterations: integer(values.iterations, 1000, 20, 10000, 'Iterations') });
    process.stdout.write(values.json ? JSON.stringify(report, null, 2) + '\n' : command === 'fit' ? fitText(report) : benchText(report));
  } else if (command === 'explore') {
    const { runExplorer } = await import('../src/explorer.js');
    // Interactive use saves to a visible path. A pipe or redirection always
    // gets just the source, even when the picker itself runs on stderr.
    const out = destination || (process.stdout.isTTY ? availablePrompt(shell) : undefined);
    const result = await runExplorer({ design, shell, options: explorerOptions, favoritesFile: values.favorites, out, expected, color });
    if (result.source) process.stdout.write(result.source);
    if (result.path) {
      process.stderr.write(saveNotice(result, notice) + activation(result.path, shell) + '\n');
      if (setup) {
        const target = shell === 'bash' ? '~/.bashrc or your Bash login profile' : '~/.zshrc';
        process.stderr.write(`To keep it, add the source line to ${target}. Your startup files are unchanged.\n`);
      }
    }
    if (result.exitCode) process.exitCode = result.exitCode;
  } else if (command === 'export') {
    const source = compileFor(design, shell);
    if (values.out) {
      try { process.stderr.write(saveNotice(savePrompt(values.out, source, { expected }), notice)); }
      catch (error) {
        if (error.code !== 'EEXIST') throw error;
        throw new Error(`${values.out} already exists. Choose another --out path or use --force to replace it.`);
      }
      if (interactive) process.stderr.write(activation(values.out, shell) + '\n');
    } else process.stdout.write(source);
  } else if (command === 'inspect' || command === 'mutate') {
    const result = command === 'mutate' ? mutateDesign(design, values.variation ?? randomSeed(), values.scope ?? 'all') : design;
    const json = JSON.stringify(values.program ? { recipe: recipe(result), ...result.program, quality: quality(result) } : recipe(result), null, 2) + '\n';
    if (values.out) saveJson(values.out, json, values.force);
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
    const frames = previewBatch(specimens.map((design) => ({ design, ...renderOptions })), { cwd: values.cwd, shell });
    for (const [i, specimen] of specimens.entries()) {
      const number = String(i + 1).padStart(2, '0');
      const caption = `${number}   ${specimen.engine.padEnd(10)}  --seed ${JSON.stringify(specimen.seed)}`;
      process.stdout.write(`\n${faint(caption)}\n`);
      process.stdout.write(frames[i].text);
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
  process.stderr.write(`promptly: ${printable(error.message)}\n`);
  process.exitCode = 1;
}
