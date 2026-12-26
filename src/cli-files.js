import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';
import { fromRecipe, recipe } from './design.js';
import { quoteZsh } from './compile.js';
import { snapshot } from './prompt-files.js';

// Read just the embedded JSON, even for a shell file. Never source a file
// supplied to --from or parse the compiler's zsh expressions as input.
export function readDesign(file, expected) {
  const source = expected?.path === resolve(file) ? expected.text : readFileSync(file, 'utf8');
  const text = source.trimStart();
  const value = text.startsWith('#')
    ? text.match(/^# Recipe: (.+)$/m)?.[1]
    : text;
  if (!value) throw new Error('Expected a JSON recipe or a Promptly export with a # Recipe line.');
  let parsed;
  try { parsed = JSON.parse(value); }
  catch { throw new Error('Could not read the recipe. Use JSON from promptly inspect or a Promptly .zsh or .bash export.'); }
  return recipe(fromRecipe(parsed?.recipe ?? parsed));
}

export function exportShell(source) {
  return /^# Promptly \/ standalone generative (Bash|zsh) prompt\r?\n# Recipe: /.exec(source)?.[1].toLowerCase();
}

// Unlike --from, edit replaces the original. Require a standalone export,
// and use the same snapshot for reading the recipe and checking for changes.
export function openPrompt(file, { installed, shell: requested } = {}) {
  let original;
  try { original = snapshot(file); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const target = requested ? ` --shell ${requested}` : '';
    const hint = installed ? `Run promptly setup${target} first or use promptly edit FILE.` : 'Check the path to the saved export.';
    throw new Error(`No prompt found at ${file}. ${hint}`);
  }
  const shell = exportShell(original.text);
  if (!shell) throw new Error('Edit needs a Promptly .zsh or .bash export. For a JSON recipe, use promptly explore --from FILE.');
  return { original, shell };
}

export function setupFile(shell = 'zsh') {
  const configured = process.env.XDG_CONFIG_HOME;
  return join(configured && isAbsolute(configured) ? configured : join(homedir(), '.config'), 'promptly', 'prompt.' + shell);
}

// Still use exclusive creation at save time in case the path has since
// appeared. Only a filename the user explicitly chose can be overwritten.
export function availablePrompt(shell = 'zsh') {
  let name = 'prompt.' + shell;
  for (let i = 2; existsSync(name); i++) name = `prompt-${i}.${shell}`;
  return name;
}

export const printable = (text) => text.replace(/[\x00-\x1f\x7f-\x9f]/g, '?');

export function targetArgs(path, { installed, shell }) {
  if (installed) return shell ? ` --shell ${shell}` : '';
  return path === printable(path) ? ` ${quoteZsh(path)}` : ' FILE';
}

export function activation(file, shell = 'zsh') {
  const path = resolve(file);
  if (path !== printable(path)) return `Use source with the saved file to activate it in ${shell}.`;
  return `Run in ${shell}\n  source ${quoteZsh(path)}\nUse promptly_off to disable it in this session.`;
}

export function saveNotice({ path, backup, unchanged }, options = {}) {
  const { restored, interactive } = options;
  const action = unchanged ? 'Unchanged' : restored ? 'Restored' : 'Saved';
  const lines = [`${action} ${printable(path)}`];
  const target = targetArgs(path, options);
  if (backup) {
    lines.push(`Backup ${printable(backup)}`);
    lines.push(`${restored ? 'Swap back' : 'Revert the file'} with promptly restore${target}`);
  } else if (interactive && !restored) lines.push(`Edit later with promptly edit${target}`);
  return lines.join('\n') + '\n';
}
