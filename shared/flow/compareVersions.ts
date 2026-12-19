// Compares two versions of a final brief entry by entry: added, removed and changed.
import type { FinalBrief, FinalEntry } from './types';

export interface DiffEntry {
  section: string;
  entry: FinalEntry;
}

export interface ChangedEntry {
  before: DiffEntry;
  after: DiffEntry;
}

export interface VersionDiff {
  added: DiffEntry[];
  removed: DiffEntry[];
  changed: ChangedEntry[];
  unchanged: number;
  titleChanged: { before: string; after: string } | null;
}

function flatten(brief: FinalBrief): Map<string, DiffEntry> {
  const out = new Map<string, DiffEntry>();
  for (const section of brief.sections)
    for (const entry of section.entries) out.set(entry.key, { section: section.label, entry });
  return out;
}

const same = (a: DiffEntry, b: DiffEntry): boolean =>
  a.section === b.section && a.entry.text === b.entry.text && a.entry.source === b.entry.source;

export function compareVersions(older: FinalBrief, newer: FinalBrief): VersionDiff {
  const before = flatten(older);
  const after = flatten(newer);
  const diff: VersionDiff = {
    added: [],
    removed: [],
    changed: [],
    unchanged: 0,
    titleChanged: older.title === newer.title ? null : { before: older.title, after: newer.title },
  };
  for (const [key, b] of before) {
    const a = after.get(key);
    if (!a) diff.removed.push(b);
    else if (same(b, a)) diff.unchanged += 1;
    else diff.changed.push({ before: b, after: a });
  }
  for (const [key, a] of after) if (!before.has(key)) diff.added.push(a);
  return diff;
}

/**
 * What changed, in the client's words, when an answer settled the vague part of a point:
 * "about 60" → "60 products at launch". Null when the whole entry changed.
 */
export function settledChange(c: ChangedEntry): { from: string; to: string } | null {
  const change = c.after.entry.change;
  if (!change) return null;
  const before = c.before.entry;
  const had =
    before.source === 'tbc' ||
    (before.quote ?? before.text).toLowerCase().includes(change.from.toLowerCase());
  return had ? change : null;
}

export function hasDifferences(diff: VersionDiff): boolean {
  return (
    diff.added.length + diff.removed.length + diff.changed.length > 0 || diff.titleChanged !== null
  );
}
