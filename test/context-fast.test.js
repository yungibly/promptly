import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { compile } from '../src/compile.js';
import { createDesign } from '../src/design.js';

const source = (widgets) => compile(createDesign({ version: 11, seed: 'context-fast', widgets }));
const show = 'print -rP -- "$RPROMPT"';
const refresh = `_promptly_update; ${show}`;
const entry = `${'0'.repeat(40)} ${'a'.repeat(40)} Dev <dev@example.com> 1710000000 +0000\tWIP on main: %F $(print bad)\n`;

function checkout(t, files, links = {}) {
  const cwd = mkdtempSync(join(tmpdir(), 'promptly git '));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  for (const [path, contents] of Object.entries({ '.git/HEAD': 'ref: refs/heads/main\n', ...files })) {
    mkdirSync(dirname(join(cwd, path)), { recursive: true });
    writeFileSync(join(cwd, path), contents);
  }
  for (const [path, target] of Object.entries(links)) {
    mkdirSync(dirname(join(cwd, path)), { recursive: true });
    symlinkSync(target, join(cwd, path));
  }
  return (script) => {
    const input = `setopt nounset
COLUMNS=320 PATH=/no-external-runtime
unset VIRTUAL_ENV CONDA_DEFAULT_ENV
${script}
`;
    const shell = spawnSync('zsh', ['-fc', input], { cwd, encoding: 'utf8', timeout: 5000 });
    assert.ifError(shell.error);
    assert.equal(shell.status, 0, shell.stderr);
    assert.equal(shell.stderr, '');
    return stripVTControlCharacters(shell.stdout).split('\n').slice(0, -1).map((line) => line.trim());
  };
}

test('stash counts a bounded log, follows changes and keeps all reflog text private', (t) => {
  const run = checkout(t, { '.git/logs/refs/stash': entry.repeat(2), '.git/refs/stash': '' });
  const lines = run(`
REPLY=original
${source('stash')}
${show}
print -r -- "$REPLY $options[multibyte] $_promptly_stash_width"
print -rn -- 'one entry without a final newline' > .git/logs/refs/stash
${refresh}
: > .git/logs/refs/stash
${refresh}
print -r -- "$_promptly_stash_width"
print -r -- '${'b'.repeat(40)}' > .git/refs/stash
${refresh}
promptly_off
print -r -- "\${+_promptly_stash_width}"
`);
  assert.deepEqual(lines, ['stash 2', 'original on 9', 'stash 1', '', '0', 'stash', '0']);
});

test('stash follows relative and absolute worktree pointers independently of HEAD and operations', (t) => {
  const run = checkout(t, {
    '.git/logs/refs/stash': entry,
    '.git/worktrees/a/HEAD': 'ref: refs/heads/topic\n',
    '.git/worktrees/a/commondir': '../..\n',
    '.git/worktrees/a/MERGE_HEAD': '',
    'other metadata/logs/refs/stash': entry.repeat(3),
    'work tree/.git': 'gitdir: ../.git/worktrees/a\n',
    'work tree/sub/file': '',
  });
  const lines = run(`
cd 'work tree/sub'
${source('git,stash,operation')}
${show}
print -r -- "$PWD/../../other metadata" > ../../.git/worktrees/a/commondir
${refresh}
print -r -- 'gitdir: ../other metadata' > ../.git
${refresh}
print -r -- 'invalid' > ../.git
${refresh}
cd ../..
${refresh}
`);
  assert.deepEqual(lines, ['git topic  stash 1  merge', 'git topic  stash 3  merge', 'stash 3', '', 'git main  stash 1']);
});

test('oversized logs give only an indicator and linked metadata cannot point through a symlink', (t) => {
  const run = checkout(t, {
    '.git/logs/refs/stash': '界'.repeat(1500),
    'small/.git/logs/refs/stash': 'a'.repeat(4095),
    'full/.git/logs/refs/stash': 'a'.repeat(4096),
    'invalid/.git/commondir': '../../.git\nbad\n',
    'invalid/.git/logs/refs/stash': entry,
  }, {
    'linked/.git/logs/refs/stash': '../../../../.git/logs/refs/stash',
    'linked/.git/refs/stash': '../../../.git/HEAD',
  });
  const lines = run(`
${source('stash')}
${show}
for d in small full invalid linked; do
  cd "$d"
  ${refresh}
  cd ..
done
`);
  assert.deepEqual(lines, ['stash', 'stash 1', 'stash', '', '']);
  assert.doesNotMatch(source('workbench'), /commondir|refs\/stash|_promptly_stash_width/);
  assert.doesNotMatch(source('stash'), /\/HEAD|MERGE_HEAD|\.nvmrc|preexec_functions/);
});

test('warm context clears quiet slots and tracks same-directory checkout and environment changes', (t) => {
  const run = checkout(t, {
    '.node-version': '22\n',
    'app/package.json': '',
    'linked/HEAD': 'ref: refs/heads/topic\n',
    'linked/rebase-merge/msgnum': '1\n',
    'linked/rebase-merge/end': '3\n',
  });
  const lines = run(`
cd app
${source('git,operation,duration,runtime,project,venv')}
${show}
print -r -- 'gitdir: ../linked' > .git
VIRTUAL_ENV='/env/a%n'
_promptly_start
(( _promptly_started -= 63 ))
${refresh}
print -r -- 'ref: refs/heads/other' > ../linked/HEAD
print -r -- '2' > ../linked/rebase-merge/msgnum
CONDA_DEFAULT_ENV=conda
unset VIRTUAL_ENV
${refresh}
print -r -- 'gitdir: ../.git' > .git
unset CONDA_DEFAULT_ENV
${refresh}
${refresh}
`);
  assert.deepEqual(lines, ['git main  node 22  project app', 'git topic  rebase 1/3  1m3s  node  project app  py a%n',
    'git other  rebase 2/3  node  project app  py conda', 'git main  node  project app', 'git main  node  project app']);
});

test('duration handles the SECONDS fallback and clears the previous command on a quiet redraw', (t) => {
  const run = checkout(t, {});
  const lines = run(`
disable zmodload
${source('duration')}
SECONDS=0
_promptly_start || print 'start failed'
SECONDS=3
${refresh}
${refresh}
SECONDS=-1
_promptly_start
SECONDS=62
${refresh}
promptly_off
print -r -- "private:\${(k)parameters[(I)_promptly_*]}"
`);
  assert.deepEqual(lines, ['3s', '', '1m3s', 'private:']);
});
