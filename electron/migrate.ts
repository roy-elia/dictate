/* One-time move of the app-support folder after the app was renamed to Dictate.
   No Electron imports, so it is testable. */
import { existsSync, lstatSync, renameSync } from 'node:fs';
import path from 'node:path';

/** the app-support folder name used before the rename */
export const PREVIOUS_NAME = ['Roy', 'Flow'].join(' ');

/** Chromium's single-instance lock (a symlink) exists while that app is running */
function lockHeld(dir: string): boolean {
  try {
    lstatSync(path.join(dir, 'SingletonLock'));
    return true;
  } catch {
    return false;
  }
}

/** Renames <appData>/<from> to <appData>/<to> when only the old folder exists and the old app is not running.
    Returns true when it moved the folder; never throws. */
export function migrateAppFolder(appData: string, from: string, to: string, log: (...a: unknown[]) => void = () => {}): boolean {
  const src = path.join(appData, from);
  const dest = path.join(appData, to);
  try {
    if (existsSync(dest) || !existsSync(src)) return false;
    if (lockHeld(src)) {
      log('[migrate] the previous app is running; data folder not moved', src);
      return false;
    }
    renameSync(src, dest);
    log('[migrate] moved app data', { from: src, to: dest });
    return true;
  } catch (e) {
    log('[migrate] could not move app data', String(e));
    return false;
  }
}
