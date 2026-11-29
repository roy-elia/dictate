import type { DictateBridge } from '../shared/ipc';

declare global {
  interface Window {
    dictate?: DictateBridge;
  }
}

/** the preload bridge when running inside the Electron app; undefined in a plain browser */
export const native: DictateBridge | undefined = typeof window !== 'undefined' ? window.dictate : undefined;
export const isElectron = !!native;

if (isElectron) document.documentElement.dataset.electron = 'true';
