import { spawnSync } from 'node:child_process';
import { compile } from './compile.js';
import { previewBatch } from './preview.js';

// ZLE keeps one column free and clears RPROMPT as soon as it is in the
// way. Show both the space until that happens and the entire input budget.
export function fit(design, widths, { color = true, status = 0, cwd } = {}) {
  const frames = previewBatch(widths.map((width) => ({ design, width, color, status })), { cwd });
  return frames.map(({ text, cursor, right }, i) => {
    const columns = widths[i], input = Math.max(0, columns - cursor - 1);
    return { columns, left: cursor, right, input, beforeHide: right ? Math.max(0, input - right - 1) : input, text };
  });
}

export function fitText(frames) {
  return frames.map(({ columns, input, beforeHide, right, text }) =>
    `${columns} columns   ${input} for input` + (right ? `   ${beforeHide} before right side clears` : '') + '\n' + text
  ).join('\n');
}

// Time the installed work in one disposable shell. The warm-up, startup,
// compiler and file I/O of sourcing the export are outside the measurement.
// The only file reads inside a batch are the widgets the user selected.
export function bench(design, { width = 80, cwd, iterations = 1000 } = {}) {
  if (!Number.isInteger(iterations) || iterations < 20 || iterations > 10000) throw new Error('Iterations must be an integer from 20 to 10000.');
  if (!Number.isInteger(width) || width < 10 || width > 1000) throw new Error('Width must be an integer from 10 to 1000.');
  const code = compile(design);
  const hooks = ['_promptly_start', '_promptly_update'].filter((name) => code.includes(`\n${name}() {`));
  const input = `{
  zmodload zsh/datetime || exit 1
  COLUMNS=${width}
  PATH=/no-external-runtime
  ${code}
  _measure_promptly() {
    local -F since
    local -i times=$1
    since=$EPOCHREALTIME
    repeat $times; do
      ${hooks.join('\n      ')}
      true
      print -rnP -- "$PROMPT$RPROMPT"
    done >/dev/null
    print -r -- $(( (EPOCHREALTIME - since) * 1000000 / times ))
  }
  _measure_promptly 10 >/dev/null
  ${Array.from({ length: 5 }, (_, i) => '_measure_promptly ' + Math.floor((iterations + i) / 5)).join('\n  ')}
  promptly_off
}
`;
  const result = spawnSync('zsh', ['-f'], {
    input, cwd, encoding: 'utf8', timeout: 30000,
    env: { ...process.env, TERM: 'xterm-256color', COLORTERM: 'truecolor', LC_NUMERIC: 'C' },
  });
  if (result.error) throw new Error(`Could not run zsh: ${result.error.message}`);
  const samples = result.stdout.trim().split('\n').map(Number);
  if (result.status || result.stderr || samples.length !== 5 || samples.some((s) => !Number.isFinite(s) || s < 0)) {
    throw new Error(`Could not time prompt expansion. ${result.stderr.trim() || 'Check that zsh/datetime is available.'}`);
  }
  return { iterations, columns: width, bytes: Buffer.byteLength(code), widgets: design.widgets ?? [],
    medianUs: Number([...samples].sort((a, b) => a - b)[2].toFixed(2)), batchesUs: samples.map((n) => Number(n.toFixed(2))) };
}

export function benchText(report) {
  return [
    `${report.medianUs} µs per prompt   ${report.iterations} expansions   ${report.columns} columns`,
    `${report.bytes} bytes   ${report.widgets.join(', ') || 'No widgets'}`,
    'Median of five warm batches including widget hooks. Excludes shell startup and terminal drawing.', '',
  ].join('\n');
}
