import { describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { migrateAppFolder } from '../electron/migrate';

const tmp = () => mkdtempSync(path.join(os.tmpdir(), 'dictate-migrate-'));

describe('app-support folder migration', () => {
  it('moves the old folder when the new one does not exist', () => {
    const root = tmp();
    mkdirSync(path.join(root, 'Old'));
    writeFileSync(path.join(root, 'Old', 'data.json'), '{"a":1}');
    expect(migrateAppFolder(root, 'Old', 'New')).toBe(true);
    expect(readFileSync(path.join(root, 'New', 'data.json'), 'utf8')).toBe('{"a":1}');
    expect(existsSync(path.join(root, 'Old'))).toBe(false);
  });
  it('leaves both alone when the new folder already exists', () => {
    const root = tmp();
    mkdirSync(path.join(root, 'Old'));
    mkdirSync(path.join(root, 'New'));
    expect(migrateAppFolder(root, 'Old', 'New')).toBe(false);
    expect(existsSync(path.join(root, 'Old'))).toBe(true);
  });
  it('does nothing when there is no old folder', () => {
    const root = tmp();
    expect(migrateAppFolder(root, 'Old', 'New')).toBe(false);
    expect(existsSync(path.join(root, 'New'))).toBe(false);
  });
  it('does not move the folder while the old app holds its lock', () => {
    const root = tmp();
    mkdirSync(path.join(root, 'Old'));
    symlinkSync('host-123', path.join(root, 'Old', 'SingletonLock'));
    expect(migrateAppFolder(root, 'Old', 'New')).toBe(false);
    expect(existsSync(path.join(root, 'Old'))).toBe(true);
  });
});
