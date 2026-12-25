import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { compileBash } from '../src/bash.js';
import { createDesign, fromRecipe, recipe } from '../src/design.js';
import { engineNames } from '../src/engines.js';
import { widgets } from '../src/widgets.js';

const source = (options = {}) => compileBash(createDesign({ seed: 'bash', ...options }));
const flags = ['--noprofile', '--norc'];
const env = { PATH: process.env.PATH, LC_ALL: process.platform === 'darwin' ? 'en_US.UTF-8' : 'C.UTF-8', TERM: 'xterm-256color' };
const supported = spawnSync('bash', [...flags, '-c', '(( BASH_VERSINFO[0] > 5 || BASH_VERSINFO[0] == 5 && BASH_VERSINFO[1] >= 1 ))'], { env }).status === 0;
const bashTest = (name, fn) => test(name, { skip: supported ? false : 'Requires Bash 5.1 or later' }, fn);

function fixture(t, files) {
  const root = mkdtempSync(join(tmpdir(), 'promptly bash '));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, contents] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), contents);
  }
  return root;
}

function run(script, cwd, interactive = false) {
  const args = interactive ? [...flags, '--noediting', '-i'] : flags;
  const input = `PATH=/no-external-prompt-commands
HOME=$PWD USER=sam COLUMNS=320
${interactive ? '' : 'set -eu'}
${script}
`;
  const result = spawnSync('bash', args, { input, cwd, env, encoding: 'utf8', timeout: 10000 });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  if (!interactive) assert.equal(result.stderr, '');
  return stripVTControlCharacters(result.stdout).split('\n').slice(0, -1);
}
const show = 'printf "%s\\n" "${PS1@P}"';
const update = `_promptly_update 0; ${show}`;

test('Bash compiles deterministic one-row recipes with only the requested probes', () => {
  for (const version of [9, 10, 11]) {
    const design = createDesign({ version, height: 1, seed: '@@RECIPE@@\n$(false)' });
    const program = compileBash(design);
    assert.equal(compileBash(fromRecipe(recipe(design))), program);
    assert.deepEqual(JSON.parse(program.split('\n')[1].slice('# Recipe: '.length)), recipe(design));
    assert.doesNotMatch(program, /_promptly_read|\.git|PS0|PIPESTATUS|VIRTUAL_ENV|\.nvmrc/);
  }
  assert.throws(() => source({ height: 2 }), /one-row/);
  assert.throws(() => source({ version: 8 }), /version 9/);
  const all = source({ widgets: widgets.filter((k) => !['clock', 'clock12'].includes(k)) });
  assert.doesNotMatch(all, /\$\((?!\()|\beval\b|\btrap\s+['"]|@@[A-Z0-9_]+@@|# @if/);
  assert.match(all, /\\\[\\e\[0;38;2;\d+;\d+;\d+m\\\]/);
  assert.doesNotMatch(source({ info: false, widgets: 'quiet' }), /_promptly_clip|_promptly_widgets|_promptly_path|_promptly_name/);
  assert.doesNotMatch(source({ widgets: 'git' }), /MERGE_HEAD|VIRTUAL_ENV|commondir|PS0/);
});

bashTest('all 18 families keep a complete folder and a single cue across width changes', () => {
  const script = engineNames().map((engine, i) => `
${source({ engine, glyphs: ['unicode', 'ascii', 'powerline'][i % 3] })}
for COLUMNS in 10 28 34 40 48 56 60 80 140; do
  for PWD in "$HOME" "$HOME/far/away/Documents" "$HOME/far/away/DevelopmentTools" "$HOME/界面é計画"; do
    for code in 0 42; do
      _promptly_update "$code"
      printf '%s\\t%s\\t%s\\t%s\\t%s\\n' "$COLUMNS" "$_promptly_cursor" "$code" "\${PWD##*/}" "\${PS1@P}"
    done
  done
done
promptly_off
`).join('');
  const lines = run(script);
  assert.equal(lines.length, 18 * 9 * 4 * 2);
  for (const line of lines) {
    const [cols, cursor, code, leaf, prompt] = line.split('\t');
    const cells = [...prompt].reduce((n, c) => n + (/[界面計画]/.test(c) ? 2 : c === '\u0301' ? 0 : 1), 0);
    assert.equal(cells, +cursor, line);
    assert.ok(cells <= cols - Math.min(10, cols - 2), line);
    if (cols >= 28 && ['Documents', '界面é計画'].includes(leaf)) assert.ok(prompt.includes(leaf), line);
    if (cols >= 40 && leaf === 'DevelopmentTools') assert.ok(prompt.includes(leaf), line);
    if (+cols === 80 && code === '0') assert.ok(cells <= 40, line);
    assert.match(prompt, code === '42' ? /! $/ : /\S $/);
    if (cols < 48 || code === '0') assert.doesNotMatch(prompt, /exit /);
    if (cols >= 80 && code === '42') assert.match(prompt, /exit 42  ! $/);
  }
});

bashTest('Bash switches directories, honors depth and home, and drops whole parents before clipping a leaf', () => {
  const lines = run(`
HOME=/Users/sam
${source({ user: false })}
for PWD in "$HOME" "$HOME/Code" "$HOME/Code/garden" "$HOME/verylongfoldername/nested/Data"; do
  ${update}
done
${source({ user: false, pathDepth: 1 })}
${show}
${source({ user: false, pathDepth: 2 })}
${show}
shopt -s nocasematch
PWD=$HOME/verylongfoldername/nested/data
${update}
`);
  assert.match(lines[0], /~/);
  assert.match(lines[1], /~\/Code/);
  assert.match(lines[2], /~\/Code\/garden/);
  assert.match(lines[3], /Data/);
  assert.doesNotMatch(lines[3], /…|nested|foldername/);
  assert.match(lines[4], /Data/);
  assert.doesNotMatch(lines[4], /nested/);
  assert.match(lines[5], /nested\/Data/);
  assert.match(lines[6], /nested\/data/);
  for (const line of lines) assert.doesNotMatch(line, /sam/);
});

bashTest('source twice, switch recipes and restore scalar or sparse hooks under nounset', () => {
  const program = source({ widgets: 'workbench' });
  const lines = run(`
PS0='before' PS1='old left' PS2='continue' REPLY='mine'
PROMPT_COMMAND='printf "original hook"'
${program}
${program}
printf '%s\\n' "\${PROMPT_COMMAND[*]}"
promptly_off
declare -p PROMPT_COMMAND
printf '%s\\n' "$PS0/$PS1/$PS2/$REPLY \${!_promptly_*}"
if ! shopt -q promptvars; then exit 2; fi
PROMPT_COMMAND=([2]='first' [4]='second')
shopt -s nocasematch
${program}
${source({ widgets: 'quiet' })}
PROMPT_COMMAND+=('new')
promptly_off
declare -p PROMPT_COMMAND
if declare -F _promptly_update || declare -F _promptly_read || declare -F _promptly_widgets; then exit 3; fi
unset PROMPT_COMMAND PS0 PS1 PS2
${program}
promptly_off
if [[ -v PROMPT_COMMAND || -v PS0 || -v PS1 || -v PS2 ]]; then exit 4; fi
`);
  assert.deepEqual(lines, [
    '_promptly_update printf "original hook"', 'declare -- PROMPT_COMMAND="printf \\"original hook\\""',
    'before/old left/continue/mine ', 'declare -a PROMPT_COMMAND=([2]="first" [4]="second" [5]="new")',
  ]);
});

bashTest('Bash never enables promptvars on literal prompts and cleans up a scalar append', (t) => {
  const root = fixture(t, { 'prompt.bash': source({ widgets: 'duration', user: false }) });
  const lines = run(`
shopt -u promptvars
PS0='pre:$USER ' PS1='old'
if source ./prompt.bash 2>/dev/null; then exit 2; fi
if shopt -q promptvars || declare -F promptly_off >/dev/null; then exit 3; fi
printf '%s\\n' "$PS0/$PS1"
shopt -s promptvars nocasematch
HOME=/tmp/Dev PWD=/tmp/dev
source ./prompt.bash
${show}
PROMPT_COMMAND="$PROMPT_COMMAND; : extra"
promptly_off
printf '%s\\n' "$PROMPT_COMMAND"
`, root);
  assert.equal(lines[0], 'pre:$USER /old');
  assert.match(lines[1], /\/tmp\/dev/);
  assert.doesNotMatch(lines[1], /~/);
  assert.equal(lines[2], ' : extra');
});

bashTest('Bash prompts react to real pipelines while earlier hooks retain the exit status and PS0 times input', (t) => {
  const root = fixture(t, { 'prompt.bash': source({ widgets: 'status,pipeline,duration' }) });
  const lines = run(`
capture() { printf '%s > %s\\n' "$?" "\${PS1@P}"; }
PROMPT_COMMAND=(capture)
source ./prompt.bash
false | true
true | false
set -o pipefail
false | true
_promptly_started=$((\${EPOCHREALTIME//[!0-9]/} - 63000000))
[[ -n $_promptly_started ]]
true
exit 0
`, root, true).filter((line) => line.includes('sam'));
  assert.equal(lines.length, 8);
  assert.match(lines[1], /^0 > .*pipe 1\|0  \S $/);
  assert.match(lines[2], /^1 > .*exit 1  pipe 0\|1  ! $/);
  assert.match(lines[4], /^1 > .*exit 1  pipe 1\|0  ! $/);
  assert.match(lines[5], /1m3s/);
  assert.match(lines[6], /^0 > /);
  assert.doesNotMatch(lines[7], /exit|pipe|1m3s/);
});

bashTest('worktree, stash, operation and project probes keep widget order and update without Git on PATH', (t) => {
  const root = fixture(t, {
    'web/src/file': '', 'web/.git': 'gitdir: ../meta data/tree\n',
    'web/package.json': '{}', 'web/.node-version': '22.1\r\n',
    'meta data/tree/HEAD': 'ref: refs/heads/topic\n',
    'meta data/tree/commondir': '..\n', 'meta data/logs/refs/stash': 'private 1\n\nprivate 2',
    'meta data/tree/rebase-merge/msgnum': '2\n', 'meta data/tree/rebase-merge/end': '7\n',
    'other/.git/HEAD': 'a'.repeat(40), 'other/.git/logs/refs/stash': '界'.repeat(1500),
  });
  const lines = run(`
cd web/src
VIRTUAL_ENV=/venv/studio
${source({ widgets: 'venv,operation,git,stash,project,runtime' })}
${show}
printf '%s' 'ref: refs/heads/release/v2' > '../../meta data/tree/HEAD'
printf '%s' 3 > '../../meta data/tree/rebase-merge/msgnum'
printf '%s' 23 > ../.node-version
: > '../../meta data/logs/refs/stash'
unset VIRTUAL_ENV
SECONDS=$((SECONDS + 6))
${update}
cd ../../other
${update}
`, root);
  assert.match(lines[0], /py studio  rebase 2\/7  git topic  stash 2  project web  node 22\.1  /);
  assert.match(lines[1], /rebase 3\/7  git release\/v2  project web  node 23  /);
  assert.doesNotMatch(lines[1], /stash|studio/);
  assert.match(lines[2], /git @aaaaaaa  stash  project other  /);
  assert.doesNotMatch(lines.join(''), /private/);
});

bashTest('shell-looking names are data and invalid or linked metadata stays hidden', (t) => {
  const unsafe = '$(>marker)\\u';
  const root = fixture(t, {
    [unsafe + '/.git/HEAD']: 'ref: refs/heads/$(>marker)%n\n',
    [unsafe + '/.nvmrc']: '$(>marker)\n', 'linked/.git/empty': '',
    'huge/.git/HEAD': 'ref: refs/heads/' + 'x'.repeat(5000),
    'plain/.git/HEAD': 'ref: refs/heads/secret\n',
    'lines/.git/HEAD': 'ref: refs/heads/name\nextra\n',
    'control/.git/HEAD': 'ref: refs/heads/x\x1b[0m\n',
    'nul/.git/HEAD': 'ref: refs/heads/hidden\x00x\n',
  });
  symlinkSync('../../plain/.git/HEAD', join(root, 'linked/.git/HEAD'));
  const lines = run(`
cd '${unsafe}'
VIRTUAL_ENV='/env/$(>marker)' USER='alice'
${source({ widgets: 'project,git,runtime,venv', pathDepth: 1 })}
${show}
unset VIRTUAL_ENV
cd ..
for dir in linked huge lines control nul; do cd "$dir"; ${update}; cd ..; done
PWD=$'bad\\nname\\033[0m\\001'
${update}
`, root);
  assert.ok(lines[0].includes(unsafe));
  assert.ok(lines[0].includes(`project ${unsafe}  git $(>marker)%n  node  py $(>marker)`));
  assert.ok(!existsSync(join(root, unsafe, 'marker')));
  for (const line of lines.slice(1)) assert.doesNotMatch(line, /git |hidden|extra/);
  assert.match(lines.at(-1), /bad\?name\?\[0m\?/);
});

bashTest('live environment, clock and host widgets share space and preserve the requested order', () => {
  const lines = run(`
HOSTNAME=dev.example SSH_TTY=/dev/pts/test DIRENV_DIR=/private IN_NIX_SHELL=pure container=podman
${source({ widgets: 'host,env,container,ssh,date,clock12,status' })}
_promptly_update 130
${show}
unset SSH_TTY DIRENV_DIR
DEVCONTAINER=true
${update}
COLUMNS=40
_promptly_update 7
${show}
`);
  assert.match(lines[0], /@dev  direnv  podman  ssh dev  \d\d-\d\d  \d\d:\d\d (AM|PM)  exit 130  ! $/);
  assert.match(lines[1], /@dev  nix  devcontainer  \d\d-\d\d/);
  assert.doesNotMatch(lines[2], /@dev|nix|devcontainer|exit/);
  assert.match(lines[2], /! $/);
});
