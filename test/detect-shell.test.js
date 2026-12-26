import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { resolveShell, shellSuffix } from '../src/detect-shell.js';

test('flags, output suffix and input suffix take precedence without a process lookup', () => {
  const parent = () => assert.fail('unexpected parent lookup');
  assert.equal(resolveShell({ shell: 'zsh', from: 'saved.bash', parent }), 'zsh');
  assert.equal(resolveShell({ out: 'next.BASH', from: 'saved.zsh', parent }), 'bash');
  assert.equal(resolveShell({ out: 'recipe.json', from: 'saved.ZSH', parent }), 'zsh');
  assert.equal(shellSuffix('dir.bash/prompt.zsh.bak'), undefined);
  assert.equal(shellSuffix(undefined), undefined);
  for (const shell of ['fish', '', '/bin/bash']) {
    assert.throws(() => resolveShell({ shell, out: 'next.bash', parent }), /Choose --shell zsh or --shell bash/);
  }
});

test('login shell names and full paths override inherited $SHELL', () => {
  const detect = (name, SHELL) => resolveShell({ parent: () => name, env: { SHELL } });
  assert.equal(detect('-bash', '/bin/zsh'), 'bash');
  assert.equal(detect('-zsh', '/bin/bash'), 'zsh');
  assert.equal(detect('/opt/homebrew/bin/bash', '/bin/zsh'), 'bash');
  assert.equal(detect('/bin/zsh', '/bin/bash'), 'zsh');
  assert.equal(detect('node', '/usr/local/bin/bash'), 'bash');
  assert.equal(detect(undefined, 'bash'), 'bash');
  assert.equal(detect('fish', '/bin/fish'), 'zsh');
  assert.equal(detect('mybash', undefined), 'zsh');
  assert.equal(detect('sh -c /bin/bash', '/bin/bash -l'), 'zsh');
});

for (const shell of ['bash', 'zsh']) {
  test(`real ${shell} parent wins over a different login shell, including in process substitution`, () => {
    const module = new URL('../src/detect-shell.js', import.meta.url);
    const probe = `import { resolveShell } from ${JSON.stringify(module)}; console.log(resolveShell());`;
    const options = shell === 'bash' ? ['--noprofile', '--norc'] : ['-f'];
    const result = spawnSync(shell, [...options, '-c', `
      PATH=/no-commands
      "$1" --input-type=module -e "$2"
      IFS= read -r detected < <("$1" --input-type=module -e "$2")
      printf '%s\\n' "$detected"
    `, shell, process.execPath, probe], {
      encoding: 'utf8', timeout: 10000,
      env: { PATH: process.env.PATH, SHELL: shell === 'bash' ? '/bin/zsh' : '/bin/bash' },
    });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, `${shell}\n${shell}\n`);
  });
}
