import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';
import { fromRecipe, recipe } from './design.js';
import { quoteZsh } from './compile.js';

// Read just the embedded JSON, even for a shell file. Never source a file
// supplied to --from or parse the compiler's zsh expressions as input.
export function readDesign(file) {
  const text = readFileSync(file, 'utf8').trimStart();
  const value = text.startsWith('#')
    ? text.match(/^# Recipe: (.+)$/m)?.[1]
    : text;
  if (!value) throw new Error('Expected a JSON recipe or a Promptly export with a # Recipe line.');
  let parsed;
  try { parsed = JSON.parse(value); }
  catch { throw new Error('Could not read the recipe. Use JSON from promptly inspect or a Promptly .zsh or .bash export.'); }
  return recipe(fromRecipe(parsed?.recipe ?? parsed));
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

export function activation(file, shell = 'zsh') {
  const path = resolve(file);
  if (/[\x00-\x1f\x7f]/.test(path)) return `Use source with the saved file to activate it in ${shell}.`;
  return `Run in ${shell}\n  source ${quoteZsh(path)}\nUndo in that shell with promptly_off.`;
}
