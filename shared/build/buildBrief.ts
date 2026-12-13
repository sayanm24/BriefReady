import {
  asksAbout,
  type Brief,
  type BriefEntry,
  type BriefSection,
  type BriefSectionId,
} from '../briefModel';
import type { CategoryId } from '../categories';
import type { AnalyzeResult } from '../types';
import { buildHint } from './buildHints';
import { buildQuestions } from './buildQuestions';
import { buildSummary } from './summary';

const SECTIONS: { id: BriefSectionId; label: string }[] = [
  { id: 'deliverables', label: 'Deliverables' },
  { id: 'features', label: 'Features' },
  { id: 'constraints', label: 'Constraints' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'responsibilities', label: 'Responsibilities' },
  { id: 'decisions', label: 'Open decisions' },
];

// Open decisions get their own section so the Review and Brief tabs file them the same way.
const SECTION_OF: Record<CategoryId, BriefSectionId> = {
  deliverables: 'deliverables',
  features: 'features',
  constraints: 'constraints',
  dates: 'timeline',
  responsibilities: 'responsibilities',
  open_decisions: 'decisions',
};

function withHint(item: AnalyzeResult['items'][number]): { hint?: string } {
  const hint = buildHint(item);
  return hint ? { hint } : {};
}

// Pass the client's original message when available so questions skip what it already states.
export function buildBrief(result: AnalyzeResult, original?: string): Brief {
  const questions = buildQuestions(result, original);

  const sections: BriefSection[] = SECTIONS.map((s) => ({ ...s, entries: [] }));
  for (const item of result.items) {
    const section = sections.find((s) => s.id === SECTION_OF[item.category]);
    if (!section) continue;
    const tbcId =
      item.status === 'confirmed' ? undefined : questions.find((q) => asksAbout(q, item.id))?.id;
    const entry: BriefEntry =
      item.status === 'confirmed'
        ? {
            id: `entry-${item.id}`,
            text: item.text,
            source: 'client',
            itemId: item.id,
            ...withHint(item),
          }
        : {
            id: `entry-${item.id}`,
            text: 'To be confirmed',
            source: 'client',
            itemId: item.id,
            topic: item.text,
            ...(tbcId ? { tbc: tbcId } : {}),
          };
    section.entries.push(entry);
  }

  return {
    title: { id: 'brief-title', text: result.title?.text ?? 'Untitled project', source: 'client' },
    summary: { id: 'brief-summary', text: buildSummary(result), source: 'client' },
    sections,
  };
}
