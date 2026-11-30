import { useState } from 'react';
import { getNav, setNav } from '../nav';
import { setSetting, setState, useStore } from '../store';
import { Hero, PageFrame, Tabs } from '../components/ui';

type TabId = 'personal' | 'work' | 'email' | 'other' | 'cleanup';
const OPTIONS = [
  { id: 'formal', title: 'Proper.', sub: 'Capitals, every full stop' },
  { id: 'casual', title: 'Relaxed', sub: 'Capitals, fewer stops and commas' },
  { id: 'very', title: 'all lowercase', sub: 'No capitals, fewer stops and commas' },
  { id: 'excited', title: 'Upbeat!', sub: 'Full stops turn into !' },
];
const BANNER: Record<Exclude<TabId, 'cleanup'>, string> = {
  personal: 'Used in Messages, WhatsApp and other chat with friends',
  work: 'Used in Slack, Teams and other work chat',
  email: 'Used in Mail, Outlook, Gmail and similar',
  other: 'Used everywhere else',
};
const SAMPLE = {
  personal: ['Running ten minutes late. Grab us a table by the window?', 'Will do, no rush.'],
  work: ['The draft deck is in the shared folder. Can you check the numbers on slide 4 before noon?', 'Looking now.'],
  email: ['Hi Sam,', 'I went through the proposal this morning and I like the direction. Do you have half an hour on Tuesday to walk me through the costs?', 'Thanks,', 'Jordan'],
  other: ['Weekend list: fix the gate, return the library books, and bake bread for Sunday.'],
};

export function styleText(t: string, style: string) {
  if (style === 'formal') return t;
  if (style === 'casual') return t.replace(/[.](?=\s|$)/g, '').replace(/,/g, '');
  if (style === 'very') return t.replace(/[.](?=\s|$)/g, '').replace(/,/g, '').toLowerCase();
  if (style === 'excited') return t.replace(/\.(?=\s|$)/g, '!');
  return t;
}

export default function Style() {
  const [tab, setTab] = useState<TabId>(() => {
    const t = getNav().styleTab as TabId | undefined;
    if (t) setNav({ styleTab: undefined });
    return t ?? 'personal';
  });
  const styles = useStore((s) => s.styles);
  const level = useStore((s) => s.settings.autoCleanup as string);
  const opts = tab === 'personal' ? OPTIONS : OPTIONS.filter((o) => o.id !== 'very');
  return (
    <PageFrame
      title="Style"
      tabs={
        <Tabs
          style={{ marginBottom: 0 }}
          tabs={[
            { id: 'personal', label: 'Friends' },
            { id: 'work', label: 'Work chat' },
            { id: 'email', label: 'Email' },
            { id: 'other', label: 'Everything else' },
            {
              id: 'cleanup',
              label: (
                <>
                  Clean-up <span className="badge badge-dark">Beta</span>
                </>
              ),
            },
          ]}
          value={tab}
          onChange={setTab}
        />
      }
    >
      <div style={{ paddingTop: 24 }}>
        {tab === 'cleanup' ? (
          <>
            <Hero
              palette="paper"
              titleSize="md"
              title="How much should Dictate tidy up?"
              desc="This level applies in every app. What you actually said is kept, so “Back to what I said” in the ⋮ menu on Home can always restore it."
            />
            <div className="cleanup-cards">
              {[
                { id: 'None', d: 'Word for word. Only dictionary spellings change.', ex: 'so um I think we should move the launch to friday' },
                { id: 'Light', d: 'Drops ums and ahs and the odd false start.', ex: 'so I think we should move the launch to friday' },
                { id: 'Medium', d: 'Also adds punctuation, capitals and paragraphs.', ex: 'So I think we should move the launch to Friday.' },
                { id: 'High', d: 'Also straightens out long, wandering sentences.', ex: 'Let’s move the launch to Friday.' },
              ].map((c) => (
                <button key={c.id} className={`cleanup-card ${level === c.id ? 'selected' : ''}`} onClick={() => setSetting('autoCleanup', c.id)}>
                  <div className="serif" style={{ fontSize: 28, lineHeight: '28px' }}>
                    {c.id}
                  </div>
                  <p className="muted">{c.d}</p>
                  <div className="cleanup-ex">“{c.ex}”</div>
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <Hero palette="paper" titleSize="md" title={BANNER[tab]} desc="A style only touches punctuation and capitals. Your words stay exactly as spoken." />
            <div className="style-cards">
              {opts.map((o) => {
                const active = styles[tab] === o.id;
                return (
                  <button
                    key={o.id}
                    className={`style-card ${active ? 'selected' : ''}`}
                    aria-pressed={active}
                    onClick={() => setState((s) => ({ styles: { ...s.styles, [tab]: o.id } }))}
                  >
                    <div className="style-card-head">
                      <div className="style-title">{o.title}</div>
                      <div className="style-sub">{o.sub}</div>
                    </div>
                    <Preview tab={tab} style={o.id} />
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </PageFrame>
  );
}

function Preview({ tab, style }: { tab: Exclude<TabId, 'cleanup'>; style: string }) {
  const lines = SAMPLE[tab].map((l) => styleText(l, style));
  if (tab === 'personal')
    return (
      <div className="pv pv-chat">
        <div className="bubble me">{lines[0]}</div>
        <div className="bubble them">{lines[1]}</div>
      </div>
    );
  if (tab === 'work')
    return (
      <div className="pv pv-work">
        <div className="pv-msg">
          <span className="avatar">J</span>
          <div>
            <b>Jordan</b> <span className="muted small">10:24</span>
            <p>{lines[0]}</p>
          </div>
        </div>
        <div className="pv-msg">
          <span className="avatar b">S</span>
          <div>
            <b>Sam</b> <span className="muted small">10:25</span>
            <p>{lines[1]}</p>
          </div>
        </div>
      </div>
    );
  if (tab === 'email')
    return (
      <div className="pv pv-email">
        <div className="muted small">To: sam@example.com</div>
        <div className="small" style={{ fontWeight: 600, marginBottom: 6 }}>
          Proposal
        </div>
        {lines.map((l, i) => (
          <p key={i}>{l}</p>
        ))}
      </div>
    );
  return (
    <div className="pv pv-email">
      {lines.map((l, i) => (
        <p key={i}>{l}</p>
      ))}
    </div>
  );
}
