import type { Priority } from './categories';

export type EntrySource = 'client' | 'edited';

export interface BriefEntry {
  id: string;
  text: string;
  source: EntrySource;
  itemId?: string;
  // Set when the entry is a "To be confirmed" placeholder; points at the question that resolves it.
  tbc?: string;
  // For a "To be confirmed" entry: the point still open, so the brief says what needs confirming.
  topic?: string;
  // "What to build" hint for confirmed client entries; dropped when the user edits the entry.
  hint?: string;
}

export type BriefSectionId =
  'deliverables' | 'features' | 'constraints' | 'timeline' | 'responsibilities' | 'decisions';

export interface BriefSection {
  id: BriefSectionId;
  label: string;
  entries: BriefEntry[];
}

export interface Brief {
  title: BriefEntry;
  summary: BriefEntry;
  sections: BriefSection[];
}

export interface ChecklistEntry {
  id: string;
  text: string;
  done: boolean;
  source: EntrySource;
}

export interface EditableQuestion {
  id: string;
  itemId?: string;
  alsoFor?: string[];
  priority: Priority;
  question: string;
  why: string;
  source: EntrySource;
}

export interface Readiness {
  confirmed: number;
  total: number;
}

export interface WorkspaceState {
  brief: Brief;
  checklist: ChecklistEntry[];
  questions: EditableQuestion[];
}

/** True when the question settles this point, as its main point or one it also covers. */
export function asksAbout(q: { itemId?: string; alsoFor?: string[] }, itemId: string): boolean {
  return q.itemId === itemId || (q.alsoFor ?? []).includes(itemId);
}

/** True when the entry is still a "To be confirmed" placeholder, with or without a linked question. */
export function isTbcEntry(entry: BriefEntry): boolean {
  return entry.tbc !== undefined || (entry.source === 'client' && entry.text === 'To be confirmed');
}
