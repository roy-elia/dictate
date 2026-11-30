import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, EllipsisVertical, FileAudio, Flag, Pause, Pencil, Play, Redo2, RotateCw, Search, Trash2, Undo2, X } from 'lucide-react';
import { applyDictionaryAndSnippets, cleanUp, getState, setState, toast, uid, useStats, useStore, type HistoryItem } from '../store';
import { correctedWords, wordCount } from '../shared/textPipeline';
import { native } from '../native/bridge';
import { useShortcutLabel } from '../settings/ShortcutsEditor';
import { go, setNav } from '../nav';
import { Confirm, Dialog, Hero, MenuButton, PageFrame } from '../components/ui';

export const fmtTime = (ts: number) =>
  new Date(ts).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(' ', '').toLowerCase();

export function dayLabel(ts: number) {
  const d = new Date(ts);
  const t = new Date();
  const y = new Date();
  y.setDate(t.getDate() - 1);
  if (d.toDateString() === t.toDateString()) return 'Today';
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

export function compact(n: number) {
  return n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K` : String(n);
}

export default function Home() {
  const user = useStore((s) => s.user);
  const history = useStore((s) => s.history);
  const totals = useStats();
  const ptt = useShortcutLabel('ptt');
  const hands = useShortcutLabel('handsfree');
  const [q, setQ] = useState('');
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const groups = useMemo(() => {
    const items = [...history]
      .sort((a, b) => b.ts - a.ts)
      .filter((h) => !q || (q.toLowerCase() === 'flagged' ? !!h.flagged : `${h.text} ${h.flagNote ?? ''}`.toLowerCase().includes(q.toLowerCase())));
    const m = new Map<string, HistoryItem[]>();
    for (const h of items) {
      const k = dayLabel(h.ts);
      m.set(k, [...(m.get(k) ?? []), h]);
    }
    return [...m.entries()];
  }, [history, q]);

  const flat = groups.flatMap(([, items]) => items);
  const onKey = (e: React.KeyboardEvent) => {
    const i = flat.findIndex((h) => h.id === selected);
    if (e.key === 'ArrowDown' || e.key === 'j') setSelected(flat[Math.min(flat.length - 1, i + 1)]?.id ?? null);
    else if (e.key === 'ArrowUp' || e.key === 'k') setSelected(flat[Math.max(0, i - 1)]?.id ?? null);
    else if (e.key === 'Escape') setSelected(null);
    else if (e.key === 'Enter' && selected) copyText(flat[i].text);
    else return;
    e.preventDefault();
  };

  return (
    <PageFrame title={user.firstName ? `Hi ${user.firstName}` : 'Your dictations'} maxWidth={1020}>
      <div className="home-columns">
        <div className="home-primary">
          <Hero
            palette="cinema"
            title={
              <>
                Tune how <em>each app</em> reads
              </>
            }
            desc="Loose and lowercase for chat, tidy sentences for email. Set it once per app."
            cta={
              <span className="coach">
                <button className="btn btn-lumen" onClick={() => go('style')}>
                  Open Style
                </button>
                <span className="coach-dot" aria-hidden />
              </span>
            }
            style={{ minHeight: 183, justifyContent: 'center' }}
          />
          <section className="history" tabIndex={0} onKeyDown={onKey} aria-label="Dictation history">
            {groups.length === 0 && (
              <>
                <div className="history-header">
                  <span className="caps">Today</span>
                  <SearchBox q={q} setQ={setQ} searching={searching} setSearching={setSearching} />
                </div>
                <div className="empty-card">
                  <div className="empty-title">{q ? `Nothing matches "${q}"` : 'Nothing dictated so far'}</div>
                  {!q && (
                    <p className="muted">
                      {ptt ? `In any app, hold ${ptt} and talk` : 'Click the pill at the bottom of the screen and talk'}
                      {hands ? ` (or tap ${hands} to go hands-free)` : ''}. Everything you dictate is listed here.
                    </p>
                  )}
                </div>
              </>
            )}
            {groups.map(([label, items], gi) => (
              <div key={label}>
                <div className="history-header">
                  <span className="caps">{label}</span>
                  {gi === 0 && <SearchBox q={q} setQ={setQ} searching={searching} setSearching={setSearching} />}
                </div>
                <div className="history-section">
                  {items.map((h) => (
                    <HistoryRow key={h.id} h={h} selected={selected === h.id} onSelect={() => setSelected(h.id)} />
                  ))}
                </div>
              </div>
            ))}
            <div style={{ height: 120 }} />
          </section>
        </div>
        <aside className="home-aside">
          <button className="stats-card" onClick={() => (setNav({ insightsTab: 'usage' }), go('insights'))}>
            <div className="stat">
              <span className="stat-value">{compact(totals.words)}</span>
              <span className="stat-label">words so far</span>
            </div>
            <div className="stat">
              <span className="stat-value">{totals.wpm}</span>
              <span className="stat-label">words / min</span>
            </div>
            <div className="stat">
              <span className="stat-value">{totals.streak}</span>
              <span className="stat-label">days in a row</span>
            </div>
          </button>
        </aside>
      </div>
    </PageFrame>
  );
}

function SearchBox({ q, setQ, searching, setSearching }: { q: string; setQ: (v: string) => void; searching: boolean; setSearching: (v: boolean) => void }) {
  if (!searching)
    return (
      <button className="icon-btn" aria-label="Search dictations" onClick={() => setSearching(true)}>
        <Search size={18} className="muted" />
      </button>
    );
  return (
    <div className="search-field" style={{ textTransform: 'none', letterSpacing: 0 }}>
      <Search size={14} className="muted" />
      <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a dictation" />
      <button aria-label="Clear" onClick={() => (setQ(''), setSearching(false))}>
        <X size={14} className="muted" />
      </button>
    </div>
  );
}

function copyText(t: string) {
  navigator.clipboard?.writeText(t).then(
    () => toast('Copied'),
    () => toast('Copy failed, please retry', { tone: 'error' }),
  );
}

let currentAudio: HTMLAudioElement | null = null;

function HistoryRow({ h, selected, onSelect }: { h: HistoryItem; selected: boolean; onSelect: () => void }) {
  const [dialog, setDialog] = useState<null | 'delete' | 'report'>(null);
  const [playing, setPlaying] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(h.text);
  const [busy, setBusy] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const update = (patch: Partial<HistoryItem>) => setState((s) => ({ history: s.history.map((x) => (x.id === h.id ? { ...x, ...patch } : x)) }));
  useEffect(
    () => () => {
      audioRef.current?.pause();
    },
    [],
  );

  if (h.status === 'dismissed')
    return (
      <div className={`row hrow ${selected ? 'selected' : ''}`} onClick={onSelect}>
        <div className="h-time">{fmtTime(h.ts)}</div>
        <div className="h-text muted">
          Cancelled before it was pasted.{' '}
          <button className="link" onClick={() => (update({ status: 'ok' }), toast('Restored'))}>
            Bring it back
          </button>
        </div>
      </div>
    );

  const play = async () => {
    if (playing) {
      audioRef.current?.pause();
      window.speechSynthesis?.cancel();
      setPlaying(false);
      return;
    }
    if (native) {
      if (!h.audio) return toast('This dictation has no saved audio', { tone: 'error' });
      const bytes = await native.invoke('audio:get', { file: h.audio });
      if (!bytes) return toast('Its audio was cleared to free up space', { tone: 'error' });
      currentAudio?.pause();
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'audio/wav' }));
      const a = new Audio(url);
      audioRef.current = a;
      currentAudio = a;
      a.onended = a.onpause = () => {
        setPlaying(false);
        URL.revokeObjectURL(url);
      };
      setPlaying(true);
      a.play().catch(() => setPlaying(false));
      return;
    }
    const synth = window.speechSynthesis;
    if (!synth) return toast('This browser cannot play the audio', { tone: 'error' });
    synth.cancel();
    const u = new SpeechSynthesisUtterance(h.text);
    u.onend = () => setPlaying(false);
    setPlaying(true);
    synth.speak(u);
  };

  const hasRaw = h.original !== undefined && h.original !== (h.cleaned ?? h.text);
  const undone = h.original !== undefined && h.cleaned !== undefined && h.text === h.original;

  const saveEdit = () => {
    const next = draft.trim();
    setEditing(false);
    if (!next || next === h.text) return;
    update({ text: next, cleaned: undefined, words: wordCount(next) });
    if (!getState().settings.autoAddDictionary) return toast('Saved');
    const known = new Set(getState().dictionary.map((d) => d.word.toLowerCase()));
    const add = correctedWords(h.text, next).filter((w) => !known.has(w.word.toLowerCase()));
    if (!add.length) return toast('Saved');
    setState((s) => ({ dictionary: [...add.map((w) => ({ id: uid(), word: w.word, misspelling: w.misspelling, scope: 'personal' as const, created: Date.now(), auto: true })), ...s.dictionary] }));
    toast(`Dictionary now has ${add.map((w) => `“${w.word}”`).join(', ')}`);
  };

  const retry = async () => {
    if (native) {
      setBusy(true);
      const r = await native.invoke('ai:cleanup', { id: h.id });
      setBusy(false);
      if (!r.ok) return toast(r.error ?? 'Could not transcribe it again', { tone: 'error' });
      return toast(r.error ?? 'Transcribed again', r.error ? { tone: 'error' } : {});
    }
    update({ text: cleanUp(applyDictionaryAndSnippets(h.original ?? h.text)) });
    toast('Transcribed again');
  };

  return (
    <div className={`row hrow ${selected ? 'selected' : ''}`} onClick={onSelect}>
      <div className="h-time">{fmtTime(h.ts)}</div>
      {editing ? (
        <div className="h-text h-edit" onClick={(e) => e.stopPropagation()}>
          <textarea
            className="field"
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) saveEdit();
              if (e.key === 'Escape') (setEditing(false), setDraft(h.text));
              e.stopPropagation();
            }}
          />
          <div className="row-gap" style={{ gap: 8 }}>
            <button className="btn btn-primary btn-sm" onClick={saveEdit}>
              Save
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => (setEditing(false), setDraft(h.text))}>
              Cancel
            </button>
            <span className="small muted">⌘↩ to save</span>
          </div>
        </div>
      ) : (
        <div className={`h-text ${busy ? 'muted' : ''}`} onDoubleClick={() => (setDraft(h.text), setEditing(true))}>
          {busy ? 'Transcribing again…' : h.text}
          {h.app && <span className="h-app small muted"> · {h.app}</span>}
        </div>
      )}
      <div className="row-actions">
        <button className="icon-btn lg" data-tip={playing ? 'Pause' : 'Listen'} aria-label="Listen" onClick={play}>
          {playing ? <Pause size={20} strokeWidth={1.8} /> : <Play size={20} strokeWidth={1.8} />}
        </button>
        <button className="icon-btn lg" data-tip="Copy text" aria-label="Copy text" onClick={() => copyText(h.text)}>
          <Copy size={20} strokeWidth={1.8} />
        </button>
        <button className={`icon-btn lg ${h.flagged ? 'active' : ''}`} data-tip={h.flagged ? (h.flagNote ? `Flagged: ${h.flagNote.slice(0, 60)} (click to clear)` : 'Flagged (click to clear)') : 'Flag as wrong'} aria-label="Flag as wrong" onClick={() => (h.flagged ? (update({ flagged: false, flagNote: undefined }), toast('Flag removed')) : setDialog('report'))}>
          <Flag size={20} strokeWidth={1.8} />
        </button>
        <MenuButton
          large
          className="icon-btn lg"
          tip="More"
          trigger={<EllipsisVertical size={20} strokeWidth={1.8} />}
          items={[
            { label: 'Edit text', icon: <Pencil size={18} />, run: () => (setDraft(h.text), setEditing(true)) },
            {
              label: undone ? 'Use Claude\'s version' : 'Back to what I said',
              icon: undone ? <Redo2 size={18} /> : <Undo2 size={18} />,
              run: () => {
                if (undone) return update({ text: h.cleaned!, cleaned: undefined });
                if (!hasRaw) return toast('Claude did not change this one');
                update({ cleaned: h.text, text: h.original! });
              },
            },
            { label: 'Transcribe again', icon: <RotateCw size={18} />, run: () => void retry() },
            { label: 'Delete', icon: <Trash2 size={18} />, danger: true, run: () => setDialog('delete') },
            {
              label: 'Save audio as file',
              icon: <FileAudio size={18} />,
              run: async () => {
                if (!native) return toast('Only the desktop app keeps audio', { tone: 'error' });
                if (!h.audio) return toast('This dictation has no saved audio', { tone: 'error' });
                const r = await native.invoke('audio:extract', { file: h.audio, name: `Dictate ${new Date(h.ts).toISOString().slice(0, 16).replace(':', '-')}` });
                if (r.ok) toast(`Saved ${r.path}`);
              },
            },
          ]}
        />
      </div>
      {dialog === 'delete' && (
        <Confirm
          title="Delete this dictation?"
          subtitle="The text and audio are erased from this Mac for good."
          onClose={() => setDialog(null)}
          onConfirm={() => {
            setState((s) => ({ history: s.history.filter((x) => x.id !== h.id) }));
            toast('Deleted');
          }}
        />
      )}
      {dialog === 'report' && <ReportDialog onClose={() => setDialog(null)} onSend={(note) => update({ flagged: true, flagNote: note.trim() || undefined })} />}
    </div>
  );
}

function ReportDialog({ onClose, onSend }: { onClose: () => void; onSend: (note: string) => void }) {
  const [text, setText] = useState('');
  return (
    <Dialog
      title="Flag as wrong"
      subtitle="Your note is stored with this dictation. Search Home for “flagged” to see them all. A word that keeps going wrong belongs in the dictionary."
      onClose={onClose}
      actions={
        <button
          className="btn btn-primary"
          onClick={() => {
            onSend(text);
            onClose();
            toast('Flagged');
          }}
        >
          Flag
        </button>
      }
    >
      <textarea className="field" style={{ width: 460 }} placeholder="What should it have said? (optional)" value={text} onChange={(e) => setText(e.target.value)} />
    </Dialog>
  );
}
