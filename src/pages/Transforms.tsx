import { useState } from 'react';
import { Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { cleanUp, getState, setSetting, setState, toast, uid, useStore, type Transform } from '../store';
import { defaultTransforms } from '../seed';
import { Confirm, Dialog, Dropdown, Hero, Info, PageFrame, Switch } from '../components/ui';
import { native } from '../native/bridge';
import { setNav } from '../nav';
import { KeyChips, useShortcutLabel } from '../settings/ShortcutsEditor';
import { allActions, bindingsOf, chordId, DEFAULT_TRANSFORM_HOTKEYS, normalize, transformAction, validateChord, type Chord } from '../shared/hotkeys';

/** rule-based stand-in used by the browser build (the desktop app runs rewrite styles with Claude) */
export function runTransform(t: Transform, text: string) {
  const base = cleanUp(text);
  if (t.name === 'Tighten' || t.name === 'Polish')
    return base
      .replace(/\b(really|very|just|basically|actually|kind of|sort of)\s+/gi, '')
      .replace(/\bin order to\b/gi, 'to')
      .replace(/\s+/g, ' ');
  if (t.name === 'Structured prompt' || t.name === 'Prompt Engineer') return `**Title** ${base.split(/[.!?]/)[0]}\n**Goal** ${base}\n**Context** Background the model should know.\n**Output** Short bullet points.`;
  return `${base}`;
}

const COMBOS: Chord[] = [...'123456789'.split('').map((d) => ['opt', d]), ...'123456789'.split('').map((d) => ['ctrl', 'opt', d])];

export default function Transforms() {
  const transforms = useStore((s) => s.transforms);
  const optIn = useStore((s) => s.settings.transformsOptIn as boolean);
  const autoApply = useStore((s) => s.settings.autoApply as boolean);
  const autoT = useStore((s) => s.settings.autoApplyTransform as string);
  const hotkeys = useStore((s) => s.hotkeys);
  const changesKey = useShortcutLabel('viewChanges');
  const [editor, setEditor] = useState<null | { edit?: Transform }>(null);
  const [reset, setReset] = useState(false);
  const [tryIt, setTryIt] = useState(false);

  return (
    <PageFrame
      title={
        <>
          Rewrite styles <span className="badge badge-dark">Beta</span>
        </>
      }
      cta={
        <div className="row-gap" style={{ gap: 12 }}>
          <span className="row-gap" style={{ gap: 8 }}>
            Enabled <Info tip="When on, a shortcut rewrites the text you have selected." />
          </span>
          <Switch on={optIn} onChange={(v) => setSetting('transformsOptIn', v)} label="Enable rewrite styles" />
          <button className="chip-row" onClick={() => (changesKey ? toast(`Press ${changesKey} after a rewrite to see old and new side by side`) : setNav({ modal: 'shortcuts' }))}>
            {changesKey ? <KeyChips chord={bindingsOf(hotkeys, 'viewChanges')[0]} /> : <span style={{ paddingLeft: 12 }}>Pick a key</span>} shows the last rewrite
          </button>
        </div>
      }
    >
      <div className={`tf-body ${optIn ? '' : 'settings-disabled'}`}>
        <Hero
          palette="ocean"
          title="Rewrite text in any app"
          desc={
            <>
              Select something, press a style's keys,
              <br />
              and Claude reworks it in place.
            </>
          }
          cta={
            <>
              <button className="btn btn-lumen" onClick={() => setTryIt(true)}>
                Try one
              </button>
              <button className="btn" style={{ color: 'var(--on-dark)' }} onClick={() => toast('Select text anywhere and press a style\'s keys. If nothing is selected, your latest dictation is rewritten.')}>
                Show me how
              </button>
            </>
          }
        >
          <div className="app-orbs" aria-hidden>
            {['A', 'N', 'M', 'S', 'C', 'G', 'L'].map((l, i) => (
              <span key={l} className={`orb o${i}`}>
                {l}
              </span>
            ))}
          </div>
        </Hero>
        <div className="tf-row">
          <div>
            <div className="tf-row-title">Rewrite every dictation</div>
            <div className="small">Pick one style and it runs on each dictation before pasting.</div>
          </div>
          <div className="row-gap" style={{ gap: 12 }}>
            <Info tip={autoApply ? 'This style runs on each dictation' : 'Switch this on to pick a style.'} />
            <Dropdown value={autoT} options={transforms.map((t) => t.name)} disabled={!autoApply} onChange={(v) => setSetting('autoApplyTransform', v)} width={300} />
            <Switch on={autoApply} onChange={(v) => setSetting('autoApply', v)} label="Rewrite every dictation" />
          </div>
        </div>
        <div className="tf-about">
          <h2 className="serif" style={{ fontSize: 28, lineHeight: '32px' }}>
            Your styles
          </h2>
          <div className="row-gap" style={{ gap: 16 }}>
            <button className="btn btn-ghost" onClick={() => setReset(true)}>
              <RotateCcw size={18} /> Restore built-ins
            </button>
            {transforms.length < 9 && (
              <button className="btn btn-primary" onClick={() => setEditor({})}>
                New style
              </button>
            )}
          </div>
        </div>
        <div className="tf-cards">
          {transforms.map((t) => (
            <button key={t.id} className="tf-card" onClick={() => setEditor({ edit: t })}>
              {bindingsOf(hotkeys, `transform:${t.id}`)[0] ? <KeyChips chord={bindingsOf(hotkeys, `transform:${t.id}`)[0]} /> : <span className="muted small">No keys</span>}
              <div className="tf-title">{t.name}</div>
              <div className="muted ellipsis">{t.description}</div>
            </button>
          ))}
          <button className="tf-card" onClick={() => setEditor({})}>
            <span className="plus-circle">
              <Plus size={12} />
            </span>
            <div className="tf-title">New style</div>
            <div className="muted">Write the instructions yourself</div>
          </button>
        </div>
        <div style={{ height: 120 }} />
      </div>
      {editor && <TransformEditor edit={editor.edit} onClose={() => setEditor(null)} />}
      {tryIt && <TryIt onClose={() => setTryIt(false)} />}
      {reset && (
        <Confirm
          title="Restore the built-in styles?"
          subtitle="Tighten and Structured prompt return to how they shipped. Styles you made are deleted."
          confirm="Restore"
          onClose={() => setReset(false)}
          onConfirm={() => {
            const t = defaultTransforms();
            setState((s) => {
              const hk = Object.fromEntries(Object.entries(s.hotkeys).filter(([k]) => !k.startsWith('transform:')));
              for (const x of t) hk[`transform:${x.id}`] = structuredClone(DEFAULT_TRANSFORM_HOTKEYS[x.id] ?? []);
              return { transforms: t, hotkeys: hk };
            });
            toast('Built-in styles restored');
          }}
        />
      )}
    </PageFrame>
  );
}

function TryIt({ onClose }: { onClose: () => void }) {
  const transforms = useStore((s) => s.transforms);
  const [name, setName] = useState(transforms[0]?.name ?? 'Tighten');
  const [text, setText] = useState('so um basically I really think we should actually move the meeting to friday in order to give everyone more time');
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  const t = transforms.find((x) => x.name === name)!;
  const run = async () => {
    if (!t) return;
    if (!native) return setResult(runTransform(t, text));
    setBusy(true);
    const r = await native.invoke('ai:transform', { text, prompt: t.prompt, name: t.name });
    setBusy(false);
    if (r.ok) setResult(r.text ?? '');
    else toast(r.error ?? 'The rewrite did not work', { tone: 'error' });
  };
  return (
    <Dialog
      title="Try a rewrite style"
      subtitle="Paste or type something, choose a style, press Run."
      onClose={onClose}
      width={560}
      actions={
        <button className="btn btn-primary" disabled={busy || !text.trim()} onClick={run}>
          {busy ? 'Running…' : 'Run'}
        </button>
      }
    >
      <Dropdown value={name} options={transforms.map((x) => x.name)} onChange={(v) => (setName(v), setResult(''))} align="left" />
      <textarea className="field" style={{ minHeight: 100 }} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="caps muted">Result</div>
      <div className="tf-result">{result || <span className="muted">The rewrite shows up here.</span>}</div>
    </Dialog>
  );
}

function TransformEditor({ edit, onClose }: { edit?: Transform; onClose: () => void }) {
  const transforms = useStore((s) => s.transforms);
  const [name, setName] = useState(edit?.name ?? '');
  const hotkeys = useStore((s) => s.hotkeys);
  const [id] = useState(() => edit?.id ?? uid());
  const cur = bindingsOf(hotkeys, `transform:${id}`)[0];
  const [keys, setKeys] = useState(cur ? chordId(cur) : '');
  const [prompt, setPrompt] = useState(edit?.prompt ?? '');
  const [del, setDel] = useState(false);
  const action = transformAction({ id, name: name || 'This style' });
  const others = { ...hotkeys, [action.id]: [] };
  const conflict = keys ? validateChord(action, keys.split('+'), others, allActions([...transforms.filter((t) => t.id !== id), { id, name }])) : null;
  const options = [...new Set([...(cur ? [chordId(cur)] : []), ...COMBOS.map((c) => chordId(c))])];
  const save = () => {
    if (!name.trim()) return toast('Name the style first', { tone: 'error' });
    const t: Transform = {
      id,
      name: name.trim(),
      prompt,
      description: edit?.builtin ? edit.description : prompt.split(/\s+/).slice(0, 7).join(' ') + (prompt ? '...' : ''),
      keys: [],
      builtin: edit?.builtin,
    };
    setState((s) => ({
      transforms: edit ? s.transforms.map((x) => (x.id === edit.id ? t : x)) : [...s.transforms, t],
      hotkeys: { ...s.hotkeys, [`transform:${id}`]: keys ? [normalize(keys.split('+'))] : [] },
    }));
    if (edit && edit.name !== t.name && getState().settings.autoApplyTransform === edit.name) setSetting('autoApplyTransform', t.name);
    toast('Saved');
    onClose();
  };
  const sample = 'so basically I think the report is good but it is kind of long';
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="tf-editor" role="dialog" aria-modal="true">
        <div className="tf-left">
          <h2 className="dialog-title">{edit ? edit.name : 'New style'}</h2>
          <p className="muted">A name, optional keys, and plain instructions for how to rework the text.</p>
          <div className="tf-example">
            <div className="caps muted">Before</div>
            <p>{sample}</p>
            <div className="caps muted" style={{ marginTop: 12 }}>
              After
            </div>
            <p>{runTransform({ id: '', name: edit?.name ?? 'Tighten', description: '', prompt, keys: [] }, sample)}</p>
          </div>
        </div>
        <div className="tf-right">
          <div className="tf-reset-row">
            <span className="muted small">{edit ? 'Editing' : 'New style'}</span>
            <button className="icon-btn" aria-label="Close" onClick={onClose}>
              <X size={20} />
            </button>
          </div>
          <div className="tf-scroll">
            <label className="tf-field">
              <span className="field-label">Name</span>
              <input className="field" placeholder="Friendly reply" value={name} onChange={(e) => setName(e.target.value)} disabled={edit?.builtin} />
            </label>
            <div className="tf-field">
              <span className="field-label">Keys</span>
              <Dropdown
                value={keys}
                align="left"
                options={[{ value: '', label: 'None' }, ...options.map((c) => ({ value: c, label: <KeyChips chord={c.split('+')} small /> }))]}
                onChange={setKeys}
              />
              {conflict && <span className="small" style={{ color: 'var(--destructive)' }}>{conflict}</span>}
              <button className="link small" style={{ alignSelf: 'flex-start' }} onClick={() => setNav({ modal: 'shortcuts' })}>
                All keys and combos
              </button>
            </div>
            <label className="tf-field">
              <span className="field-label">Instructions</span>
              <textarea className="field" placeholder="For example: make it warmer and cut it to three sentences" value={prompt} onChange={(e) => setPrompt(e.target.value)} />
            </label>
          </div>
          <div className="dialog-actions" style={{ justifyContent: 'space-between' }}>
            {edit && !edit.builtin ? (
              <button className="btn btn-ghost" style={{ color: 'var(--destructive)' }} onClick={() => setDel(true)}>
                <Trash2 size={16} /> Delete
              </button>
            ) : (
              <span />
            )}
            <div className="row-gap" style={{ gap: 12 }}>
              <button className="btn btn-secondary" onClick={onClose}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={save} disabled={!!conflict}>
                Save
              </button>
            </div>
          </div>
        </div>
      </div>
      {del && edit && (
        <Confirm
          title={`Delete ${edit.name}?`}
          onClose={() => setDel(false)}
          onConfirm={() => {
            setState((s) => {
              const hk = { ...s.hotkeys };
              delete hk[`transform:${edit.id}`];
              return { transforms: s.transforms.filter((t) => t.id !== edit.id), hotkeys: hk };
            });
            onClose();
          }}
        />
      )}
    </div>
  );
}
