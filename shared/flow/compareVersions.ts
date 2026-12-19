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
  return foldSamePoint(diff);
}

/** The point an entry is about: "i3:stated" and "i3" are both point i3. */
const pointOf = (key: string): string => key.replace(/:stated$/, '');

/**
 * One point is listed once: a removed line about the same point as a changed or added line is
 * folded into Changed, so Compare never shows a point as both Removed and Changed.
 */
function foldSamePoint(diff: VersionDiff): VersionDiff {
  const changedFor = new Map(diff.changed.map((c) => [pointOf(c.after.entry.key), c]));
  const removed: DiffEntry[] = [];
  for (const r of diff.removed) {
    const id = pointOf(r.entry.key);
    const c = changedFor.get(id);
    if (c) {
      // The client's full first words read better as "before" than "To be confirmed".
      if (c.before.entry.source === 'tbc' && r.entry.source !== 'tbc') c.before = r;
      continue;
    }
    const at = diff.added.findIndex((a) => pointOf(a.entry.key) === id);
    if (at >= 0) {
      const [a] = diff.added.splice(at, 1);
      if (a) {
        const pair = { before: r, after: a };
        diff.changed.push(pair);
        changedFor.set(id, pair);
      }
      continue;
    }
    removed.push(r);
  }
  diff.removed = removed;
  return diff;
}

/**
 * What changed when an answer settled the vague part of a point, as the whole point before and
 * after: "Budget around 1.5 lakh" → "Budget: ₹1,40,000". Null when the whole entry changed.
 */
export function settledChange(c: ChangedEntry): { from: string; to: string } | null {
  const change = c.after.entry.change;
  if (!change) return null;
  const before = c.before.entry;
  const had =
    before.source === 'tbc' ||
    before.text.toLowerCase() === change.from.toLowerCase() ||
    (before.quote ?? before.text).toLowerCase().includes(change.from.toLowerCase());
  if (!had) return null;
  // Older saved versions kept only the vague words ("maybe"): show the whole lines instead.
  const from =
    change.from.length < before.text.length && before.source !== 'tbc' ? before.text : change.from;
  const to = change.to.length < c.after.entry.text.length ? c.after.entry.text : change.to;
  return { from, to };
}

export function hasDifferences(diff: VersionDiff): boolean {
  return (
    diff.added.length + diff.removed.length + diff.changed.length > 0 || diff.titleChanged !== null
  );
}
