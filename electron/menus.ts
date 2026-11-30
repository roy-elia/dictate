/* Tray (menu-bar) menu and macOS application menu. */
import { Menu, type MenuItemConstructorOptions } from 'electron';
import { DEFAULT_MIC, LANGUAGES, micSetting, type CalEvent, type NavRequest } from '../src/shared/ipc';

/** what the menus show; built by main from the data store */
export interface MenuSnapshot {
  settings: Record<string, string | boolean>;
  lastTranscript: string;
  totalWords: number;
  dictionaryCount: number;
  snippetCount: number;
  pastNotes: { id: string; title: string; ts: number }[];
}

export interface MenuContext {
  snap: MenuSnapshot;
  devices: string[];
  dev: boolean;
  /** Electron accelerators for the user's shortcuts (display only) */
  acc: { handsfree?: string; pasteLast?: string; copyLast?: string; notetaker?: string; scratchpad?: string; openApp?: string };
  upcoming: CalEvent[] | null;
  meetingActive: boolean;
  openHub(nav?: NavRequest): void;
  toggleDictation(): void;
  toggleMeeting(): void;
  startMeeting(title: string): void;
  openScratchpad(): void;
  pasteLast(): void;
  copyLast(): void;
  version: string;
  logMetrics(): void;
  showTimings(): void;
  setSetting(key: string, value: string | boolean): void;
  quit(): void;
  /** close Dictate's windows; the capsule and shortcuts keep running */
  closeWindows(): void;
}

const truncate = (s: string, n: number) => (s.length > n ? s.slice(0, n) + '...' : s);
const fmtDate = (ts: number) => {
  const d = new Date(ts);
  const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(' ', '').toLowerCase();
  return `${date}, ${time}`;
};

function micItems(c: MenuContext): MenuItemConstructorOptions[] {
  const current = micSetting(c.snap.settings.microphone);
  const names = [DEFAULT_MIC, ...c.devices.filter((d) => d !== DEFAULT_MIC && !/^default\b/i.test(d))];
  return [...new Set(names)].map((label) => ({ label, type: 'checkbox', checked: label === current, click: () => c.setSetting('microphone', label) }));
}

function languageItems(c: MenuContext): MenuItemConstructorOptions[] {
  const current = (c.snap.settings.language as string) || 'English';
  return LANGUAGES.map((label) => ({ label, type: 'checkbox', checked: label === current, click: () => c.setSetting('language', label) }));
}

function pastNotes(c: MenuContext): MenuItemConstructorOptions[] {
  const items: MenuItemConstructorOptions[] = c.snap.pastNotes.map((m) => ({
    label: truncate(m.title, 40),
    sublabel: fmtDate(m.ts),
    toolTip: m.title,
    click: () => c.openHub({ page: 'notetaker', meeting: m.id }),
  }));
  if (items.length) items.push({ type: 'separator' });
  items.push({ label: 'Open the meeting list', click: () => c.openHub({ page: 'notetaker' }) });
  return items;
}

function lastTranscriptPreview(c: MenuContext): MenuItemConstructorOptions[] {
  const t = c.snap.lastTranscript.replace(/\s+/g, ' ').trim();
  return t ? [{ label: truncate(t, 25), toolTip: truncate(t, 270), enabled: false }] : [];
}

const accel = (a?: string): Partial<MenuItemConstructorOptions> => (a ? { accelerator: a, registerAccelerator: false } : {});

function upcomingItems(c: MenuContext): MenuItemConstructorOptions[] {
  if (!c.upcoming) return [{ label: 'Link a calendar…', click: () => c.openHub({ settings: 'connectors' }) }];
  const now = Date.now();
  const next = c.upcoming.filter((e) => e.end > now && !e.allDay).slice(0, 6);
  // a meeting starting within 10 minutes (or under way) starts Notetaker for it; later ones open the Notetaker page
  const items: MenuItemConstructorOptions[] = next.map((e) => {
    const soon = e.start - now < 10 * 60_000;
    return { label: truncate(e.title, 40), sublabel: soon && !c.meetingActive ? `${fmtDate(e.start)} · click to record` : fmtDate(e.start), click: () => (soon && !c.meetingActive ? c.startMeeting(e.title) : c.openHub({ page: 'notetaker' })) };
  });
  if (!items.length) items.push({ label: 'Nothing scheduled', enabled: false });
  items.push({ type: 'separator' }, { label: 'Go to Notetaker', click: () => c.openHub({ page: 'notetaker' }) });
  return items;
}

export function buildTrayMenu(c: MenuContext): Menu {
  const hasLast = !!c.snap.lastTranscript.trim();
  const t: MenuItemConstructorOptions[] = [
    { label: 'Dictate now', ...accel(c.acc.handsfree), click: c.toggleDictation },
    { label: c.meetingActive ? 'End recording' : 'Record a meeting', ...accel(c.acc.notetaker), click: c.toggleMeeting },
    { label: 'Quick note', ...accel(c.acc.scratchpad), click: c.openScratchpad },
    { type: 'separator' },
    { label: 'Paste previous dictation', ...accel(c.acc.pasteLast), enabled: hasLast, click: c.pasteLast },
    { label: 'Copy previous dictation', ...accel(c.acc.copyLast), enabled: hasLast, click: c.copyLast },
    ...lastTranscriptPreview(c),
    { type: 'separator' },
    { label: 'Calendar', submenu: upcomingItems(c) },
    { label: 'Recorded meetings', submenu: pastNotes(c) },
    { type: 'separator' },
    { label: 'Input device', submenu: micItems(c) },
    { label: 'Spoken language', submenu: languageItems(c) },
    { label: 'Keyboard shortcuts…', click: () => c.openHub({ settings: 'general', modal: 'shortcuts' }) },
    { type: 'separator' },
    { label: 'Show Dictate', ...accel(c.acc.openApp), click: () => c.openHub({ page: 'home' }) },
    { label: 'Report a problem…', click: () => c.openHub({ modal: 'help' }) },
    { label: 'Quit Dictate', click: c.quit },
  ];
  return Menu.buildFromTemplate(t);
}

export function buildAppMenu(c: MenuContext): Menu {
  const hasLast = !!c.snap.lastTranscript.trim();
  const t: MenuItemConstructorOptions[] = [
    {
      label: 'Dictate',
      submenu: [
        { role: 'about', label: 'About Dictate' },
        { label: `Version ${c.version} (local build)`, enabled: false },
        { type: 'separator' },
        { label: 'Settings', accelerator: 'Command+,', click: () => c.openHub({ settings: 'general' }) },
        { type: 'separator' },
        { role: 'hide', label: 'Hide Dictate' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { label: 'Quit Dictate', accelerator: 'Command+Q', click: c.closeWindows },
      ],
    },
    {
      label: 'File',
      submenu: [
        { label: 'Dictate now', ...accel(c.acc.handsfree), click: c.toggleDictation },
        { label: c.meetingActive ? 'End recording' : 'Record a meeting', ...accel(c.acc.notetaker), click: c.toggleMeeting },
        { label: 'Quick note', ...accel(c.acc.scratchpad), click: c.openScratchpad },
        { type: 'separator' },
        { role: 'close' },
      ],
    },
    {
      label: 'Edit',
      submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll', label: 'Select All', accelerator: 'CmdOrCtrl+A' }],
    },
    {
      label: 'Dictation',
      submenu: [
        { label: `${c.snap.totalWords.toLocaleString('en-US')} words so far`, click: () => c.openHub({ page: 'insights' }) },
        { type: 'separator' },
        { label: 'Paste previous dictation', ...accel(c.acc.pasteLast), enabled: hasLast, click: c.pasteLast },
        { label: 'Copy previous dictation', ...accel(c.acc.copyLast), enabled: hasLast, click: c.copyLast },
        ...lastTranscriptPreview(c),
        { type: 'separator' },
        { label: 'Input device', submenu: micItems(c) },
        { label: 'Spoken language', submenu: languageItems(c) },
      ],
    },
    {
      label: 'Meetings',
      submenu: [
        { label: c.meetingActive ? 'End recording' : 'Record a meeting', ...accel(c.acc.notetaker), click: c.toggleMeeting },
        { label: 'Calendar', submenu: upcomingItems(c) },
        { label: 'Recorded meetings', submenu: pastNotes(c) },
      ],
    },
    {
      label: 'Words',
      submenu: [
        { label: 'New dictionary word…', click: () => c.openHub({ page: 'dictionary', add: true }) },
        { label: 'New snippet…', click: () => c.openHub({ page: 'snippets', add: true }) },
        { type: 'separator' },
        { label: `Dictionary (${c.snap.dictionaryCount})`, click: () => c.openHub({ page: 'dictionary' }) },
        { label: `Snippets (${c.snap.snippetCount})`, click: () => c.openHub({ page: 'snippets' }) },
      ],
    },
    {
      label: 'View',
      submenu: [{ role: 'reload' }, ...(c.dev ? ([{ role: 'toggleDevTools' }] as MenuItemConstructorOptions[]) : []), { type: 'separator' }, { role: 'togglefullscreen' }],
    },
    {
      label: 'Help',
      role: 'help',
      submenu: [
        { label: 'Report a problem…', click: () => c.openHub({ modal: 'help' }) },
        { label: 'Keyboard shortcuts…', click: () => c.openHub({ settings: 'general', modal: 'shortcuts' }) },
        { type: 'separator' },
        { label: 'Show Dictation Timing', click: c.showTimings },
        { label: 'Log Resource Usage', click: c.logMetrics },
      ],
    },
    { label: 'Window', role: 'window', submenu: [{ role: 'minimize' }, { role: 'close', label: 'Close Window' }] },
  ];
  return Menu.buildFromTemplate(t);
}
