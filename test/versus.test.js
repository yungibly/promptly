import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

// Exercise the benchmark's acceptance criteria without timings or Starship.
test('interactive benchmark rejects stale or missing fields and handles minute rollover', (t) => {
  const result = spawnSync('python3', ['-B', '-E', '-'], { encoding: 'utf8', input: `
import sys
if sys.version_info < (3, 9):
    sys.exit(77)
from scripts.versus import check_prompt, stats

def check(line, *args):
    try:
        check_prompt(line, *args)
    except RuntimeError:
        return False
    return True

deep = ('zsh', 'dev', 'leaf', True, True, False, [], 'next')
line = '◥ leaf ◤ ! exit 42 git next py lab 1 job'
assert check(line, *deep)
for original, wrong in [('leaf', 'sample'), ('next', 'fast'), ('42', '1'),
                        ('!', '❯'), (' py lab', ''), (' 1 job', '')]:
    assert not check(line.replace(original, wrong), *deep), wrong

slow = ('bash', 'dev', 'sample', False, True, True, [], 'fast')
assert check('◥ sample ◤ git fast 2s py lab 1 job ❯', *slow)
assert not check('◥ sample ◤ git fast py lab 1 job ❯', *slow)

clock = ('bash', 'status,git,clock', 'leaf', False, False, False, ['23:59', '00:00'], 'fast')
for minute in ['23:59', '00:00', '00:01']:
    assert check(f'◥ leaf ◤ git fast {minute} ❯', *clock) == (minute != '00:01')
assert stats(range(20, 0, -1)) == {'median': 10.5, 'p95': 19}
` });
  if (result.error?.code === 'ENOENT' || result.status === 77) return t.skip('Requires Python 3.9+');
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
});
