// The locked final brief as a Markdown file.
import type { FinalBrief } from './types';

export function finalBriefMarkdown(
  brief: FinalBrief,
  meta: { freelancer: string; client: string; approvedOn: string; version: number },
): string {
  const lines = [
    `# ${brief.title}`,
    '',
    `Approved by both on ${meta.approvedOn} (version ${meta.version}).`,
    `Freelancer: ${meta.freelancer}. Client: ${meta.client}.`,
    '',
  ];
  for (const section of brief.sections) {
    lines.push(`## ${section.label}`, '');
    for (const entry of section.entries) {
      if (entry.source === 'tbc')
        lines.push(`- ${entry.topic ? `${entry.topic}: ` : ''}To be confirmed`);
      else if (entry.source === 'answer')
        lines.push(
          entry.quote && !entry.text.includes(entry.quote)
            ? `- ${entry.text} (Client's answer: "${entry.quote}")`
            : `- ${entry.text}`,
        );
      else lines.push(`- ${entry.text}`);
    }
    lines.push('');
  }
  return `${lines.join('\n').trimEnd()}\n`;
}

/** A safe file name from the brief title. */
export function briefFileName(title: string, ext: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${base || 'brief'}.${ext}`;
}
