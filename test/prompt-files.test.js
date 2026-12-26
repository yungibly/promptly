import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync,
  renameSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { restorePrompt, savePrompt, snapshot } from '../src/prompt-files.js';

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'promptly files '));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return join(dir, "Anya's 🦊 [$(exit 77)].zsh");
}

const mode = (file) => statSync(file).mode & 0o777;

test('first save creates directories and an exclusive private file', (t) => {
  const path = join(fixture(t), 'nested', 'prompt.bash');
  assert.throws(() => snapshot(path), { code: 'ENOENT' });
  const saved = savePrompt(path, 'first');
  assert.equal(saved.path, path);
  assert.equal(saved.backup, undefined);
  assert.equal(saved.unchanged, false);
  assert.equal(mode(path), 0o600);
  assert.throws(() => savePrompt(path, 'second'), { code: 'EEXIST' });
  assert.throws(() => restorePrompt(path), /No Promptly backup/);
  assert.equal(snapshot(path).text, 'first');
  assert.deepEqual(readdirSync(dirname(path)), ['prompt.bash']);
});

test('editing and forced exports share a single undo point and restore can redo', (t) => {
  const path = fixture(t);
  writeFileSync(path, 'original');
  chmodSync(path, 0o640);
  const expected = snapshot(path);
  const { backup } = savePrompt(path, 'edited', { expected });
  assert.equal(backup, path + '.promptly-backup');
  assert.equal(mode(backup), 0o600);
  assert.equal(mode(path), 0o640);
  const first = statSync(path);
  const copy = statSync(backup);
  const same = savePrompt(path, 'edited', { force: true });
  assert.equal(same.unchanged, true);
  assert.equal(same.backup, undefined);
  assert.equal(statSync(path).ino, first.ino);
  assert.equal(statSync(backup).ino, copy.ino);
  assert.equal(restorePrompt(path).backup, backup);
  assert.equal(snapshot(path).text, 'original');
  assert.equal(restorePrompt(path).backup, backup);
  assert.equal(snapshot(path).text, 'edited');
  savePrompt(path, 'third', { force: true });
  restorePrompt(path);
  assert.equal(snapshot(path).text, 'edited');
  restorePrompt(path);
  assert.equal(snapshot(path).text, 'third');
  assert.equal(mode(path), 0o640);
  assert.deepEqual(readdirSync(dirname(path)).sort(), [basename(path), basename(backup)]);
});

test('restore handles a missing or damaged target and preserves every byte', (t) => {
  const path = fixture(t);
  const original = Buffer.from([0xff, 0, 13, 10, 0xfe]);
  writeFileSync(path, original);
  chmodSync(path, 0o640);
  const { backup } = savePrompt(path, 'updated', { force: true });
  unlinkSync(path);
  assert.equal(restorePrompt(path).unchanged, false);
  assert.deepEqual(readFileSync(path), original);
  assert.equal(mode(path), 0o640);
  assert.equal(restorePrompt(path).unchanged, true);
  assert.ok(existsSync(backup));
  writeFileSync(path, '');
  restorePrompt(path);
  assert.deepEqual(readFileSync(path), original);
  restorePrompt(path);
  assert.equal(snapshot(path).text, '');
});

test('a stale edit never overwrites an external change or rotates the backup', (t) => {
  const path = fixture(t);
  savePrompt(path, 'original');
  const { backup } = savePrompt(path, 'edited', { force: true });
  const expected = snapshot(path);
  const originalBackup = readFileSync(backup);
  const stale = () => savePrompt(path, 'another edit', { force: true, expected });
  writeFileSync(path, 'change');
  assert.throws(stale, { message: /^File changed since it was opened/ });
  assert.equal(snapshot(path).text, 'change');
  writeFileSync(path + '.other', expected.text);
  renameSync(path + '.other', path);
  assert.throws(stale, /changed/);
  unlinkSync(path);
  assert.throws(stale, /changed/);
  assert.ok(!existsSync(path));
  assert.deepEqual(readFileSync(backup), originalBackup);
});

test('another save in progress blocks edits and restores without disturbing the lock', (t) => {
  const path = fixture(t);
  savePrompt(path, 'original');
  const { backup } = savePrompt(path, 'edited', { force: true });
  const expected = snapshot(path);
  const copy = readFileSync(backup);
  const lock = path + '.promptly-lock';
  mkdirSync(lock);
  assert.throws(() => savePrompt(path, 'second edit', { expected }), /save may be in progress/);
  assert.throws(() => restorePrompt(path), /save may be in progress/);
  assert.equal(snapshot(path).text, 'edited');
  assert.deepEqual(readFileSync(backup), copy);
  assert.ok(statSync(lock).isDirectory());
  assert.equal(readdirSync(dirname(path)).length, 3);
});

test('foreign files and damaged or misplaced backups are never used or replaced', (t) => {
  const path = fixture(t);
  savePrompt(path, 'first');
  const { backup } = savePrompt(path, 'second', { force: true });
  const record = JSON.parse(readFileSync(backup, 'utf8'));
  const foreign = path + '.other';
  savePrompt(foreign, 'other');
  const other = savePrompt(foreign, 'new', { force: true });
  for (const contents of ['unrelated', readFileSync(other.backup, 'utf8'), JSON.stringify({ ...record, source: 'YmFk' }) + '\n']) {
    writeFileSync(backup, contents);
    assert.throws(() => savePrompt(path, 'edit', { force: true }), /Invalid Promptly backup/);
    assert.throws(() => restorePrompt(path), /Invalid Promptly backup/);
    assert.equal(snapshot(backup).text, contents);
    assert.equal(snapshot(path).text, 'second');
  }
});

test('refuse symbolic links and directories at both destination and backup', (t) => {
  const path = fixture(t);
  const victim = path + '.other';
  savePrompt(victim, 'untouched');
  const force = () => savePrompt(path, 'updated', { force: true });
  const restore = () => restorePrompt(path);
  savePrompt(path, 'original');
  const { backup } = force();
  unlinkSync(path);
  symlinkSync(victim, path);
  for (const operation of [() => snapshot(path), force, restore]) assert.throws(operation, /symbolic link/);
  unlinkSync(path);
  mkdirSync(path);
  for (const operation of [force, restore]) assert.throws(operation, /regular file/);
  rmSync(path, { recursive: true });
  savePrompt(path, 'original');
  unlinkSync(backup);
  symlinkSync(victim, backup);
  for (const operation of [force, restore]) assert.throws(operation, /symbolic link/);
  unlinkSync(backup);
  mkdirSync(backup);
  for (const operation of [force, restore]) assert.throws(operation, /regular file/);
  assert.equal(snapshot(victim).text, 'untouched');
  assert.equal(snapshot(path).text, 'original');
});
