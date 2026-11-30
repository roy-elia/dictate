import { useEffect, useState, type ReactNode } from 'react';
import {
  Check,
  CircleUserRound,
  Code,
  Copy,
  Laptop,
  Monitor,
  Moon,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import { resetState, setSetting, setState, toast, useStore } from '../store';
import { openSettings, setNav, useNav, type SettingsTab } from '../nav';
import { ConnectorsIcon, McpIcon, NotetakerIcon } from '../components/icons';
import { Confirm, Dialog, Dropdown, Switch } from '../components/ui';
import { useCalendar } from '../native/useCalendar';
import { toggleTheme } from '../components/Shell';
import { native } from '../native/bridge';
import { DEFAULT_MIC, LANGUAGES, micSetting, SPEECH_ENGINES, UNLOAD_OPTIONS, type AiUsageStatus, type McpInfo, type ParakeetStatus, type WhisperStatus } from '../shared/ipc';
import { BUDGETS, FEATURE_LABEL, FEATURE_SWITCHES, MODEL_IDS, MODEL_NAMES, MODEL_SETTINGS, usd, type AiFeature, type ModelName } from '../shared/aiUsage';
import { demoData } from '../seed';
import { useShortcutLabel } from './ShortcutsEditor';

const APP_TABS: { id: SettingsTab; label: string; icon: ReactNode }[] = [
  { id: 'general', label: 'General', icon: <SlidersHorizontal size={18} /> },
  { id: 'system', label: 'System', icon: <Laptop size={18} /> },
  { id: 'notetaker', label: 'Notetaker', icon: <NotetakerIcon size={18} /> },
  { id: 'code', label: 'Code editors', icon: <Code size={18} /> },
  { id: 'connectors', label: 'Calendars', icon: <ConnectorsIcon size={18} /> },
  { id: 'mcp', label: 'MCP', icon: <McpIcon size={18} /> },
];
const ACCOUNT_TABS: { id: SettingsTab; label: string; icon: ReactNode }[] = [
  { id: 'account', label: 'Profile and Claude', icon: <CircleUserRound size={18} /> },
  { id: 'privacy', label: 'Your data', icon: <ShieldCheck size={18} /> },
];

export default function SettingsModal() {
  const tab = useNav((n) => n.settings);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('.dialog') && setNav({ settings: null });
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, []);
  if (!tab) return null;
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && setNav({ settings: null })}>
      <div className="settings" role="dialog" aria-modal="true" aria-label="Settings" data-testid="settings-modal">
        <aside className="set-side">
          <div className="set-top">
            <div className="set-group caps">App</div>
            {APP_TABS.map((t) => (
              <button key={t.id} className={`nav-item set-item ${tab === t.id ? 'active' : ''}`} onClick={() => openSettings(t.id)}>
                {t.icon}
                {t.label}
              </button>
            ))}
            <div className="side-divider" style={{ margin: '6px 0' }} />
            <div className="set-group caps">You</div>
            {ACCOUNT_TABS.map((t) => (
              <button key={t.id} className={`nav-item set-item ${tab === t.id ? 'active' : ''}`} onClick={() => openSettings(t.id)}>
                {t.icon}
                {t.label}
              </button>
            ))}
          </div>
          <div className="set-version">
            <span>Dictate v{__APP_VERSION__}</span>
            <span className="muted" data-tip="This local build does not update itself">Local build</span>
          </div>
        </aside>
        <div className="set-content">
          {tab === 'general' && <General />}
          {tab === 'system' && <System />}
          {tab === 'notetaker' && <NotetakerSettings />}
          {tab === 'code' && <CodeEditors />}
          {tab === 'connectors' && <Connectors />}
          {tab === 'mcp' && <Mcp />}
          {tab === 'account' && <Account />}
          {tab === 'privacy' && <Privacy />}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ building blocks */
function Page({ title, desc, action, children }: { title: string; desc?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="set-page">
      <div className="set-header">
        <div className="set-title-row">
          <h2 className="set-title">{title}</h2>
          {action}
        </div>
        {desc && <p className="set-desc">{desc}</p>}
      </div>
      <div className="set-body">{children}</div>
    </div>
  );
}
function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="set-section">
      {title && <h3 className="set-section-title">{title}</h3>}
      {children}
    </section>
  );
}
function Card({ children }: { children: ReactNode[] | ReactNode }) {
  const kids = (Array.isArray(children) ? children : [children]).filter(Boolean);
  return (
    <div className="set-card">
      {kids.map((c, i) => (
        <div key={i} style={{ display: 'contents' }}>
          {i > 0 && <div className="set-rule" />}
          {c}
        </div>
      ))}
    </div>
  );
}
function Row({ label, desc, children }: { label: ReactNode; desc?: ReactNode; children?: ReactNode }) {
  return (
    <div className="set-row">
      <div className="set-text">
        <div className="set-label">{label}</div>
        {desc && <div className="set-row-desc">{desc}</div>}
      </div>
      {children && <div className="set-controls">{children}</div>}
    </div>
  );
}
function Toggle({ k, label, desc }: { k: string; label: ReactNode; desc?: ReactNode }) {
  const v = useStore((s) => !!s.settings[k]);
  return (
    <Row label={label} desc={desc}>
      <Switch on={v} onChange={(x) => setSetting(k, x)} label={typeof label === 'string' ? label : k} />
    </Row>
  );
}
/** a switch whose setting is on until turned off */
function SwitchOn({ k, label }: { k: string; label: string }) {
  const v = useStore((st) => st.settings[k] !== false);
  return <Switch on={v} onChange={(x) => setSetting(k, x)} label={label} />;
}
function Select({ k, options, width = 200 }: { k: string; options: (string | { value: string; label: string })[]; width?: number }) {
  const v = useStore((s) => s.settings[k] as string);
  return <Dropdown value={v} options={options} onChange={(x) => setSetting(k, x)} width={width} />;
}

/* ------------------------------------------------------------------ General */
function General() {
  const s = useStore((st) => st.settings);
  const theme = useStore((st) => st.theme);
  const ptt = useShortcutLabel('ptt');
  const hands = useShortcutLabel('handsfree');
  const [dlg, setDlg] = useState<null | 'mic' | 'lang'>(null);
  const openKeys = () => setNav({ modal: 'shortcuts' });
  return (
    <Page title="General">
      <Card>
        <Row
          label="Shortcuts"
          desc={
            ptt ? (
              <>
                Hold <span className="key-inline">{ptt}</span> while you talk. The text lands when you let go.
              </>
            ) : (
              'No hold-to-dictate key yet.'
            )
          }
        >
          <button className="btn btn-secondary set-btn" onClick={openKeys} data-testid="change-shortcuts">
            Change
          </button>
        </Row>
        <Row
          label="Hands-free dictation"
          desc={
            hands ? (
              <>
                Tap <span className="key-inline">{hands}</span> to start listening, tap it again to paste.
              </>
            ) : (
              'No hands-free key yet.'
            )
          }
        >
          <button className="btn btn-secondary set-btn" onClick={openKeys}>
            Change
          </button>
        </Row>
        <Row label="Microphone" desc={micSetting(s.microphone)}>
          <button className="btn btn-secondary set-btn" onClick={() => setDlg('mic')}>
            Change
          </button>
        </Row>
        <Row label="Spoken language" desc={`${s.language as string} · what the speech engine listens for`}>
          <button className="btn btn-secondary set-btn" onClick={() => setDlg('lang')}>
            Change
          </button>
        </Row>
        <Row label="Speech engine" desc="Parakeet runs on this Mac's Neural Engine and is the fastest (25 European languages; Whisper covers the rest). Whisper also runs on this Mac and uses your dictionary as a hint. Apple Speech shows live text while you speak.">
          <Select k="engine" options={Object.entries(SPEECH_ENGINES).map(([value, label]) => ({ value, label }))} width={220} />
        </Row>
        {(s.engine ?? 'parakeet') === 'parakeet' && <ParakeetModel />}
        {s.engine !== 'apple' && <WhisperModel />}
        {s.engine !== 'apple' && (
          <Row label="Memory saver" desc="Unloads the Whisper model when you have not dictated for a while. It reloads in about 2 s when you start dictating. Parakeet stays loaded (it uses very little memory).">
            <Select k="unloadModel" options={Object.keys(UNLOAD_OPTIONS)} width={165} />
          </Row>
        )}
        <Row label="Theme">
          <Dropdown
            value={theme}
            width={165}
            options={[
              { value: 'light', label: 'Light', icon: <Sun size={18} /> },
              { value: 'dark', label: 'Dark', icon: <Moon size={18} /> },
            ]}
            onChange={(v) => v !== theme && toggleTheme()}
          />
        </Row>
      </Card>
      {dlg === 'mic' && <MicDialog onClose={() => setDlg(null)} />}
      {dlg === 'lang' && (
        <PickDialog title="Spoken language" sub="Pick the language you dictate in. Recognition is more accurate when it knows." options={LANGUAGES} value={s.language as string} onPick={(v) => setSetting('language', v)} onClose={() => setDlg(null)} />
      )}
    </Page>
  );
}

const mb = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : `${Math.round(n / 1e6)} MB`);

/** Parakeet model status and download (632 MB) */
function ParakeetModel() {
  const [st, setSt] = useState<ParakeetStatus | null>(null);
  useEffect(() => {
    if (!native) return;
    void native.invoke('parakeet:status').then(setSt);
    return native.on('parakeet:status', (x) => setSt((p) => ({ ...p, ...x })));
  }, []);
  if (!native) return <Row label="Parakeet model" desc="Available in the Dictate desktop app." />;
  if (!st) return null;
  const download = async () => {
    const r = await native!.invoke('parakeet:download');
    toast(r.ok ? 'Parakeet model downloaded' : (r.error ?? 'Download failed'), r.ok ? {} : { tone: 'error' });
  };
  const text: Record<ParakeetStatus['state'], ReactNode> = {
    missing: 'Not downloaded (632 MB). Until it is, Whisper is used.',
    downloading: (
      <>
        Downloading Parakeet Ultra… {Math.round((st.progress ?? 0) * 100)}%
        <div className="progress" style={{ margin: '6px 0 0', width: 260 }}>
          <div style={{ width: `${Math.max(3, Math.round((st.progress ?? 0) * 100))}%` }} />
        </div>
      </>
    ),
    stopped: 'Parakeet Ultra · not loaded yet',
    loading: 'Parakeet Ultra · loading (up to a minute the first time)…',
    ready: 'Parakeet Ultra · loaded',
    error: `Parakeet Ultra · could not start${st.error ? `: ${st.error}` : ''}; Whisper is used`,
  };
  const desc = st.binary === false ? 'The Parakeet engine is missing from this build, so Whisper is used.' : text[st.state];
  return (
    <Row label="Parakeet model" desc={desc}>
      {st.binary !== false && (st.state === 'missing' || st.state === 'downloading') && (
        <button className="btn btn-secondary set-btn" disabled={st.state === 'downloading'} onClick={download}>
          {st.state === 'downloading' ? 'Downloading…' : 'Download'}
        </button>
      )}
    </Row>
  );
}

/** Whisper model status, download with progress, and what happens while it is missing */
function WhisperModel() {
  const [st, setSt] = useState<WhisperStatus | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!native) return;
    void native.invoke('whisper:status').then(setSt);
    return native.on('whisper:status', setSt);
  }, []);
  if (!native) return <Row label="Whisper model" desc="Available in the Dictate desktop app." />;
  if (!st) return null;
  const download = async () => {
    setBusy(true);
    const r = await native!.invoke('whisper:download');
    setBusy(false);
    toast(r.ok ? 'Whisper model downloaded' : (r.error ?? 'Download failed'), r.ok ? {} : { tone: 'error' });
  };
  let desc: ReactNode;
  if (!st.binary) desc = 'whisper-server is missing from this build, so dictation uses Apple Speech.';
  else if (st.model === 'downloading' && st.download) {
    const { phase, done, total } = st.download;
    desc = (
      <>
        Downloading {phase === 'coreml' ? 'the Neural Engine encoder' : 'large-v3-turbo'}… {total ? `${mb(done)} of ${mb(total)}` : mb(done)}
        <div className="progress" style={{ margin: '6px 0 0', width: 260 }}>
          <div style={{ width: `${total ? Math.round((done / total) * 100) : 5}%` }} />
        </div>
      </>
    );
  } else if (st.model === 'missing') desc = 'Not downloaded (about 1.7 GB). Until it is, dictation uses Apple Speech.';
  else {
    const server: Record<WhisperStatus['server'], string> = {
      stopped: 'unloaded to save memory, loads when you dictate',
      preparing: 'preparing the speech model for this Mac (one time, a few minutes); Apple Speech is used until then',
      starting: 'loading…',
      running: 'loaded',
      error: `could not start${st.error ? `: ${st.error}` : ''}`,
    };
    desc = `large-v3-turbo${st.coreml ? ' with Neural Engine encoder' : ' (Metal)'} · ${server[st.server]}`;
  }
  return (
    <Row label="Whisper model" desc={desc}>
      {st.binary && st.model !== 'ready' && (
        <button className="btn btn-secondary set-btn" disabled={busy || st.model === 'downloading'} onClick={download}>
          {st.model === 'downloading' ? 'Downloading…' : 'Download'}
        </button>
      )}
    </Row>
  );
}

/** Focus Mode: the apps hidden while they are frontmost (stored one name per line) */
function FocusApps() {
  const list = useStore((s) => String(s.settings.focusApps ?? ''));
  const chosen = list.split('\n').map((x) => x.trim()).filter(Boolean);
  const [open, setOpen] = useState(false);
  const [apps, setApps] = useState<string[]>([]);
  useEffect(() => {
    if (open && native) void native.invoke('apps:installed').then(setApps);
  }, [open]);
  const toggle = (name: string) => {
    const next = chosen.includes(name) ? chosen.filter((x) => x !== name) : [...chosen, name].sort((a, b) => a.localeCompare(b));
    setSetting('focusApps', next.join('\n'));
  };
  return (
    <Row label="Your list" desc={chosen.length ? chosen.join(', ') : 'Nothing on it yet'}>
      <button className="btn btn-secondary set-btn" onClick={() => setOpen(true)} disabled={!native}>
        Choose
      </button>
      {open && (
        <Dialog title="Apps to hide" subtitle="With the blocker on, Dictate hides these apps whenever one comes forward." onClose={() => setOpen(false)} width={460}>
          <div className="pick-list">
            {[...new Set([...chosen, ...apps])].sort((a, b) => a.localeCompare(b)).map((o) => (
              <button key={o} className={`menu-item ${chosen.includes(o) ? 'selected' : ''}`} onClick={() => toggle(o)}>
                {o}
                {chosen.includes(o) && <Check size={16} className="check" />}
              </button>
            ))}
          </div>
        </Dialog>
      )}
    </Row>
  );
}

function PickDialog({ title, sub, options, value, onPick, onClose }: { title: string; sub: string; options: string[]; value: string; onPick: (v: string) => void; onClose: () => void }) {
  return (
    <Dialog title={title} subtitle={sub} onClose={onClose} width={460}>
      <div className="pick-list">
        {options.map((o) => (
          <button
            key={o}
            className={`menu-item ${o === value ? 'selected' : ''}`}
            onClick={() => {
              onPick(o);
              onClose();
            }}
          >
            {o}
            {o === value && <Check size={16} className="check" />}
          </button>
        ))}
      </div>
    </Dialog>
  );
}

function MicDialog({ onClose }: { onClose: () => void }) {
  const cur = useStore((s) => micSetting(s.settings.microphone));
  const [devices, setDevices] = useState<string[]>([DEFAULT_MIC]);
  useEffect(() => {
    if (native) {
      native.invoke('devices:get').then((d) => setDevices([DEFAULT_MIC, ...d]));
      return;
    }
    navigator.mediaDevices
      ?.enumerateDevices()
      .then((d) => {
        const names = d.filter((x) => x.kind === 'audioinput' && x.label).map((x) => x.label);
        if (names.length) setDevices([DEFAULT_MIC, ...names.filter((n) => !/default/i.test(n))]);
      })
      .catch(() => {});
  }, []);
  return (
    <PickDialog
      title="Microphone"
      sub="Dictation and meeting recording both use this. “System default input” follows whatever macOS has set as input."
      options={devices}
      value={cur}
      onPick={(v) => setSetting('microphone', v)}
      onClose={onClose}
    />
  );
}

/* ------------------------------------------------------------------ System */
function System() {
  const [reset, setReset] = useState(false);
  const scratch = useStore((s) => s.settings.scratchpadOpen as string);
  const [pick, setPick] = useState(false);
  return (
    <Page title="System">
      <Section title="Startup and pill">
        <Card>
          <Toggle k="launchAtLogin" label="Open when I log in" desc="Dictate starts quietly in the menu bar" />
          <Toggle k="showFlowBar" label="Keep the pill on screen" desc="Off: the pill only shows up while you are dictating" />
          <Row label="Pill position" desc="Which screen edge the pill sits on. Right-clicking the pill moves it too.">
            <Select k="flowBarDock" options={['Bottom', 'Top', 'Left', 'Right']} width={165} />
          </Row>
          <Toggle k="showInDock" label="Dock icon" desc="Off: with its windows closed, Dictate is only in the menu bar" />
        </Card>
      </Section>
      <Section title="Sounds">
        <Card>
          <Toggle k="dictationSounds" label="Start and stop sounds" desc="A short cue as dictation begins and ends. Off: watch the pill instead" />
          <Toggle k="sounds" label="Meeting and alert sounds" />
          <Row label="Sound set" desc="You hear a sample when you choose one">
            <Select k="soundStyle" options={['Bell', 'Soft', 'Click', 'Chime']} width={165} />
          </Row>
          <Toggle k="muteWhileDictating" label="Silence the Mac while I talk" desc="Output volume drops to zero during dictation and comes back after" />
        </Card>
      </Section>
      <Section title="Alerts">
        <Card>
          <Toggle k="suggestions" label="Tips" desc="Setup hints and small ideas for using Dictate" />
          <Toggle k="announcements" label="What changed" desc="A note about new features after an update" />
          <Toggle k="milestones" label="Word counts and streaks" desc="A note when you pass a word count or keep a streak going" />
          {native && (
            <Row label="Try an alert" desc="The first time, macOS asks if Dictate may show alerts">
              <button className="btn btn-secondary set-btn" onClick={() => native!.invoke('notify:test')}>
                Send test
              </button>
            </Row>
          )}
        </Card>
      </Section>
      <Section title="Quick notes">
        <Card>
          <Row label="When Quick notes opens" desc={scratch}>
            <button className="btn btn-secondary set-btn" onClick={() => setPick(true)}>
              Change
            </button>
          </Row>
        </Card>
      </Section>
      <Section title="More">
        <Card>
          <Toggle k="autoAddDictionary" label="Save my fixes as words" desc="Fixing a word in a dictation on Home also puts the fixed spelling in your dictionary" />
          <Toggle k="autoLearn" label="Notice fixes in other apps" desc="Correct a name or term just after you dictate it into an app and Dictate remembers the right spelling. Password fields are never read." />
          <Toggle k="offerNewMic" label="Ask about new microphones" desc="When a mic is plugged in or pairs, the pill asks whether to use it" />
          <Toggle k="creatorMode" label="Show a Dictate badge" desc='Puts "Dictating with Dictate" on the pill, handy for screen recordings' />
          <Toggle k="stackedMessages" label="Send sentences separately (experimental)" desc="Chat apps get one message per sentence instead of one long one" />
          <Toggle k="emailSignature" label="Sign dictated emails" desc='Ends emails you dictate with "Spoken with Dictate"' />
          <Row
            label="Formatting"
            desc={
              <>
                Formatting options are on the Style page, under{' '}
                <button className="link" onClick={() => setNav({ settings: null, page: 'style', styleTab: 'cleanup' })}>
                  Clean-up
                </button>
                .
              </>
            }
          />
        </Card>
      </Section>
      <Section title="Distraction blocker">
        <Card>
          <Toggle k="focusMode" label="Hide distracting apps" desc="Apps on your list are hidden the moment they come to the front" />
          <FocusApps />
        </Card>
      </Section>
      <Section title="Start over">
        <Card>
          <Row label="Erase and restart" desc="Wipes everything Dictate keeps on this Mac (history, notes, dictionary, settings, API key) and relaunches.">
            <button className="btn btn-secondary set-btn" onClick={() => setReset(true)}>
              Erase
            </button>
          </Row>
        </Card>
      </Section>
      {reset && (
        <Confirm
          title="Erase Dictate and restart?"
          subtitle="All of Dictate's data on this Mac goes, your Anthropic API key too. There is no undo."
          confirm="Erase and restart"
          onClose={() => setReset(false)}
          onConfirm={() => {
            if (native) native.invoke('store:reset');
            else {
              resetState();
              location.reload();
            }
          }}
        />
      )}
      {pick && (
        <PickDialog
          title="When Quick notes opens"
          sub="Choose what you see first."
          options={['Resume last note', 'Start a new note', 'Show all notes']}
          value={scratch}
          onPick={(v) => setSetting('scratchpadOpen', v)}
          onClose={() => setPick(false)}
        />
      )}
    </Page>
  );
}

/* ------------------------------------------------------------------ Notetaker */
function NotetakerSettings() {
  const key = useShortcutLabel('notetaker');
  return (
    <Page
      title="Notetaker"
    >
      <Section title="Calendar">
        <Card>
          <Row label="Heads-up before a meeting" desc="An alert shortly before a calendar meeting begins">
            <Select k="notifyBefore" options={['Off', '15 sec', '1 min', '5 min']} />
          </Row>
          <Toggle k="showNextMeeting" label="Next meeting next to the icon" desc="The menu bar shows its name and how long until it starts. Off: just the icon." />
          <Toggle k="autoStartNotetaker" label="Record calendar meetings on their own" desc="Recording begins when a meeting on your calendar starts" />
          <Row label="Longest recording" desc="Recording ends here, with an alert one minute ahead">
            <Select k="maxRecording" options={['30 min', '1 hour', '2 hours', '4 hours']} />
          </Row>
          <Toggle k="stopWhenCallEnds" label="End on silence" desc="Recording ends after 3 quiet minutes" />
        </Card>
      </Section>
      <Section title="While recording">
        <Card>
          <Toggle k="hideInCapture" label="Keep the pill out of screen shares" desc="Screenshots and shared screens never show the pill, whether or not a meeting is recording." />
          <Row
            label="Record key"
            desc={
              key ? (
                <>
                  <b>{key}</b> begins or ends a recording
                </>
              ) : (
                'No key yet'
              )
            }
          >
            <button className="btn btn-secondary set-btn" onClick={() => setNav({ modal: 'shortcuts' })}>
              Change
            </button>
          </Row>
        </Card>
      </Section>
      <Section title="Transcripts">
        <Card>
          <Toggle k="liveTranscript" label="Words as they are heard" desc="The meeting page fills in while you record" />
          <Row label="Keep meetings for" desc="After this, a meeting and its transcript are removed from this Mac">
            <Select k="meetingRetention" options={['Forever', '1 day', '7 days', '30 days', '90 days', '365 days']} width={165} />
          </Row>
          <Row label="Include the other people" desc="Captures the Mac's audio too (Zoom, Teams, Meet…) and marks it Them, which works with headphones on. macOS asks once for permission.">
            <SwitchOn k="meetingSystemAudio" label="Include the other people" />
          </Row>
        </Card>
      </Section>
      <p className="small muted">Your mic is recorded and transcribed on this Mac. Let people know before you record them.</p>
    </Page>
  );
}

/* ------------------------------------------------------------------ Code editors */
function CodeEditors() {
  return (
    <Page title="Code editors">
      <Card>
        <Toggle
          k="codeAware"
          label="Literal text in editors"
          desc={
            <>
              In editors and terminals (VS Code, Cursor, Xcode, Zed, Windsurf, JetBrains, Terminal, iTerm, Warp) only filler words are dropped. No capitals, no full stop, no Style, so{' '}
              <code className="code-chip">index.tsx</code> or <code className="code-chip">userId</code> come out exactly as said.
            </>
          }
        />
      </Card>
    </Page>
  );
}

/* ------------------------------------------------------------------ Connectors / MCP */
const Logo = ({ l, c }: { l: string; c: string }) => (
  <span className="ph-logo" style={{ background: c }}>
    {l}
  </span>
);

const CAL = [
  { k: 'connected_gcal', name: 'Google Calendar', l: 'G', c: '#7aa7e0' },
  { k: 'connected_outlook', name: 'Outlook Calendar', l: 'O', c: '#6f9bd1' },
];
function Connectors() {
  const s = useStore((st) => st.settings);
  const [cal, refresh] = useCalendar();
  const connect = async (k: string, name: string) => {
    if (s[k]) {
      setSetting(k, false);
      return toast(`${name} disconnected`);
    }
    if (!native) return toast('Calendars work in the desktop app only', { tone: 'error' });
    const c = await refresh(true);
    if (c?.status === 'authorized') {
      setSetting(k, true);
      setState((st) => ({ checklist: { ...st.checklist, calendar: true } }));
      toast(`${name} connected · ${c.events.length} event${c.events.length === 1 ? '' : 's'} this week`);
    } else {
      toast('Turn on Dictate under System Settings › Privacy & Security › Calendars', { tone: 'error' });
      native.invoke('access:open', { pane: 'calendar' });
    }
  };
  return (
    <Page title="Calendars" desc="With a calendar linked, Dictate can remind you of meetings and name their notes.">
      {CAL.map((c) => (
        <div className="conn-card" key={c.k}>
          <div className="set-text">
            <div className="set-label row-gap" style={{ gap: 10 }}>
              <Logo l={c.l} c={c.c} />
              {c.name}
            </div>
            <div className="set-row-desc">
              Uses the meetings in the Calendar app on this Mac. If your {c.name.split(' ')[0]} account is missing, add it under System Settings › Internet Accounts.
              {s[c.k] && cal?.status === 'denied' && <span style={{ color: 'var(--destructive)' }}> Dictate is not allowed to read calendars right now.</span>}
            </div>
          </div>
          <div className="set-controls">
            <button className="btn btn-outline conn-btn" onClick={() => connect(c.k, c.name)}>
              {s[c.k] ? (
                <>
                  <Check size={16} /> Connected
                </>
              ) : (
                'Connect'
              )}
            </button>
          </div>
        </div>
      ))}
      <div className="conn-footer">
        <span className="orb-stack">
          <Logo l="A" c="#e3a58c" />
          <Logo l="C" c="#9fb8ad" />
          <Logo l="G" c="#a9b6e3" />
        </span>
        <span style={{ flex: 1 }}>Want Claude or another assistant to read your meetings?</span>
        <button className="btn btn-outline conn-btn" onClick={() => openSettings('mcp')}>
          Set up MCP
        </button>
      </div>
    </Page>
  );
}

function CopyField({ value, label }: { value: string; label: string }) {
  return (
    <div className="url-field">
      <span title={value}>{value || 'Starting…'}</span>
      <button
        className="icon-btn"
        aria-label={`Copy ${label}`}
        disabled={!value}
        onClick={() => {
          navigator.clipboard?.writeText(value);
          toast(`${label} copied`);
        }}
      >
        <Copy size={18} />
      </button>
    </div>
  );
}
function Mcp() {
  const [info, setInfo] = useState<McpInfo | null>(null);
  const load = () => native?.invoke('mcp:info').then(setInfo);
  useEffect(() => {
    load();
  }, []);
  const others = [
    { n: 'Cursor', l: 'C', c: '#8a8780', how: 'In Settings › MCP, add a server of type “command” and paste the command shown below.' },
    { n: 'ChatGPT', l: 'G', c: '#9fb8ad', how: 'ChatGPT connectors only accept public URLs, so the local one below will not work there.' },
  ];
  if (!native)
    return (
      <Page title="MCP" desc="Share meeting notes with AI apps on this Mac.">
        <p className="muted">Open the desktop app to use the MCP server.</p>
      </Page>
    );
  return (
    <Page title="MCP" desc="A small MCP server on this Mac lets AI apps read your meeting notes and transcripts. Dictations stay private.">
      <div className="conn-card">
        <div className="set-text">
          <div className="set-label row-gap" style={{ gap: 10 }}>
            <Logo l="C" c="#e3a58c" />
            Claude Desktop
          </div>
          <div className="set-row-desc">
            {info?.added ? 'Done. Quit and reopen Claude Desktop, then ask about a meeting.' : info?.claudeInstalled === false ? 'Claude Desktop was not found on this Mac.' : 'Writes Dictate into Claude Desktop\'s MCP config once you confirm.'}
          </div>
        </div>
        <button
          className="btn btn-outline conn-btn"
          disabled={!info}
          onClick={async () => {
            const r = await native!.invoke('mcp:addClaude');
            if (r.ok) {
              setState((s) => ({ checklist: { ...s.checklist, mcp: true } }));
              toast('Dictate is in Claude Desktop now. Reopen Claude to use it.');
            } else if (!r.cancelled) toast(r.error ?? 'Claude Desktop config could not be updated', { tone: 'error' });
            load();
          }}
        >
          {info?.added ? (
            <>
              <Check size={16} /> Added
            </>
          ) : (
            'Connect'
          )}
        </button>
      </div>
      {others.map((a) => (
        <div className="conn-card" key={a.n}>
          <div className="set-text">
            <div className="set-label row-gap" style={{ gap: 10 }}>
              <Logo l={a.l} c={a.c} />
              {a.n}
            </div>
            <div className="set-row-desc">{a.how}</div>
          </div>
        </div>
      ))}
      <h3 className="set-section-title" style={{ fontWeight: 550 }}>
        Anything else
      </h3>
      <div className="conn-card mcp-steps">
        <span className="set-label">Command (stdio): works even when Dictate is not running</span>
        <CopyField value={info?.command ?? ''} label="Command" />
        <span className="set-label">URL (Streamable HTTP): needs Dictate to be open</span>
        <CopyField value={info?.url ?? ''} label="URL" />
        <span className="small muted">The URL carries a secret token, so keep it on this Mac. Tools: list_meetings, get_meeting, search_meetings.</span>
      </div>
    </Page>
  );
}

/* ------------------------------------------------------------------ Account pages */
function AiKey() {
  const [status, setStatus] = useState<{ hasKey: boolean; encryption: boolean; hint?: string } | null>(null);
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const load = () => native?.invoke('ai:status').then(setStatus);
  useEffect(() => {
    load();
  }, []);
  if (!native)
    return (
      <Card>
        <Row label="Claude" desc="Open the desktop app to use Claude." />
      </Card>
    );
  const test = async () => {
    setBusy(true);
    setResult(null);
    const r = await native!.invoke('ai:test');
    setBusy(false);
    setResult(r.ok ? { ok: true, text: `Connected to ${r.model} in ${((r.ms ?? 0) / 1000).toFixed(1)} s` } : { ok: false, text: r.error ?? 'Test failed' });
  };
  return (
    <Section title="Claude (AI)">
      <Card>
        <Row
          label="Anthropic API key"
          desc={
            status?.hasKey ? (
              <>
                Stored in your Keychain ({status.hint}). Pick models and a monthly budget further down.
              </>
            ) : (
              <>Get a key at console.anthropic.com and paste it here. Your Keychain encrypts it, and it is only ever sent to Anthropic.</>
            )
          }
        >
          {status?.hasKey && (
            <>
              <button className="btn btn-secondary set-btn" disabled={busy} onClick={test} data-testid="ai-test">
                {busy ? 'Testing…' : 'Test'}
              </button>
              <button
                className="btn btn-secondary set-btn"
                onClick={async () => {
                  await native!.invoke('ai:clearKey');
                  setResult(null);
                  load();
                  toast('Key deleted');
                }}
              >
                Remove
              </button>
            </>
          )}
        </Row>
        {!status?.hasKey && (
          <div className="set-row" style={{ gap: 12 }}>
            <input
              className="field"
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder="sk-ant-…"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              aria-label="Anthropic API key"
              data-testid="ai-key"
            />
            <button
              className="btn btn-primary"
              disabled={!key.trim() || busy}
              onClick={async () => {
                setBusy(true);
                const r = await native!.invoke('ai:setKey', { key });
                setBusy(false);
                setKey('');
                if (!r.ok) return setResult({ ok: false, text: r.error ?? 'The key was not saved' });
                await load();
                await test();
              }}
            >
              Save
            </button>
          </div>
        )}
        <Toggle k="aiCleanup" label="Polish dictation with Claude" desc="Off unless you turn it on. Follows your clean-up level and Style. A paste never waits more than 0.9 s: if Claude is late, the on-device version goes in." />
        {result && (
          <div className="set-row">
            <span className="small" style={{ color: result.ok ? 'var(--success, inherit)' : 'var(--destructive)' }}>
              {result.ok ? '✓ ' : ''}
              {result.text}
            </span>
          </div>
        )}
        {status && !status.encryption && (
          <div className="set-row">
            <span className="small" style={{ color: 'var(--destructive)' }}>The Keychain is not available, so there is nowhere safe to keep a key.</span>
          </div>
        )}
      </Card>
    </Section>
  );
}

/** Claude spending: this month's total against the budget, model per feature, and per-feature switches */
function AiSpending() {
  const settings = useStore((s) => s.settings);
  const [st, setSt] = useState<AiUsageStatus | null>(null);
  useEffect(() => {
    if (!native) return;
    void native.invoke('ai:usage').then(setSt);
    return native.on('ai:usage', setSt);
  }, []);
  useEffect(() => {
    void native?.invoke('ai:usage').then(setSt); // the budget setting changed
  }, [settings.aiBudget]);
  if (!native) return null;
  const u = st?.usage;
  const pct = st?.budget ? Math.min(100, ((u?.usd ?? 0) / st.budget) * 100) : 0;
  const month = u ? new Date(`${u.month}-01T12:00:00`).toLocaleDateString('en-US', { month: 'long' }) : '';
  const rows = u ? (Object.entries(u.byFeature) as [AiFeature, { usd: number; requests: number }][]).sort((a, b) => b[1].usd - a[1].usd) : [];
  const modelName = (id: string) => (Object.entries(MODEL_IDS).find(([, v]) => v === id)?.[0] ?? id) as string;
  return (
    <>
      <Section title="Claude spending">
        <Card>
          <Row
            label={`Spent in ${month || 'this month'}`}
            desc={
              st?.state === 'over'
                ? 'Budget used up: Claude features are paused until next month or until you raise the budget. Dictation and transcripts keep working.'
                : `Estimated from the tokens each request used and Anthropic's published prices. ${u?.requests ?? 0} request${u?.requests === 1 ? '' : 's'} so far. The Anthropic Console shows the exact bill.`
            }
          >
            <span className={`spend-total ${st?.state ?? ''}`}>
              {usd(u?.usd ?? 0)}
              {st?.budget ? <small> of {usd(st.budget)}</small> : null}
            </span>
          </Row>
          {!!st?.budget && (
            <div className="set-row">
              <div className={`spend-bar ${st.state}`}>
                <i style={{ width: `${pct}%` }} />
              </div>
            </div>
          )}
          {rows.length > 0 && (
            <div className="set-row spend-rows">
              {rows.map(([f, x]) => (
                <div key={f}>
                  <span>{FEATURE_LABEL[f] ?? f}</span>
                  <span className="muted">{x.requests}×</span>
                  <b>{usd(x.usd)}</b>
                </div>
              ))}
              {Object.keys(u!.byModel).length > 1 && (
                <div className="muted small">
                  By model: {Object.entries(u!.byModel).map(([m, x]) => `${modelName(m)} ${usd(x.usd)}`).join(' · ')}
                </div>
              )}
            </div>
          )}
          <Row label="Monthly budget" desc="Warns at 80%. At 100%, Claude features pause until the 1st of next month. For a hard cap that also covers other apps, set a spend limit in the Anthropic Console too.">
            <Dropdown value={(settings.aiBudget as string) || 'No limit'} options={BUDGETS} onChange={(x) => setSetting('aiBudget', x)} width={140} />
          </Row>
        </Card>
      </Section>
      <Section title="Models">
        <Card>
          {MODEL_SETTINGS.map((r) => (
            <Row key={r.key} label={r.label} desc={`${r.desc}. Default ${r.def}.`}>
              <Dropdown value={(settings[r.key] as ModelName) || r.def} options={MODEL_NAMES} onChange={(x) => setSetting(r.key, x)} width={140} />
            </Row>
          ))}
          <Row label="Dictation polish" desc="Always Haiku 5.5, since it must reply within 0.9 s. Switch it with “Polish dictation with Claude” above." />
          <div className="set-row">
            <span className="small muted">Per million tokens, input / output: Haiku 5.5 $0.10 / $0.50 · Sonnet 5.5 $2 / $10 · Opus 5.5 $4 / $20.</span>
          </div>
        </Card>
      </Section>
      <Section title="Claude features">
        <Card>
          {FEATURE_SWITCHES.map((r) => (
            <Row key={r.key} label={r.label} desc={r.desc}>
              <Switch on={settings[r.key] !== false} onChange={(x) => setSetting(r.key, x)} label={r.label} />
            </Row>
          ))}
        </Card>
      </Section>
    </>
  );
}

function Account() {
  const user = useStore((s) => s.user);
  const [first, setFirst] = useState(user.firstName);
  const [last, setLast] = useState(user.lastName);
  const [email, setEmail] = useState(user.email);
  return (
    <Page title="Profile and Claude" desc="No sign-in, no online account. Your name stays on this Mac.">
      <Card>
        <Row label="Avatar" desc="Made from your initials">
          <span className="avatar-lg">{((first[0] ?? '') + (last[0] ?? '')).toUpperCase() || '·'}</span>
        </Row>
        <div className="set-row" style={{ gap: 12 }}>
          <label className="tf-field" style={{ flex: 1 }}>
            <span className="set-label">First name</span>
            <input className="field" value={first} onChange={(e) => setFirst(e.target.value)} />
          </label>
          <label className="tf-field" style={{ flex: 1 }}>
            <span className="set-label">Last name</span>
            <input className="field" value={last} onChange={(e) => setLast(e.target.value)} />
          </label>
        </div>
        <div className="set-row" style={{ gap: 12 }}>
          <label className="tf-field" style={{ flex: 1 }}>
            <span className="set-label">Email (optional). Use {'{email}'} and {'{name}'} inside snippets</span>
            <input className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
        </div>
        <div className="set-row" style={{ justifyContent: 'flex-end' }}>
          <button
            className="btn btn-primary"
            onClick={() => {
              if (!first.trim()) return toast('Add a first name', { tone: 'error' });
              setState({ user: { firstName: first.trim(), lastName: last.trim(), email: email.trim() } });
              toast('Saved');
            }}
          >
            Save
          </button>
        </div>
      </Card>
      <AiKey />
      <AiSpending />
    </Page>
  );
}

function Privacy() {
  const [del, setDel] = useState(false);
  const hasDemo = useStore((s) => s.meetings.some((m) => m.demo) || s.history.some((h) => h.id.startsWith('demo-')));
  return (
    <Page title="Your data">
      <Card>
        <Toggle k="contextAwareness" label="Notice the current app" desc="Lets Dictate apply each app's Style and count usage per app" />
        <Row label="Keep history" desc="History and audio never leave this Mac. “Never store” keeps the text and drops the audio.">
          <Select k="localStorage" options={['Store normally', 'Auto-delete after 30 days', 'Never store']} width={220} />
        </Row>
      </Card>
      <Card>
        <Row label="Export" desc="A JSON copy of your history, notes, meetings, dictionary and settings. The API key is left out.">
          <button
            className="btn btn-secondary set-btn"
            onClick={async () => {
              if (native) {
                const r = await native.invoke('store:export');
                if (r.ok) toast(`Exported to ${r.path}`);
                return;
              }
              const a = document.createElement('a');
              a.href = URL.createObjectURL(new Blob([localStorage.getItem('dictate-state-v1') ?? '{}'], { type: 'application/json' }));
              a.download = 'dictate-data.json';
              a.click();
            }}
          >
            Export
          </button>
        </Row>
        <Row label="Clear my data" desc="Wipes history, audio, notes, meetings, chats, dictionary and snippets. Settings and the API key are kept.">
          <button className="btn btn-destructive" onClick={() => setDel(true)}>
            Delete
          </button>
        </Row>
        <Row label={hasDemo ? 'Remove sample data' : 'Add sample data'} desc="Example dictations, meetings, words and snippets to try things out. Marked as samples and kept out of MCP.">
          <button
            className="btn btn-secondary set-btn"
            onClick={() => {
              if (hasDemo) {
                setState((s) => ({
                  history: s.history.filter((h) => !h.id.startsWith('demo-')),
                  meetings: s.meetings.filter((m) => !m.demo),
                  dictionary: s.dictionary.filter((d) => !d.id.startsWith('demo-')),
                  snippets: s.snippets.filter((x) => !x.id.startsWith('demo-')),
                }));
                return toast('Samples removed');
              }
              const d = demoData();
              setState((s) => ({ history: [...s.history, ...d.history], meetings: [...s.meetings, ...d.meetings], dictionary: [...s.dictionary, ...d.dictionary], snippets: [...s.snippets, ...d.snippets] }));
              toast('Samples added');
            }}
          >
            {hasDemo ? 'Remove' : 'Add'}
          </button>
        </Row>
      </Card>
      <p className="small muted row-gap" style={{ gap: 6 }}>
        <Monitor size={14} /> Speech is turned into text on this Mac. Text goes out only for Claude features, using your own key.
      </p>
      {del && (
        <Confirm
          title="Clear your data?"
          subtitle="History, audio, notes, meetings, chats, dictionary and snippets are erased from this Mac."
          onClose={() => setDel(false)}
          onConfirm={() => {
            setState({ history: [], notes: [], meetings: [], chats: [], dictionary: [], snippets: [], voiceProfile: null });
            toast('Data cleared');
          }}
        />
      )}
    </Page>
  );
}
