import { z } from 'zod';
import { AnalyzeResultSchema, PrioritySchema } from '../../shared/schemas';
import type { AnalyzeResult } from '../../shared/types';
import type { WorkspaceState } from '../../shared/briefModel';

const STORAGE_KEY = 'briefready:v1';

const SourceSchema = z.enum(['client', 'edited']);

const BriefEntrySchema = z.object({
  id: z.string(),
  text: z.string(),
  source: SourceSchema,
  itemId: z.string().optional(),
  tbc: z.string().optional(),
});

const WorkspaceStateSchema = z.object({
  brief: z.object({
    title: BriefEntrySchema,
    summary: BriefEntrySchema,
    sections: z.array(
      z.object({
        id: z.enum([
          'deliverables',
          'features',
          'constraints',
          'timeline',
          'responsibilities',
          'decisions',
        ]),
        label: z.string(),
        entries: z.array(BriefEntrySchema),
      }),
    ),
  }),
  checklist: z.array(
    z.object({ id: z.string(), text: z.string(), done: z.boolean(), source: SourceSchema }),
  ),
  questions: z.array(
    z.object({
      id: z.string(),
      itemId: z.string().optional(),
      alsoFor: z.array(z.string()).optional(),
      priority: PrioritySchema,
      question: z.string(),
      why: z.string(),
      source: SourceSchema,
    }),
  ),
});

const SessionSchema = z.object({
  original: z.string(),
  result: AnalyzeResultSchema,
  edits: WorkspaceStateSchema.nullable().optional(),
});

export interface Session {
  original: string;
  result: AnalyzeResult;
  edits?: WorkspaceState | null;
}

export function loadLastSession(): Session | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = SessionSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Forget the last pasted message and brief (on sign-out, so the next person on this device can't see it). */
export function clearSession(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage blocked: nothing was saved.
  }
}

export function saveSession(session: Session): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Storage full or blocked (private mode): resume is a nice-to-have, so ignore.
  }
}
