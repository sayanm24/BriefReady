import type { ChecklistEntry } from '../briefModel';
import type { AnalyzeResult } from '../types';

export function buildChecklist(result: AnalyzeResult): ChecklistEntry[] {
  const entries: ChecklistEntry[] = [];
  for (const item of result.items) {
    // Something the client ruled out is not a task.
    if (item.status === 'confirmed' && /^Not included/i.test(item.text)) continue;
    if (item.status === 'confirmed' && item.category !== 'open_decisions') {
      entries.push({ id: `check-${item.id}`, text: item.text, done: false, source: 'client' });
    } else if (item.status !== 'confirmed') {
      entries.push({
        id: `check-${item.id}`,
        text: `Confirm: ${item.text.replace(/\s+(?:is\s+)?not stated$/i, '').replace(/^\w/, (c) => c.toLowerCase())}`,
        done: false,
        source: 'client',
      });
    }
  }
  return entries;
}
