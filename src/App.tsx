import { lazy, Suspense, useEffect, useState } from 'react';
import { toast, useStore } from './store';
import { setNav, useNav } from './nav';
import { Sidebar, TitleBar } from './components/Shell';
import { Dialog, Dropdown, Toasts } from './components/ui';
import Home from './pages/Home';
import Scratchpad, { ScratchpadWindow } from './pages/Scratchpad';
import HubBridge from './native/HubBridge';
// pages and dialogs other than Home load on first use (smaller start-up, less memory in the hub renderer)
const Notetaker = lazy(() => import('./pages/Notetaker'));
const Insights = lazy(() => import('./pages/Insights'));
const Dictionary = lazy(() => import('./pages/Lists').then((m) => ({ default: m.Dictionary })));
const Snippets = lazy(() => import('./pages/Lists').then((m) => ({ default: m.Snippets })));
const Style = lazy(() => import('./pages/Style'));
const Transforms = lazy(() => import('./pages/Transforms'));
const SettingsModal = lazy(() => import('./settings/SettingsModal'));
const ShortcutsDialog = lazy(() => import('./settings/ShortcutsEditor'));
const FlowBar = lazy(() => import('./flowbar/FlowBar'));
import AccessBanner from './native/AccessBanner';
import { isElectron } from './native/bridge';

export default function App() {
  const theme = useStore((s) => s.theme);
  const page = useNav((n) => n.page);
  const modal = useNav((n) => n.modal);
  const settingsOpen = useNav((n) => !!n.settings);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  return (
    <div className="window">
      <TitleBar />
      <AccessBanner />
      <div className="app-body">
        <Sidebar />
        <Suspense fallback={<div className="page" />}>
        {page === 'home' && <Home />}
        {page === 'notetaker' && <Notetaker />}
        {page === 'insights' && <Insights />}
        {page === 'dictionary' && <Dictionary />}
        {page === 'snippets' && <Snippets />}
        {page === 'style' && <Style />}
        {page === 'transforms' && <Transforms />}
        {page === 'scratchpad' && <Scratchpad />}
        </Suspense>
      </div>
      <ScratchpadWindow />
      {/* in the desktop app the pill lives in its own always-on-top panel window */}
      {/* one boundary each, so a dialog loading for the first time never hides another one */}
      {isElectron ? (
        <HubBridge />
      ) : (
        <Suspense fallback={null}>
          <FlowBar />
        </Suspense>
      )}
      <Suspense fallback={null}>{settingsOpen && <SettingsModal />}</Suspense>
      <Suspense fallback={null}>{modal === 'shortcuts' && <ShortcutsDialog onClose={() => setNav({ modal: null })} />}</Suspense>
      {modal === 'help' && <HelpDialog />}
      <Toasts />
    </div>
  );
}

function HelpDialog() {
  const [type, setType] = useState('Bug');
  const [msg, setMsg] = useState('');
  const close = () => setNav({ modal: null });
  return (
    <Dialog
      title="Report a problem or idea"
      subtitle="There is no support desk behind Dictate. Write it down here and save a text file you can keep or pass on."
      onClose={close}
      width={520}
      actions={
        <button
          className="btn btn-primary"
          disabled={!msg.trim()}
          onClick={() => {
            const a = document.createElement('a');
            a.href = URL.createObjectURL(new Blob([`Type: ${type}\n\n${msg}`], { type: 'text/plain' }));
            a.download = 'dictate-feedback.txt';
            a.click();
            toast('dictate-feedback.txt is in Downloads');
            close();
          }}
        >
          Save as text file
        </button>
      }
    >
      <Dropdown value={type} options={['Bug', 'Idea', 'Data question']} onChange={setType} align="left" />
      <textarea className="field" placeholder="What happened, or what would help?" value={msg} onChange={(e) => setMsg(e.target.value)} />
    </Dialog>
  );
}
