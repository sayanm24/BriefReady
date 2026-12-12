import type {
  Brief,
  BriefEntry,
  ChecklistEntry,
  EditableQuestion,
  EntrySource,
} from '../briefModel';

// User-written text is labelled so it is never mistaken for the client's words.
const mark = (text: string, source: EntrySource): string =>
  source === 'edited' ? `${text} _(edited by you)_` : text;

function entryLine(entry: BriefEntry): string {
  if (entry.tbc) return entry.topic ? `- ${entry.topic}: _To be confirmed_` : '- _To be confirmed_';
  const line = `- ${mark(entry.text, entry.source)}`;
  return entry.hint && entry.source === 'client' ? `${line}\n  - Build: ${entry.hint}` : line;
}

export function formatMarkdown(
  brief: Brief,
  checklist: ChecklistEntry[],
  questions: EditableQuestion[],
): string {
  const blocks: string[] = [
    `# ${mark(brief.title.text, brief.title.source)}`,
    mark(brief.summary.text, brief.summary.source),
  ];
  for (const section of brief.sections) {
    if (section.entries.length === 0) continue;
    blocks.push([`## ${section.label}`, ...section.entries.map(entryLine)].join('\n'));
  }
  if (checklist.length > 0) {
    blocks.push(
      [
        '## Checklist',
        ...checklist.map((c) => `- [${c.done ? 'x' : ' '}] ${mark(c.text, c.source)}`),
      ].join('\n'),
    );
  }
  if (questions.length > 0) {
    blocks.push(
      [
        '## Questions to ask',
        ...questions.map((q, i) => `${i + 1}. ${mark(q.question, q.source)}`),
      ].join('\n'),
    );
  }
  return `${blocks.join('\n\n')}\n`;
}
