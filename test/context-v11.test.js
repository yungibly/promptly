import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { compile } from '../src/compile.js';
import { createDesign } from '../src/design.js';
import { contextWidgets } from '../src/widgets.js';

const source = (widgets, version = 11) => compile(createDesign({ seed: 'context-v11', version, widgets }));
const show = 'print -rP -- "$RPROMPT"';
const update = `_promptly_update; ${show}`;

function tree(t) {
  const root = mkdtempSync(join(tmpdir(), 'promptly v11 '));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const dir = (path) => mkdirSync(join(root, path), { recursive: true });
  const file = (path, text = '') => { dir(dirname(path)); writeFileSync(join(root, path), text); };
  file('repo/.git/HEAD', 'ref: refs/heads/main\n');
  dir('repo/deep/path');
  return { root, dir, file };
}

function run(cwd, script, interactive = false) {
  const input = `unsetopt zle
COLUMNS=320 PATH=/no-external-runtime
unset VIRTUAL_ENV CONDA_DEFAULT_ENV DIRENV_DIR IN_NIX_SHELL DEVCONTAINER REMOTE_CONTAINERS CODESPACES container
PROMPT='old left' RPROMPT='old right'
${script}
`;
  const r = spawnSync('zsh', interactive ? ['-fi'] : ['-fc', input], {
    cwd, input: interactive ? input : '', encoding: 'utf8', timeout: 5000,
  });
  assert.ifError(r.error);
  assert.equal(r.status, 0, r.stderr);
  if (!interactive) assert.equal(r.stderr, '');
  return stripVTControlCharacters(r.stdout).split('\n').slice(0, -1).map((line) => line.trim());
}

test('cached Git discovery sees immediate branch, worktree and detached HEAD changes with no PATH', (t) => {
  const { root, dir, file } = tree(t);
  dir('linked');
  file('meta data/HEAD', 'a'.repeat(64));
  const lines = run(root, `
cd repo/deep/path
${source('git')}
${show}
print -rn -- 'ref: refs/heads/next' > ../../.git/HEAD
${update}
print -r -- 'ref: refs/heads/a-very-long-prefix/topic' > ../../.git/HEAD
${update}
cd ../../../linked
${update}
print -r -- 'gitdir: ../repo/.git' > .git
${update}
print -r -- "gitdir: $PWD/../meta data" > .git
${update}
print -r -- '${'b'.repeat(40)}' > '../meta data/HEAD'
${update}
print -r -- 'not a gitfile' > .git
${update}
cd ../repo
${update}
`);
  assert.deepEqual(lines, ['git main', 'git next', 'git topic', '', 'git topic', 'git @aaaaaaa', 'git @bbbbbbb', '', 'git topic']);
});

test('Git operations are independent of the branch widget and use per-worktree progress', (t) => {
  const { root, file } = tree(t);
  file('active/rebase-merge/msgnum', '2\n');
  file('active/rebase-merge/end', '7\n');
  file('active/MERGE_HEAD');
  file('mail/rebase-apply/applying');
  file('mail/rebase-apply/next', '4\n');
  file('mail/rebase-apply/last', '%n\n');
  for (const marker of ['REBASE_HEAD', 'MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'BISECT_LOG']) file(`${marker}/${marker}`);
  const lines = run(root, `
${source('operation')}
for worktree in active mail REBASE_HEAD MERGE_HEAD CHERRY_PICK_HEAD REVERT_HEAD BISECT_LOG repo/.git; do
  print -r -- "gitdir: $worktree" > .git
  ${update}
done
`);
  assert.deepEqual(lines, ['rebase 2/7', 'am', 'rebase', 'merge', 'pick', 'revert', 'bisect', '']);
});

test('project and runtime discover the nearest markers, prefer pins and stop at Git boundaries', (t) => {
  const { root, file, dir } = tree(t);
  file('repo/package.json');
  file('repo/.nvmrc', 'v22.1\r\n');
  file('repo/web/pyproject.toml');
  file('repo/web/.python-version', '3.13');
  dir('repo/web/lib');
  file('repo/vendor/.git/HEAD', 'ref: refs/heads/shared\n');
  file('repo/vendor/cmd/go.mod');
  file('repo/app/package.json');
  file('repo/rust/Cargo.toml');
  file('repo/make/Makefile');
  const lines = run(root, `
cd repo/deep/path
${source('project,runtime,git')}
${show}
print -r -- '20' > ../../.nvmrc
(( SECONDS += 6 ))
${update}
cd ../../web/lib
${update}
cd ../../vendor
${update}
cd cmd
${update}
cd ../../rust
${update}
cd ../app
${update}
cd ../make
${update}
`);
  assert.deepEqual(lines, [
    'project repo  node v22.1  git main', 'project repo  node 20  git main', 'project web  py 3.13  git main',
    'project vendor  git shared', 'project cmd  go  git shared', 'project rust  rust  git main',
    'project app  node 20  git main', 'project make  node 20  git main',
  ]);
});

test('untrusted values remain literal and invalid or oversized metadata cannot leak into the prompt', (t) => {
  const { root, dir, file } = tree(t);
  const project = '$(echo ok)%n';
  file(`${project}/.git/HEAD`, 'ref: refs/heads/$(echo hi)%F\n');
  file(`${project}/.nvmrc`, '$(echo bad)%F\n');
  file('huge/.git/HEAD', 'ref: refs/heads/' + 'x'.repeat(100000));
  file('lines/.git/HEAD', 'ref: refs/heads/main\nsecond line\n');
  file('control/.git/HEAD', 'ref: refs/heads/bad\x1b[0m\n');
  dir('link/.git');
  symlinkSync('../../repo/.git/HEAD', join(root, 'link/.git/HEAD'));
  const lines = run(root, `
cd '${project}'
VIRTUAL_ENV='/tmp/$(echo ok)%n' container='$(print bad)%F'
${source('project,runtime,git,venv,container')}
${show}
cd ..
${source('git')}
for pathpart in huge lines control link; do
  cd "$pathpart"
  ${update}
  cd ..
done
`);
  assert.deepEqual(lines, ['project $(echo ok)%n  node  git $(echo hi)%F  py $(echo ok)%n', '', '', '', '']);
});

test('environment, container and directory access indicators follow live state', (t) => {
  const { root, dir } = tree(t);
  dir('locked');
  chmodSync(join(root, 'locked'), 0o555);
  const lines = run(root, `
${source('env,container,write')}
${show}
DIRENV_DIR='/tmp/secret' IN_NIX_SHELL=pure container=podman
${update}
unset DIRENV_DIR
DEVCONTAINER=true
${update}
unset DEVCONTAINER IN_NIX_SHELL container
CODESPACES=true
${update}
unset CODESPACES
cd locked
if [[ -w . ]]; then print writable; else print locked; fi
${update}
`);
  assert.deepEqual(lines.slice(0, 4), ['', 'direnv  podman', 'nix  devcontainer', 'codespace']);
  assert.equal(lines[5], lines[4] === 'locked' ? 'read-only' : '');
});

test('interactive precmd reports failed pipeline stages without changing pipefail or losing exit status', (t) => {
  const { root, file } = tree(t);
  file('shell.zsh', source('status,pipeline'));
  const lines = run(root, `
precmd() { true; }
earlier() { true; }
precmd_functions=(earlier)
source ./shell.zsh
capture() { ${show}; }
precmd_functions+=(capture)
false | true
true | false
true | true
setopt pipefail
false | true | false | true
false
exit 0
`, true);
  assert.deepEqual(lines, ['', 'pipe 1|0', 'exit 1  pipe 0|1', '', '', 'exit 1  pipe 1|0|1|0', 'exit 1']);
});

test('re-sourcing, disabling and switching recipes remove private hooks and caches only', (t) => {
  const program = source(contextWidgets);
  const lines = run(tree(t).root, `
setopt nounset
precmd_functions=(previous) preexec_functions=(before)
REPLY=mine
cd repo
${program}
${program}
VIRTUAL_ENV=/env/studio
_promptly_start
(( _promptly_started -= 63 ))
${update}
print -r -- "$precmd_functions/$preexec_functions/$REPLY"
promptly_off
print -r -- "$precmd_functions/$preexec_functions/$PROMPT/$RPROMPT"
print -r -- "private:\${(k)parameters[(I)_promptly_*]}/\${(k)functions[(I)_promptly_*]}"
${program}
${source('jobs', 9)}
_promptly_update
print -r -- "$precmd_functions/$preexec_functions/\${+_promptly_head}"
`);
  assert.deepEqual(lines, ['git main  1m3s  py studio  project repo', 'previous _promptly_update/before _promptly_start/mine',
    'previous/before/old left/old right', 'private:/', 'previous/before/0']);
});

test('v11 exports contain only selected probes and cap Git discovery at 64 parents', (t) => {
  const { root, dir } = tree(t);
  const deep = 'repo/' + 'x/'.repeat(65);
  dir(deep);
  assert.deepEqual(run(root, `cd ${deep}\n${source('git')}\n${show}\ncd ..\n${update}`), ['', 'git main']);
  assert.doesNotMatch(source('env,container,write,pipeline'), /\.git|\.nvmrc|_promptly_read|preexec_functions|zmodload/);
  assert.doesNotMatch(source('project'), /_promptly_read|MERGE_HEAD|VIRTUAL_ENV/);
  assert.doesNotMatch(source('git'), /MERGE_HEAD|\.nvmrc|VIRTUAL_ENV|preexec_functions/);
  assert.doesNotMatch(source(contextWidgets), /\$\((?!\()|@@[A-Z]+@@|# @if/);
});
