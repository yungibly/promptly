import { createHash, randomUUID } from 'node:crypto';
import {
  closeSync, constants, fchmodSync, fstatSync, fsyncSync, linkSync, mkdirSync,
  openSync, readFileSync, renameSync, rmdirSync, rmSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

// Use the same descriptor for the file check and the read. Nonblocking open
// lets us reject a named pipe even when no writer is attached.
export function snapshot(file) {
  const path = resolve(file);
  let fd;
  try {
    fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    const info = fstatSync(fd);
    if (!info.isFile()) throw new Error(`Expected a regular file at ${path}.`);
    const bytes = readFileSync(fd);
    return { path, bytes, mode: info.mode & 0o777, dev: info.dev, ino: info.ino, get text() { return bytes.toString(); } };
  } catch (error) {
    if (error.code === 'ELOOP') throw new Error(`Refusing to follow a symbolic link at ${path}.`);
    throw error;
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

function existing(path) {
  try { return snapshot(path); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
}

function check(expected, current) {
  if (current?.path !== expected.path || current.dev !== expected.dev || current.ino !== expected.ino ||
      current.mode !== expected.mode || !current.bytes.equals(expected.bytes)) {
    throw new Error(`File changed since it was opened. Reopen ${expected.path} before saving.`);
  }
}

// One private, self-contained record keeps even a damaged export reversible.
// Bind it to the filename and check its integrity before replacing or using it.
function encode({ path, mode, bytes }) {
  const file = basename(path);
  const source = bytes.toString('base64');
  const sha256 = createHash('sha256').update(JSON.stringify([file, mode, source])).digest('hex');
  return Buffer.from(JSON.stringify({ format: 'promptly-backup/v1', file, mode, source, sha256 }) + '\n');
}

function readBackup(path) {
  const record = existing(path + '.promptly-backup');
  if (!record) return;
  try {
    const { mode, source } = JSON.parse(record.text);
    const previous = { path, mode, bytes: Buffer.from(source, 'base64') };
    if (Number.isInteger(mode) && mode >= 0 && mode <= 0o777 && record.bytes.equals(encode(previous))) {
      return { record, previous };
    }
  } catch { /* Leave other files and damaged backups untouched. */ }
  throw new Error(`Invalid Promptly backup at ${record.path}. Move it aside before saving.`);
}

// Publish only complete files, on the same filesystem as the destination.
function stage(path, bytes, mode, publish) {
  const temp = join(dirname(path), '.promptly-' + randomUUID());
  const fd = openSync(temp, 'wx', 0o600);
  try {
    try {
      writeFileSync(fd, bytes);
      fchmodSync(fd, mode);
      fsyncSync(fd);
    } finally { closeSync(fd); }
    publish(temp);
  } finally { rmSync(temp, { force: true }); }
}

// Serialize just the final checks and renames. Two editors may have opened
// the same revision and finished staging at the same time.
function locked(path, publish) {
  const lock = path + '.promptly-lock';
  try { mkdirSync(lock, { mode: 0o700 }); }
  catch (error) {
    if (error.code !== 'EEXIST') throw error;
    throw new Error(`Another save may be in progress. Check the lock at ${lock}.`);
  }
  try { publish(); } finally { rmdirSync(lock); }
}

function install(path, next, current, prior) {
  const backup = current && path + '.promptly-backup';
  if (!current) mkdirSync(dirname(path), { recursive: true });
  stage(path, next.bytes, current?.mode ?? next.mode, (temp) => {
    // link is exclusive even if the destination appeared while staging.
    if (!current) return linkSync(temp, path);
    stage(backup, encode(current), 0o600, (copy) => locked(path, () => {
      check(current, existing(path));
      if (prior) {
        check(prior, existing(backup));
        renameSync(copy, backup);
      } else linkSync(copy, backup);
      try { renameSync(temp, path); }
      catch (error) {
        // Keep the previous undo point if installing the new file failed.
        if (prior) stage(backup, prior.bytes, 0o600, (undo) => renameSync(undo, backup));
        else unlinkSync(backup);
        throw error;
      }
    }));
  });
  return { path, backup, unchanged: false };
}

export function savePrompt(file, source, { force = false, expected } = {}) {
  const path = resolve(file);
  const current = force || expected ? existing(path) : undefined;
  if (expected) check(expected, current);
  const bytes = Buffer.from(source);
  if (current?.bytes.equals(bytes)) return { path, unchanged: true };
  return install(path, { bytes, mode: 0o600 }, current, current && readBackup(path)?.record);
}

export function restorePrompt(file) {
  const path = resolve(file);
  const saved = readBackup(path);
  if (!saved) throw new Error(`No Promptly backup found for ${path}.`);
  const current = existing(path);
  if (current?.bytes.equals(saved.previous.bytes)) return { path, unchanged: true };
  return install(path, saved.previous, current, saved.record);
}
