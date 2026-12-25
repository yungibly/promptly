import { spawnSync } from 'node:child_process';
import { createDesign } from './design.js';
import { compile } from './compile.js';

export function doctor() {
  const design = createDesign({ seed: 'diagnostic', engine: 'prompt', glyphs: 'ascii', info: false, label: 'promptly' });
  // Check native expansion and cleanup in a disposable shell. No user rc
  // files, external programs, temporary prompts or configuration writes.
  const input = `print -r -- "$ZSH_VERSION"
COLUMNS=80
${compile(design)}
PATH=/nonexistent
false
print -rP -- "$PROMPT $RPROMPT"
promptly_off
`;
  const result = spawnSync('zsh', ['-f'], { input, encoding: 'utf8', timeout: 5000 });
  const [version, line] = (result.stdout || '').split('\n');
  const [major, minor] = version.split('.').map(Number);
  const supported = major > 5 || major === 5 && minor >= 8;
  const ok = supported && result.status === 0 && line?.includes('promptly') && line.includes('exit 1');
  const locale = process.env.LC_ALL || process.env.LC_CTYPE || process.env.LANG || '';
  const utf = /utf-?8/i.test(locale);
  const color = process.env.NO_COLOR !== undefined ? 'Plain previews (NO_COLOR is set)'
    : /^(truecolor|24bit)$/i.test(process.env.COLORTERM || '') ? 'Truecolor advertised'
    : 'Truecolor unconfirmed. Use --no-color for plain previews.';
  const shell = result.error?.code === 'ENOENT' ? 'Missing. Install zsh 5.8 or later and put it on PATH.'
    : !supported ? 'Please use zsh 5.8 or later.'
    : ok ? `${version}  Native preview, failure feedback and undo passed`
    : 'Could not expand a test prompt. Try zsh -f from your terminal.';
  return { ok, text: [
    'Promptly checks', '',
    '  zsh       ' + shell,
    '  Text      ' + (utf ? 'UTF-8 locale' : 'UTF-8 unconfirmed. Try --glyphs ascii.'),
    '  Color     ' + color,
    '  Picker    ' + (process.stdin.isTTY && process.stderr.isTTY ? 'Interactive terminal available' : 'Use promptly explore in an interactive terminal.'),
    '', ok ? `Try  promptly preview --clock --status 1${utf ? '' : ' --glyphs ascii'}` : 'Shell code generation is still available with promptly export.', '',
  ].join('\n') };
}
