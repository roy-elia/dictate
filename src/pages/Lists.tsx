import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { setNav, useNav } from '../nav';
import { ArrowRight, ArrowUpDown, Pencil, Star, Trash2 } from 'lucide-react';
import { setState, toast, uid, useStore, type DictWord, type Scope, type Snippet } from '../store';
import { Confirm, Dialog, Hero, MenuButton, PageFrame, SearchToggle, Switch, Tabs } from '../components/ui';

type TabId = 'all' | 'personal' | 'team';
type Sort = 'Newest' | 'Oldest' | 'A to Z' | 'Starred on top';

function useListChrome(placeholder: string, sorts: Sort[]) {
  const [tab, setTab] = useState<TabId>('all');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>('Newest');
  const tabs = (
    <Tabs
      tabs={[
        { id: 'all', label: 'All' },
      ]}
      value={tab}
      onChange={setTab}
      utils={
        <>
          <SearchToggle value={q} onChange={setQ} placeholder={placeholder} />
          <MenuButton
            tip="Sort"
            trigger={<ArrowUpDown size={18} className="muted" />}
            items={sorts.map((s) => ({ label: s === sort ? `✓  ${s}` : s, run: () => setSort(s) }))}
          />
        </>
      }
    />
  );
  return { tab, q, sort, tabs };
}

/** "New word" / "New snippet" from the menu bar opens the Add dialog */
function useAddRequest(open: () => void) {
  const add = useNav((n) => !!n.add);
  useEffect(() => {
    if (!add) return;
    setNav({ add: false });
    open();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [add]);
}

function sortItems<T extends { created: number; starred?: boolean }>(items: T[], sort: Sort, key: (t: T) => string) {
  const out = [...items];
  if (sort === 'Newest') out.sort((a, b) => b.created - a.created);
  if (sort === 'Oldest') out.sort((a, b) => a.created - b.created);
  if (sort === 'A to Z') out.sort((a, b) => key(a).localeCompare(key(b)));
  if (sort === 'Starred on top') out.sort((a, b) => Number(!!b.starred) - Number(!!a.starred) || b.created - a.created);
  return out;
}

function highlight(text: string, q: string): ReactNode {
  if (!q) return text;
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

/* ================================================================== Dictionary */
export function Dictionary() {
  const words = useStore((s) => s.dictionary);
  const heroHidden = useStore((s) => s.dismissed.dictionaryHero);
  const { tab, q, sort, tabs } = useListChrome('Find a word', ['Starred on top', 'Newest', 'Oldest', 'A to Z']);
  const [modal, setModal] = useState<null | { edit?: DictWord; preset?: string }>(null);
  useAddRequest(() => setModal({}));
  const [del, setDel] = useState<DictWord | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const list = useMemo(
    () =>
      sortItems(
        words.filter((w) => (tab === 'all' || w.scope === tab) && (!q || `${w.misspelling ?? ''} ${w.word}`.toLowerCase().includes(q.toLowerCase()))),
        sort,
        (w) => w.word,
      ),
    [words, tab, q, sort],
  );

  const importFile = async (f: File) => {
    const text = await f.text();
    const items: DictWord[] = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const [a, b] = l.split(/\s*(?:,|->|→)\s*/);
        return b ? { id: uid(), misspelling: a, word: b, scope: 'personal', created: Date.now() } : { id: uid(), word: a, scope: 'personal', created: Date.now() };
      });
    if (!items.length) return toast('That file has no words Dictate can read', { tone: 'error' });
    setState((s) => ({ dictionary: [...items, ...s.dictionary] }));
    toast(`Imported ${items.length} words`);
  };

  return (
    <PageFrame
      title="Dictionary"
      cta={
        <div className="row-gap" style={{ gap: 8 }}>
          <button className="btn btn-primary" onClick={() => file.current?.click()}>
            Import
          </button>
          <button className="btn btn-primary" onClick={() => setModal({})}>
            New word
          </button>
          <input ref={file} type="file" accept=".txt,.csv" hidden onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])} />
        </div>
      }
      tabs={tabs}
    >
      <div className="list-body">
        {!heroHidden && (
          <Hero
            palette="amber"
            title={
              <>
                Names and jargon, <em>spelled right</em>.
              </>
            }
            desc={
              <>
                Add a word here or correct it once in a dictation. From then on <b>people, products and odd spellings</b> are written your way, in dictations and meetings alike.
              </>
            }
            wide
            onClose={() => setState((s) => ({ dismissed: { ...s.dismissed, dictionaryHero: true } }))}
            cta={
              <>
                <button className="btn btn-lumen btn-lg-chip" onClick={() => setModal({})}>
                  Add a word
                </button>
                {['Priya', 'Mateo', 'Kubernetes', 'Figma'].map((w) => (
                  <button key={w} className="btn btn-frost btn-lg-chip" onClick={() => setModal({ preset: w })}>
                    {w}
                  </button>
                ))}
              </>
            }
          />
        )}
        {list.length > 0 ? (
          <div className="table">
            {list.map((w) => (
              <div className="row" key={w.id}>
                <p className="list-text">
                  {w.misspelling ? (
                    <>
                      {highlight(w.misspelling, q)} <ArrowRight size={14} className="inline-arrow" /> {highlight(w.word, q)}
                    </>
                  ) : (
                    highlight(w.word, q)
                  )}
                </p>
                <div className="row-actions">
                  <button className="icon-btn" data-tip="Edit" onClick={() => setModal({ edit: w })}>
                    <Pencil size={16} />
                  </button>
                  <button className="icon-btn" data-tip="Delete" onClick={() => setDel(w)}>
                    <Trash2 size={16} />
                  </button>
                  <button
                    className="icon-btn"
                    data-tip={w.starred ? 'Unstar' : 'Star'}
                    onClick={() => setState((s) => ({ dictionary: s.dictionary.map((x) => (x.id === w.id ? { ...x, starred: !x.starred } : x)) }))}
                  >
                    <Star size={16} fill={w.starred ? '#e8a800' : 'none'} color={w.starred ? '#e8a800' : 'currentColor'} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          (q || tab !== 'all') && (
            <div className="empty-container">
              <b>Nothing here</b>
              <span className="muted">{q ? 'No word matches that search' : 'The list is empty'}</span>
            </div>
          )
        )}
      </div>
      {modal && <WordModal edit={modal.edit} preset={modal.preset} onClose={() => setModal(null)} />}
      {del && (
        <Confirm
          title="Remove this word?"
          subtitle={`'${del.misspelling ? `${del.misspelling} → ${del.word}` : del.word}' is removed from your dictionary.`}
          onClose={() => setDel(null)}
          onConfirm={() => {
            setState((s) => ({ dictionary: s.dictionary.filter((x) => x.id !== del.id) }));
            toast(`"${del.word}" deleted`);
          }}
        />
      )}
    </PageFrame>
  );
}

function WordModal({ edit, preset, onClose }: { edit?: DictWord; preset?: string; onClose: () => void }) {
  const [replace, setReplace] = useState(!!edit?.misspelling);
  const [mis, setMis] = useState(edit?.misspelling ?? '');
  const [word, setWord] = useState(edit?.word ?? preset ?? '');
  const team = edit?.scope === 'team';
  const save = () => {
    if (!word.trim() || (replace && !mis.trim())) return;
    const item: DictWord = {
      id: edit?.id ?? uid(),
      word: word.trim(),
      misspelling: replace ? mis.trim() : undefined,
      scope: team ? 'team' : 'personal',
      created: edit?.created ?? Date.now(),
      starred: edit?.starred,
    };
    setState((s) => ({ dictionary: edit ? s.dictionary.map((x) => (x.id === edit.id ? item : x)) : [item, ...s.dictionary] }));
    toast(edit ? `Saved "${item.word}"` : replace ? `"${item.misspelling}" will now be written "${item.word}"` : `"${item.word}" is in your dictionary`);
    onClose();
  };
  return (
    <Dialog
      title={edit ? 'Change word' : 'New word'}
      onClose={onClose}
      width={520}
      actions={
        <>
          <button className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={save} disabled={!word.trim() || (replace && !mis.trim())}>
            {edit ? 'Save' : 'Add'}
          </button>
        </>
      }
    >
      <div className="field-label">
        <span>Replace a wrong spelling</span>
        <Switch on={replace} onChange={setReplace} label="Replace a wrong spelling" />
      </div>
      <div className="row-gap" style={{ gap: 12 }}>
        {replace && (
          <>
            <input className="field" autoFocus placeholder="Misspelling" value={mis} onChange={(e) => setMis(e.target.value)} />
            <ArrowRight size={18} className="muted" style={{ flexShrink: 0 }} />
          </>
        )}
        <input
          className="field"
          autoFocus={!replace}
          placeholder={replace ? 'Write it as' : 'Word or name'}
          value={word}
          maxLength={120}
          onChange={(e) => setWord(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && save()}
        />
      </div>
    </Dialog>
  );
}

/* ================================================================== Snippets */
export function Snippets() {
  const snippets = useStore((s) => s.snippets);
  const heroHidden = useStore((s) => s.dismissed.snippetsHero);
  const { tab, q, sort, tabs } = useListChrome('Find a snippet', ['Newest', 'Oldest', 'A to Z']);
  const [modal, setModal] = useState<null | { edit?: Snippet; preset?: { trigger: string; expansion: string } }>(null);
  useAddRequest(() => setModal({}));
  const [del, setDel] = useState<Snippet | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const list = useMemo(
    () =>
      sortItems(
        snippets.filter((s) => (tab === 'all' || s.scope === tab) && (!q || `${s.trigger} ${s.expansion}`.toLowerCase().includes(q.toLowerCase()))),
        sort,
        (s) => s.trigger,
      ),
    [snippets, tab, q, sort],
  );
  const EX = [
    { trigger: 'my calendar link', expansion: 'https://example.com/book-a-call' },
    { trigger: 'make it shorter', expansion: 'Cut this down to the key points...' },
    { trigger: 'checking in', expansion: 'Hi, any news on the note I sent last week?' },
  ];

  return (
    <PageFrame
      title="Snippets"
      cta={
        <div className="row-gap" style={{ gap: 8 }}>
          <button className="btn btn-primary" onClick={() => file.current?.click()}>
            Import
          </button>
          <button className="btn btn-primary" onClick={() => setModal({})}>
            New snippet
          </button>
          <input
            ref={file}
            type="file"
            accept=".txt,.csv"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const items: Snippet[] = (await f.text())
                .split(/\r?\n/)
                .map((l) => l.split(/\s*(?:,|->|→)\s*/))
                .filter((p) => p.length >= 2 && p[0])
                .map(([t, ...rest]) => ({ id: uid(), trigger: t.trim(), expansion: rest.join(', ').trim(), scope: 'personal' as Scope, created: Date.now() }));
              if (!items.length) return toast('That file has no snippets Dictate can read', { tone: 'error' });
              setState((s) => ({ snippets: [...items, ...s.snippets] }));
              toast(`Imported ${items.length} snippets`);
            }}
          />
        </div>
      }
      tabs={tabs}
    >
      <div className="list-body">
        {!heroHidden && (
          <Hero
            palette="night"
            title={
              <>
                Say a cue, <em>get the full text</em>.
              </>
            }
            desc="Links, sign-offs, addresses, long prompts: store them once, then speak a short trigger to drop them in."
            onClose={() => setState((s) => ({ dismissed: { ...s.dismissed, snippetsHero: true } }))}
          >
            <div className="snip-examples">
              {EX.map((e) => (
                <button key={e.trigger} className="snip-ex" onClick={() => setModal({ preset: e })}>
                  <span className="btn btn-frost btn-lg-chip">
                    <i>“{e.trigger}”</i>
                  </span>
                  <ArrowRight size={14} />
                  <span className="btn btn-frost btn-lg-chip">{e.expansion}</span>
                </button>
              ))}
            </div>
            <div className="hero-cta">
              <button className="btn btn-lumen btn-lg-chip" onClick={() => setModal({})}>
                Add a snippet
              </button>
            </div>
          </Hero>
        )}
        {list.length > 0 ? (
          <div className="table">
            {list.map((s) => (
              <div className="row" key={s.id}>
                <p className="list-text ellipsis">
                  {highlight(s.trigger, q)} <ArrowRight size={14} className="inline-arrow" /> {highlight(s.expansion, q)}
                </p>
                <div className="row-actions">
                  <button className="icon-btn" data-tip="Edit" onClick={() => setModal({ edit: s })}>
                    <Pencil size={16} />
                  </button>
                  <button className="icon-btn" data-tip="Delete" onClick={() => setDel(s)}>
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          (q || tab !== 'all') && (
            <div className="empty-container">
              <b>Nothing here</b>
              <span className="muted">{q ? 'No snippet matches that search' : 'The list is empty'}</span>
            </div>
          )
        )}
      </div>
      {modal && <SnippetModal edit={modal.edit} preset={modal.preset} onClose={() => setModal(null)} />}
      {del && (
        <Confirm
          title="Remove this snippet?"
          subtitle={`'${del.trigger}' stops expanding and is removed.`}
          onClose={() => setDel(null)}
          onConfirm={() => {
            setState((s) => ({ snippets: s.snippets.filter((x) => x.id !== del.id) }));
            toast(`"${del.trigger}" deleted`);
          }}
        />
      )}
    </PageFrame>
  );
}

const MAX = 4000;
function SnippetModal({ edit, preset, onClose }: { edit?: Snippet; preset?: { trigger: string; expansion: string }; onClose: () => void }) {
  const [trigger, setTrigger] = useState(edit?.trigger ?? preset?.trigger ?? '');
  const [exp, setExp] = useState(edit?.expansion ?? preset?.expansion ?? '');
  const team = edit?.scope === 'team';
  const ok = trigger.trim() && exp.trim() && exp.length <= MAX;
  const save = () => {
    if (!ok) return toast('Fill in both the trigger and the text', { tone: 'error' });
    const item: Snippet = { id: edit?.id ?? uid(), trigger: trigger.trim(), expansion: exp.trim(), scope: team ? 'team' : 'personal', created: edit?.created ?? Date.now() };
    setState((s) => ({ snippets: edit ? s.snippets.map((x) => (x.id === edit.id ? item : x)) : [item, ...s.snippets] }));
    toast(edit ? `Saved "${item.trigger}"` : `Say "${item.trigger}" to use it`);
    onClose();
  };
  return (
    <Dialog
      title={edit ? 'Change snippet' : 'New snippet'}
      onClose={onClose}
      width={640}
      actions={
        <>
          <button className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" disabled={!ok} onClick={save}>
            {edit ? 'Save' : 'Add'}
          </button>
        </>
      }
    >
      <input className="field" autoFocus placeholder="Trigger phrase" value={trigger} onChange={(e) => setTrigger(e.target.value)} />
      <textarea
        className="field"
        rows={10}
        placeholder="Text to insert ({name}, {email}, {date} and {time} work here)"
        value={exp}
        onChange={(e) => setExp(e.target.value)}
        onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === 'Enter' && save()}
      />
      <div className="counter" style={{ color: exp.length > MAX ? 'var(--destructive)' : undefined }}>
        {exp.length}/{MAX}
      </div>
    </Dialog>
  );
}
