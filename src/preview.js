import { spawnSync } from 'node:child_process';
import { stripVTControlCharacters } from 'node:util';
import { compile } from './compile.js';

// zsh knows the terminal-cell width of live values, including combining marks
// and wide directories. Append one digit for every column already occupied.
// Keep digits zero-width to avoid changing the measurement or wrapping it.
const ruler = Array.from({ length: 96 }, (_, i) => `%${96 - i}(l.%{1%}.)`).join('');

export function previewFrame(design, { width = 100, color = true, command = '', cwd, status = 0 } = {}) {
  if (!Number.isInteger(width) || width < 10 || width > 1000) throw new Error('Width must be an integer from 10 to 1000.');
  if (!Number.isInteger(status) || status < 0 || status > 255) throw new Error('Status must be an integer from 0 to 255.');
  // Render both halves through the export, restoring the simulated status
  // before each print. The ruler is confined to this preview process.
  const source = compile(design) + `
() { return ${status} }
print -rnP -- "$PROMPT%{\x1e%}${ruler}"
print -rn -- $'\\x1e'
() { return ${status} }
print -rnP -- "$RPROMPT%{\x1e%}${ruler}"
`;
  const result = spawnSync('zsh', ['-f'], {
    input: `COLUMNS=${width}\n${source}`,
    encoding: 'utf8',
    cwd,
    maxBuffer: 8 * 1024 * 1024,
    timeout: 10000,
    env: { ...process.env, TERM: 'xterm-256color', COLORTERM: 'truecolor' },
  });
  if (result.error) throw new Error(`Could not run zsh: ${result.error.message}`);
  if (result.status !== 0 || result.stderr) throw new Error(`zsh render failed: ${result.stderr.trim() || result.status}`);
  const [left, measure, right, rightMeasure] = result.stdout.split('\x1e');
  const cursor = measure.length;
  const available = width - 1 - cursor - command.length - rightMeasure.length;
  let rendered = left + command;
  if (rightMeasure && available > 0) rendered += ' '.repeat(available) + right + '\x1b[0m';
  return { text: (color ? rendered : stripVTControlCharacters(rendered)) + '\n', cursor };
}

export const preview = (design, options) => previewFrame(design, options).text;
