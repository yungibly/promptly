import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

function fixture(t) {
  const home = mkdtempSync(join(tmpdir(), "Kai's prompts "));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const env = { HOME: home, XDG_CONFIG_HOME: join(home, 'config'), SHELL: '/bin/bash', PATH: process.env.PATH };
  function run(args, status = 0) {
    const result = spawnSync(process.execPath, [resolve('bin/promptly.js'), ...args], {
      cwd: home, env, encoding: 'utf8', timeout: 15000,
    });
    assert.ifError(result.error);
    assert.equal(result.status, status, result.stderr);
    assert.ok(!existsSync(join(home, 'ran')), 'a saved shell fragment ran');
    if (status || args.includes('--out') || ['edit', 'restore'].includes(args[0])) assert.equal(result.stdout, '');
    return result;
  }
  const file = (shell) => join(env.XDG_CONFIG_HOME, 'promptly', 'prompt.' + shell);
  return { home, env, file, run };
}

test('edit targets the configured prompt, respects the shell and never writes without a picker', (t) => {
  const { file, run, home } = fixture(t);
  const copy = join(home, 'prompt.bash');
  run(['--out', copy, '--seed', 'local']);
  assert.match(run(['edit'], 1).stderr, /No prompt found.*prompt\.bash.*promptly setup.*edit FILE/);
  assert.match(run(['edit', 'missing.zsh'], 1).stderr, /No prompt found.*missing\.zsh/);
  const source = run(['--seed', 'first']).stdout;
  assert.match(source, /^# Promptly .* Bash prompt/);
  run(['--seed', 'first', '--out', file('bash')]);
  const saved = source + '\n: > "$HOME/ran"\nexit 99\n(\n';
  writeFileSync(file('bash'), saved);
  writeFileSync(copy, saved);
  assert.match(run(['edit', '--clock'], 1).stderr, /interactive terminal/);
  assert.match(run(['edit', '--shell', 'zsh'], 1).stderr, /No prompt found.*prompt\.zsh.*promptly setup --shell zsh/);
  assert.match(run(['setup', '--shell', 'bash'], 1).stderr, /promptly edit --shell bash/);
  assert.match(run(['setup', '--out', copy], 1).stderr, /promptly edit '.*Kai'\\''s prompts .*prompt\.bash'/);
  assert.match(run(['export', '--out', copy], 1).stderr, /already exists.*--force/);
  assert.match(run(['edit', copy], 1).stderr, /interactive terminal/);
  assert.equal(readFileSync(file('bash'), 'utf8'), saved);
  assert.equal(existsSync(file('bash') + '.promptly-backup'), false);
  assert.equal(readFileSync(copy, 'utf8'), saved);
  assert.equal(existsSync(join(home, '.bashrc')), false);
});

test('a forced export creates reversible per-shell backups and identical writes preserve the undo point', (t) => {
  const { file, run } = fixture(t);
  for (const shell of ['bash', 'zsh']) {
    const path = file(shell);
    run(['export', '--out', path, '--seed', 'old']);
    assert.match(run(['restore', path], 1).stderr, /No Promptly backup/);
    const original = readFileSync(path, 'utf8') + '\n: > "$HOME/ran"\n';
    writeFileSync(path, original);
    const replace = ['export', '--from', path, '--force', '--out', path, '--seed', 'new'];
    const saved = run(replace);
    assert.match(saved.stderr, /Backup .*\.promptly-backup\nRevert the file with promptly restore '.*Kai'\\''s prompts/);
    const next = readFileSync(path, 'utf8');
    assert.doesNotMatch(next, /HOME\/ran/);
    assert.match(run(replace).stderr, /^Unchanged /);
    const restore = shell === 'bash' ? ['restore'] : ['restore', '--shell', 'zsh'];
    const message = run(restore).stderr;
    assert.match(message, /Swap back with promptly restore/);
    assert.ok(message.includes('Run in ' + shell));
    assert.equal(readFileSync(path, 'utf8'), original);
    run(['restore', path]);
    assert.equal(readFileSync(path, 'utf8'), next);
  }
});

test('edit and restore refuse ambiguous arguments and preserve unrelated files', (t) => {
  const { home, run } = fixture(t);
  run(['--out', 'saved.zsh', '--seed', 'saved']);
  run(['--out', 'saved.zsh', '--seed', 'again', '--force']);
  const path = join(home, 'saved.zsh');
  const unchanged = readFileSync(path);
  for (const command of ['edit', 'restore']) {
    for (const flags of [['--from', 'other'], ['--out', 'other'], ['--force'], ['--shell', 'bash'], ['other']]) {
      run([command, 'saved.zsh', ...flags], 1);
    }
  }
  assert.match(run(['restore', 'saved.zsh', '--clock'], 1).stderr, /Use promptly restore/);
  assert.deepEqual(readFileSync(path), unchanged);
  assert.equal(existsSync(join(home, 'other')), false);
  for (const source of ['{}', '# My own shell script\n: > "$HOME/ran"\n', '# Promptly / standalone generative zsh prompt\n# Recipe: invalid\n']) {
    writeFileSync(path, source);
    assert.match(run(['edit', path], 1).stderr, /Promptly .*export/);
    assert.equal(readFileSync(path, 'utf8'), source);
  }
  assert.doesNotMatch(run(['edit', 'no\x1b[2Jfile.zsh'], 1).stderr, /\x1b/);
});

test('an extensionless prompt keeps its shell, and relative XDG paths fall back to HOME', (t) => {
  const { env, home, run } = fixture(t);
  env.XDG_CONFIG_HOME = 'relative';
  assert.ok(run(['edit'], 1).stderr.includes(join(home, '.config', 'promptly', 'prompt.bash')));
  run(['--shell', 'zsh', '--out', 'myshell', '--seed', 'plain']);
  assert.match(run(['edit', 'myshell'], 1).stderr, /interactive terminal/);
  assert.match(run(['edit', 'myshell', '--shell', 'bash'], 1).stderr, /convert/);
  run(['--shell', 'zsh', '--out', 'myshell', '--seed', 'replacement', '--force']);
  assert.match(run(['restore', 'myshell']).stderr, /Run in zsh/);
});
