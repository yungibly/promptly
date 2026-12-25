import { stripVTControlCharacters } from 'node:util';
import { resolve } from 'node:path';
import { compile, quoteZsh } from './compile.js';
import { compileFor, runShell } from './shell.js';

// Native width, including combining marks and wide directories. Append a
// zero-width digit per occupied cell. Only the preview process sees the ruler.
const ruler = (size) => Array.from({ length: size }, (_, i) => `%${size - i}(l.%{1%}.)`).join('');
const short = ruler(96), long = ruler(384);
const measure = (side, status, scale = 'ruler') => `
() { return ${status} }
print -rnP -- "$${side}%{\x1e%}$${scale}"
print -rn -- $'\\0'
`;

function unpack(half) {
  const boundary = half.lastIndexOf('\x1e');
  if (boundary < 0) throw new Error('zsh returned an incomplete preview.');
  return { text: half.slice(0, boundary), cells: half.length - boundary - 1 };
}

// Keep the prompt loaded when moving between picker examples. Only
// change directory when necessary. Let the export refresh live context.
function locations(cwd, bash) {
  let current = resolve(cwd ?? '.');
  return (request, redraw) => {
    const next = resolve(request.cwd ?? cwd ?? '.');
    if (next === current) return '';
    current = next;
    return `builtin cd ${bash ? '' : '-q '}-- ${quoteZsh(next)} || exit 1\n` +
      (redraw && !bash ? 'if (( ${+functions[_promptly_update]} )); then _promptly_update; fi\n' : '');
  };
}

// Bash has no right prompt. The export budgets and counts the complete
// prompt before handing it to Readline, including any inline widgets.
function bashBatch(requests, cwd) {
  let input = 'set -e\n{\n', active;
  const move = locations(cwd, true);
  for (const request of requests) {
    const { design, width = 100, status = 0 } = request;
    input += `COLUMNS=${width}\n` + move(request, design === active);
    if (design !== active) {
      if (active) input += 'promptly_off\n';
      input += compileFor(design, 'bash');
      active = design;
    }
    input += `\n_promptly_update ${status}\nprintf '%s\\0%s\\0' "$_promptly_cursor" "\${PS1@P}"\n`;
  }
  const result = runShell('bash', input + '}\n', { cwd });
  if (result.error) throw new Error(`Could not run bash: ${result.error.message}`);
  if (result.status || result.stderr) throw new Error(`Bash render failed: ${result.stderr.trim() || result.status}`);
  const parts = result.stdout.split('\0');
  if (parts.length !== requests.length * 2 + 1) throw new Error('Unexpected output from Bash preview.');
  return requests.map(({ command = '', color = true }, i) => {
    const cursor = Number(parts[2 * i]), line = parts[2 * i + 1] + command;
    return { text: (color ? line : stripVTControlCharacters(line)) + '\n', cursor, right: 0 };
  });
}

// One clean shell for a whole set of comparisons. A single compound command
// prevents the interactive hooks from timing the preview script itself.
// Shell literals, generated exports and validated numbers only.
export function previewBatch(requests, { cwd, shell = 'zsh' } = {}) {
  if (!requests.length) return [];
  for (const { width = 100, status = 0 } of requests) {
    if (!Number.isInteger(width) || width < 10 || width > 1000) throw new Error('Width must be an integer from 10 to 1000.');
    if (!Number.isInteger(status) || status < 0 || status > 255) throw new Error('Status must be an integer from 0 to 255.');
  }
  if (shell === 'bash') return bashBatch(requests, cwd);
  const move = locations(cwd, false);
  // A large widget list can exceed the width of the entire art canvas.
  // Keep the common case short, including batches with mixed widget counts.
  const large = ({ design, width = 100, leftOnly }) => !leftOnly && width > 96 && design?.widgets?.length >= 5;
  let input = `ruler=${quoteZsh(short)}\n`;
  if (requests.some(large)) input += `wide=${quoteZsh(long)}\n`;
  input += '{\n';
  let active;
  const typed = new Map();
  for (const request of requests) {
    const { design, width = 100, status = 0, leftOnly, command = '' } = request;
    input += `COLUMNS=${width}\n` + move(request, design === active);
    if (design !== active) {
      if (active) input += 'promptly_off\n';
      input += compile(design);
      active = design;
    }
    input += measure('PROMPT', status);
    if (leftOnly || (design.version >= 9 && (width < 48 ||
        design.widgets.every((key) => key === 'jobs' || key === 'status' && status === 0)))) {
      input += "print -rn -- $'\\x1e\\0'\n";
    } else {
      input += measure('RPROMPT', status, large(request) ? 'wide' : 'ruler');
      if (/[^\x20-\x7e]/.test(command)) typed.set(command, typed.size);
    }
  }
  // Sample commands are display text. Ask zsh for the cell width of wide
  // and combining characters with substitution disabled and literal % signs.
  if (typed.size) {
    input += `unsetopt promptsubst promptbang\ntape=${quoteZsh(ruler(1000))}\n`;
    for (const command of typed.keys()) {
      input += `print -rnP -- ${quoteZsh(command.replaceAll('%', '%%'))}"%{\x1e%}$tape"\nprint -rn -- $'\\0'\n`;
    }
  }
  const result = runShell('zsh', input + '}\n', { cwd });
  if (result.error) throw new Error(`Could not run zsh: ${result.error.message}`);
  if (result.status !== 0 || result.stderr) throw new Error(`zsh render failed: ${result.stderr.trim() || result.status}`);
  const halves = result.stdout.split('\0');
  if (halves.length !== requests.length * 2 + typed.size + 1) throw new Error('Unexpected output from zsh preview.');
  let offset = requests.length * 2;
  for (const command of typed.keys()) typed.set(command, unpack(halves[offset++]).cells);
  return requests.map(({ width = 100, command = '', color = true, leftOnly = false }, i) => {
    const left = unpack(halves[i * 2]), right = unpack(halves[i * 2 + 1]);
    const available = width - 1 - left.cells - (typed.get(command) ?? command.length) - right.cells;
    const visible = !leftOnly && right.cells > 0 && available > 0;
    let rendered = left.text + command;
    if (visible) rendered += ' '.repeat(available) + right.text + '\x1b[0m';
    return { text: (color ? rendered : stripVTControlCharacters(rendered)) + '\n', cursor: left.cells, right: visible ? right.cells : 0 };
  });
}

export function previewFrame(design, options = {}) {
  return previewBatch([{ ...options, design }], { cwd: options.cwd, shell: options.shell })[0];
}
export const preview = (design, options) => previewFrame(design, options).text;
