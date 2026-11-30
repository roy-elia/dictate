/* Ask templates (slash commands): canned requests about a meeting. Type "/" in Ask. */
export interface Skill {
  id: string;
  label: string;
  desc: string;
  prompt: string;
}

export const SKILLS: Skill[] = [
  { id: 'follow-up', label: 'Thank-you email', desc: 'A note to everyone with what was decided and who does what', prompt: 'Write a short follow-up email to the meeting attendees: a one-line thank-you, the key decisions, and the next steps with owners and dates. Plain text, ready to paste, with a subject line.' },
  { id: 'action-items', label: 'To-do list', desc: 'Each task with its owner and any date mentioned', prompt: 'List every action item from this meeting as a checklist: the task, the owner and the due date when one was mentioned. Nothing else.' },
  { id: 'project-update', label: 'Status post', desc: 'Progress, blockers and next steps for a team channel', prompt: 'Write a concise project status update from this meeting for a team channel: progress, risks or blockers, and what happens next. Use short bullet points.' },
  { id: 'leadership-update', label: 'Three-line brief', desc: 'Outcome, top risk, and what you need from above', prompt: 'Write a three-line update for leadership: the outcome, the main risk, and any decision or help needed from them.' },
  { id: 'crm-update', label: 'Sales notes', desc: 'Short labelled lines to paste into a CRM', prompt: 'Write CRM notes for this meeting: account or contact, what was discussed, needs and objections, agreed next step and date. Short labelled lines.' },
];

/** skills whose name matches what follows the "/" */
export const matchSkills = (q: string): Skill[] => {
  if (!q.startsWith('/')) return [];
  const t = q.slice(1).trim().toLowerCase();
  return SKILLS.filter((s) => !t || s.label.toLowerCase().includes(t) || s.id.includes(t));
};
