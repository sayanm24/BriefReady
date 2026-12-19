// Brief activity: short notices the server adds to a brief (answers, follow-ups, approvals).
// Each one is for one side; the inbox of that side lists them as Updates.
import type { BriefDoc, Role } from './types';

export type ActivityKind = 'answered' | 'follow_up' | 'approved' | 'locked' | 'changes';

export interface Activity {
  kind: ActivityKind;
  /** Who should see it. */
  for: Role;
  text: string;
  at: number;
  /** For merged answer notices: how many answers it covers. */
  count?: number;
  /** For answer notices: the questions answered, so a merged notice counts each one once. */
  questionIds?: string[];
}

/** Keep the log short: the newest entries are enough for an inbox. */
export const MAX_ACTIVITY = 20;
/** Answers given within this time merge into one notice ("answered 3 questions"). */
export const MERGE_ANSWERS_MS = 30 * 60 * 1000;

/** Appends a notice; a run of answers in a short time becomes one notice with a count. */
export function addActivity(list: Activity[] | undefined, entry: Activity): Activity[] {
  const log = [...(list ?? [])];
  const last = log.at(-1);
  if (
    entry.kind === 'answered' &&
    last?.kind === 'answered' &&
    last.for === entry.for &&
    entry.at - last.at < MERGE_ANSWERS_MS
  ) {
    const ids = [...new Set([...(last.questionIds ?? []), ...(entry.questionIds ?? [])])];
    // Older notices carry no ids: fall back to counting notices.
    const count = last.questionIds && entry.questionIds ? ids.length : (last.count ?? 1) + 1;
    log[log.length - 1] = {
      ...entry,
      count,
      questionIds: ids,
      text: count === 1 ? entry.text : `The client answered ${count} questions.`,
    };
  } else {
    log.push(entry);
  }
  return log.slice(-MAX_ACTIVITY);
}

export interface FeedItem extends Activity {
  briefId: string;
  title: string;
}

/** Every notice for one side across its briefs, newest first. */
export function activityFeed(briefs: (BriefDoc & { id: string })[], role: Role): FeedItem[] {
  return briefs
    .flatMap((b) =>
      (b.activity ?? [])
        .filter((a) => a.for === role)
        .map((a) => ({ ...a, briefId: b.id, title: b.title })),
    )
    .sort((a, b) => b.at - a.at);
}

/** Notices for this side that arrived after the last inbox visit. */
export function unreadActivity(
  briefs: Pick<BriefDoc, 'activity'>[],
  role: Role,
  seenAt: number | undefined,
): number {
  return briefs.reduce(
    (n, b) => n + (b.activity ?? []).filter((a) => a.for === role && a.at > (seenAt ?? 0)).length,
    0,
  );
}
