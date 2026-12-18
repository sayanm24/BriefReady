import { describe, expect, it } from 'vitest';
import {
  activityFeed,
  addActivity,
  MAX_ACTIVITY,
  MERGE_ANSWERS_MS,
  unreadActivity,
  type Activity,
} from '../shared/flow/activity';
import type { BriefDoc } from '../shared/flow/types';

const answered = (at: number): Activity => ({
  kind: 'answered',
  for: 'freelancer',
  text: 'The client answered: "When?"',
  at,
});

describe('brief activity', () => {
  it('merges answers given close together into one notice with a count', () => {
    let log = addActivity(undefined, answered(1000));
    log = addActivity(log, answered(2000));
    log = addActivity(log, answered(3000));
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ count: 3, at: 3000, text: 'The client answered 3 questions.' });
  });

  it('keeps answers apart when time passed or another notice came between', () => {
    let log = addActivity(undefined, answered(0));
    log = addActivity(log, answered(MERGE_ANSWERS_MS + 1));
    log = addActivity(log, {
      kind: 'approved',
      for: 'client',
      text: 'x',
      at: MERGE_ANSWERS_MS + 2,
    });
    log = addActivity(log, answered(MERGE_ANSWERS_MS + 3));
    expect(log.map((a) => a.kind)).toEqual(['answered', 'answered', 'approved', 'answered']);
  });

  it('caps the log at the newest entries', () => {
    let log: Activity[] = [];
    for (let i = 0; i < MAX_ACTIVITY + 5; i++)
      log = addActivity(log, { kind: 'approved', for: 'client', text: `${i}`, at: i });
    expect(log).toHaveLength(MAX_ACTIVITY);
    expect(log[0]?.text).toBe('5');
  });

  it('lists only one side, newest first, and counts unread ones', () => {
    const briefs = [
      {
        id: 'b1',
        title: 'Cafe site',
        activity: [answered(10), { kind: 'follow_up', for: 'client', text: 'f', at: 20 }],
      },
      {
        id: 'b2',
        title: 'Reels',
        activity: [{ kind: 'approved', for: 'freelancer', text: 'a', at: 30 }],
      },
    ] as unknown as (BriefDoc & { id: string })[];
    const feed = activityFeed(briefs, 'freelancer');
    expect(feed.map((f) => [f.briefId, f.at])).toEqual([
      ['b2', 30],
      ['b1', 10],
    ]);
    expect(unreadActivity(briefs, 'freelancer', 15)).toBe(1);
    expect(unreadActivity(briefs, 'client', undefined)).toBe(1);
  });
});
