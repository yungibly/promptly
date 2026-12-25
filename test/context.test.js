import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { stripVTControlCharacters } from 'node:util';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createDesign } from '../src/design.js';
import { compile } from '../src/compile.js';

function tree(t) {
  const root = mkdtempSync(join(tmpdir(), 'promptly context '));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'project/.git'), { recursive: true });
  mkdirSync(join(root, 'project/deep/path'), { recursive: true });
  writeFileSync(join(root, 'project/.git/HEAD'), 'ref: refs/heads/main\n');
  return root;
}

function run(cwd, input) {
  const script = `COLUMNS=120
PATH=/no-external-runtime
unset SSH_TTY SSH_CONNECTION SSH_CLIENT VIRTUAL_ENV CONDA_DEFAULT_ENV
PROMPT='old left' RPROMPT='old right'
${input}
`;
  const result = spawnSync('zsh', ['-f', '-c', script], { cwd, encoding: 'utf8', timeout: 5000 });
  assert.ifError(result.error);
  assert.equal(result.stderr, '');
  assert.equal(result.status, 0);
  return stripVTControlCharacters(result.stdout).trimEnd().split('\n').map((line) => line.trim());
}

const source = (widgets, version = 10) => compile(createDesign({ version, seed: 'context', widgets }));
const right = 'print -rP -- "$RPROMPT"';

test('developer context tracks checkouts, time, Python and exit codes with only zsh builtins', (t) => {
  const root = tree(t);
  const program = source('dev');
  const lines = run(root, `
precmd_functions=(existing) preexec_functions=(before)
cd project/deep/path
${program}
${program}
print -r -- "$precmd_functions/$preexec_functions"
VIRTUAL_ENV='/env/research/'
_promptly_start
(( _promptly_started -= 3 ))
_promptly_update
false
${right}
unset VIRTUAL_ENV
CONDA_DEFAULT_ENV=analysis
_promptly_update
${right}
_promptly_start
(( _promptly_started -= 63 ))
_promptly_update
${right}
cd ../../..
unset CONDA_DEFAULT_ENV
_promptly_update
print -rP -- "cleared:$RPROMPT"
promptly_off
print -r -- "$precmd_functions/$preexec_functions/$PROMPT/$RPROMPT"
print -r -- "hooks:\${+functions[_promptly_update]}:\${+functions[_promptly_start]}:\${+functions[_promptly_detach]}"
`);
  assert.deepEqual(lines, [
    'existing _promptly_update/before _promptly_start',
    'exit 1  git main  3s  py research',
    'git main  py analysis',
    'git main  1m3s  py analysis',
    'cleared:',
    'existing/before/old left/old right',
    'hooks:0:0:0',
  ]);
});

test('Git shows linked worktrees and detached HEADs and ignores invalid data', (t) => {
  const root = tree(t);
  mkdirSync(join(root, 'linked'));
  const link = join(root, 'linked/.git'), head = join(root, 'project/.git/HEAD');
  for (const gitdir of ['../project/.git', join(root, 'project/.git')]) {
    writeFileSync(link, `gitdir: ${gitdir}\n`);
    const branch = () => run(join(root, 'linked'), source('git') + right);
    for (const length of [40, 64]) {
      writeFileSync(head, 'a'.repeat(length) + '\n');
      assert.deepEqual(branch(), ['git @aaaaaaa']);
    }
    writeFileSync(head, 'ref: refs/heads/a-long-prefix/feature\n');
    assert.deepEqual(branch(), ['git feature']);
    writeFileSync(head, 'ref: refs/heads/bad\x1b[0m\n');
    assert.deepEqual(branch(), ['']);
  }
});

test('context values stay literal through shell substitution and percent expansion', (t) => {
  const root = tree(t);
  writeFileSync(join(root, 'project/.git/HEAD'), 'ref: refs/heads/$(echo hi)%n\n');
  const lines = run(join(root, 'project'), `
VIRTUAL_ENV='/env/$(echo ok)%F'
${source('git,venv')}
${right}
`);
  assert.deepEqual(lines, ['git $(echo hi)%n  py $(echo ok)%F']);
});

test('remote preset checks SSH at source time, and includes a privilege indicator', (t) => {
  const program = source('remote');
  assert.doesNotMatch(program, /pre(?:cmd|exec)_functions/);
  const [local, remote, privileged] = run(tree(t), `
${program}
print -rP -- "local:$RPROMPT"
SSH_TTY=/dev/pts/1
${program}
print -rP -- "ssh:$RPROMPT"
print -rP -- "%(!.yes.no)"
`);
  assert.doesNotMatch(local, /ssh /);
  assert.match(remote, /^ssh: +ssh \S+/);
  assert.equal(remote.includes('root'), privileged === 'yes');
});

test('context yields to a native or older prompt and limits secondary details on narrow screens', (t) => {
  const root = tree(t);
  for (const version of [9, 10]) {
    const native = source('status,jobs,clock', version);
    assert.doesNotMatch(native, /pre(?:cmd|exec)_functions/);
    const lines = run(join(root, 'project'), `
VIRTUAL_ENV='/env/example'
${source('dev')}
COLUMNS=62
${right}
COLUMNS=49
false
${right}
COLUMNS=40
false
print -rP -- "narrow:$RPROMPT"
${native}
(( \${+functions[_promptly_update]} )) && _promptly_update
print -r -- "hooks:$precmd_functions/$preexec_functions"
`);
    assert.deepEqual(lines, ['git main', 'exit 1', 'narrow:', 'hooks:/']);
  }
});

test('context is included selectively and template markers in seeds are ordinary text', () => {
  assert.doesNotMatch(source('venv'), /preexec_functions|\.git|zmodload/);
  assert.doesNotMatch(source('duration'), /VIRTUAL_ENV|\.git/);
  assert.doesNotMatch(source('git'), /VIRTUAL_ENV|preexec_functions/);
  const code = compile(createDesign({ seed: '@@CONTEXT@@', widgets: 'dev', glyphs: 'ascii' }));
  assert.match(code, /"seed":"@@CONTEXT@@"/);
  assert.doesNotMatch(code, /[^\x00-\x7f]/);
});

test('a single live widget yields to an older export with the same right-side selector', (t) => {
  const lines = run(tree(t), `
unset RPROMPT
setopt nounset
${source('venv')}
VIRTUAL_ENV=example
${source('status,clock', 9)}
_promptly_update
false
${right}
print -r -- "hooks:$precmd_functions"
`);
  assert.match(lines[0], /^exit 1  \d\d:\d\d$/);
  assert.equal(lines[1], 'hooks:');
});
