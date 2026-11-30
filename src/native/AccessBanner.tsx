import { useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { native } from './bridge';
import type { AccessStatus } from '../shared/ipc';

/** live permission state: one check on mount, then pushed by main (which polls every 5 s while the hub is open) */
export function useAccess(): AccessStatus | null {
  const [a, setA] = useState<AccessStatus | null>(null);
  useEffect(() => {
    if (!native) return;
    let alive = true;
    const check = () =>
      native!
        .invoke('access:check', { prompt: false })
        .then((x) => alive && setA(x))
        .catch(() => {});
    check();
    const off = native.on('access:changed', (x) => setA(x));
    return () => {
      alive = false;
      off();
    };
  }, []);
  return a;
}

/** Onboarding row shown in the desktop app while Accessibility (paste, shortcuts) or Input Monitoring (shortcuts) is missing. */
export default function AccessBanner() {
  const a = useAccess();
  if (!native || !a) return null;
  if (!a.accessibility)
    return (
      <div className="access-banner" role="status">
        <ShieldAlert size={18} />
        <span>
          <b>Turn on Accessibility for Dictate</b> so it can type into other apps and react to keys like fn. For now, text goes to the clipboard instead.
        </span>
        <button className="btn btn-primary" onClick={() => native!.invoke('access:check', { prompt: true })}>
          Open System Settings
        </button>
      </div>
    );
  if (a.tap === 'off')
    return (
      <div className="access-banner" role="status">
        <ShieldAlert size={18} />
        <span>
          <b>Turn on Input Monitoring for Dictate</b> so its keys (such as fn) work in every app. Quit and reopen Dictate once it is on.
        </span>
        <button className="btn btn-primary" onClick={() => native!.invoke('access:check', { prompt: false, listen: true })}>
          Open System Settings
        </button>
      </div>
    );
  return null;
}
