import { compileFor, runShell } from './shell.js';
import { previewBatch } from './preview.js';

// ZLE keeps one column free and clears RPROMPT as soon as it is in the
// way. Show both the space until that happens and the entire input budget.
export function fit(design, widths, { color = true, status = 0, cwd, shell } = {}) {
  const frames = previewBatch(widths.map((width) => ({ design, width, color, status })), { cwd, shell });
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
export function bench(design, { width = 80, cwd, iterations = 1000, shell = 'zsh' } = {}) {
  if (!Number.isInteger(iterations) || iterations < 20 || iterations > 10000) throw new Error('Iterations must be an integer from 20 to 10000.');
  if (!Number.isInteger(width) || width < 10 || width > 1000) throw new Error('Width must be an integer from 10 to 1000.');
  const code = compileFor(design, shell);
  const hooks = ['_promptly_start', '_promptly_update'].filter((name) => code.includes(`\n${name}() {`));
  const batches = Array.from({ length: 5 }, (_, i) => '_measure_promptly ' + Math.floor((iterations + i) / 5)).join('\n  ');
  const input = shell === 'bash' ? `{
  COLUMNS=${width}
  PATH=/no-external-runtime
  ${code}
  _measure_promptly() {
    local since=$EPOCHREALTIME i end
    for (( i = 0; i < $1; i++ )); do
      ${design.widgets.includes('duration') ? ': "${PS0@P}"' : ''}
      true
      _promptly_update
      printf '%s' "\${PS1@P}"
    done >/dev/null
    end=$EPOCHREALTIME
    printf '%s\\n' "$(( \${end//[!0-9]/} - \${since//[!0-9]/} ))"
  }
  _measure_promptly 10 >/dev/null
  ${batches}
  promptly_off
}
` : `{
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
  ${batches}
  promptly_off
}
`;
  const result = runShell(shell, input, { cwd, timeout: 30000 });
  if (result.error) throw new Error(`Could not run ${shell}: ${result.error.message}`);
  const samples = result.stdout.trim().split('\n').map((value, i) => Number(value) / (shell === 'bash' ? Math.floor((iterations + i) / 5) : 1));
  if (result.status || result.stderr || samples.length !== 5 || samples.some((s) => !Number.isFinite(s) || s < 0)) {
    throw new Error(`Could not time prompt expansion. ${result.stderr.trim() || 'Run promptly doctor --shell ' + shell + '.'}`);
  }
  return { shell, iterations, columns: width, bytes: Buffer.byteLength(code), widgets: design.widgets ?? [],
    medianUs: Number([...samples].sort((a, b) => a - b)[2].toFixed(2)), batchesUs: samples.map((n) => Number(n.toFixed(2))) };
}

export function benchText(report) {
  return [
    `${report.medianUs} µs per prompt   ${report.iterations} expansions   ${report.columns} columns   ${report.shell}`,
    `${report.bytes} bytes   ${report.widgets.join(', ') || 'No widgets'}`,
    'Median of five warm batches including widget hooks. Excludes shell startup and terminal drawing.', '',
  ].join('\n');
}
