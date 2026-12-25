import { createDesign } from './design.js';
import { compileFor, runShell } from './shell.js';

export function doctor(target = 'zsh') {
  const bash = target === 'bash', minimum = bash ? '5.1' : '5.8';
  const design = createDesign({ seed: 'diagnostic', engine: 'prompt', glyphs: 'ascii', info: false, label: 'promptly' });
  const program = compileFor(design, target);
  // Exercise the actual export and undo in an isolated shell.
  const input = bash ? `printf '%s\\n' "$BASH_VERSION"
COLUMNS=120
PS1='before'
${program}
PATH=/nonexistent
_promptly_update 1
printf '%s\\n' "\${PS1@P}"
promptly_off
[[ $PS1 == before ]]
` : `print -r -- "$ZSH_VERSION"
COLUMNS=80
PROMPT='before'
${program}
PATH=/nonexistent
false
print -rP -- "$PROMPT $RPROMPT"
promptly_off
[[ $PROMPT == before ]]
`;
  const result = runShell(target, input, { timeout: 5000 });
  const [version, line] = (result.stdout || '').split('\n');
  const [major, minor] = version.split('.').map(Number);
  const supported = major > 5 || major === 5 && minor >= (bash ? 1 : 8);
  const ok = supported && result.status === 0 && !result.stderr && line?.includes('promptly') && line.includes('exit 1');
  const locale = process.env.LC_ALL || process.env.LC_CTYPE || process.env.LANG || '';
  const utf = /utf-?8/i.test(locale);
  const color = process.env.NO_COLOR !== undefined ? 'Plain previews (NO_COLOR is set)'
    : /^(truecolor|24bit)$/i.test(process.env.COLORTERM || '') ? 'Truecolor advertised'
    : 'Truecolor unconfirmed. Use --no-color for plain previews.';
  const shell = result.error?.code === 'ENOENT' ? `Missing. Install ${target} ${minimum} or later and put it on PATH.`
    : !supported ? `Please use ${target} ${minimum} or later.`
    : ok ? `${version}  Native preview, failure feedback and undo passed`
    : `Could not expand a test prompt. Try ${bash ? 'bash --noprofile --norc' : 'zsh -f'} from your terminal.`;
  return { ok, text: [
    'Promptly checks', '',
    '  ' + target.padEnd(10) + shell,
    '  Text      ' + (utf ? 'UTF-8 locale' : 'UTF-8 unconfirmed. Try --glyphs ascii.'),
    '  Color     ' + color,
    '  Picker    ' + (process.stdin.isTTY && process.stderr.isTTY ? 'Interactive terminal available' : 'Use promptly explore in an interactive terminal.'),
    '', ok ? `Try  promptly preview${bash ? ' --shell bash' : ''} --clock --status 1${utf ? '' : ' --glyphs ascii'}` : 'Shell code generation is still available with promptly export.', '',
  ].join('\n') };
}
