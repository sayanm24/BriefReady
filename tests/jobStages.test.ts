import { describe, expect, it } from 'vitest';
import { jobStages } from '../shared/flow/jobStages';

describe('jobStages', () => {
  it('is open when nobody took it', () => {
    expect(jobStages({ takenBy: [], briefs: [] })).toEqual({
      briefing: 0,
      awaiting: 0,
      answering: 0,
      open: true,
    });
  });
  it('counts drafting freelancers minus senders', () => {
    const s = jobStages({
      takenBy: ['a', 'b', 'c'],
      briefs: [{ freelancerId: 'a', status: 'sent' }],
    });
    // A sent brief waits for the client's answers, not for approval.
    expect(s).toEqual({ briefing: 2, awaiting: 0, answering: 1, open: false });
  });
  it('ignores declined, approved and draft briefs for awaiting', () => {
    const s = jobStages({
      takenBy: ['a', 'b', 'c'],
      briefs: [
        { freelancerId: 'a', status: 'declined' },
        { freelancerId: 'b', status: 'approved' },
        { freelancerId: 'c', status: 'draft' },
      ],
    });
    expect(s).toEqual({ briefing: 1, awaiting: 0, answering: 0, open: false });
  });
  it('counts a ready brief as awaiting approval', () => {
    const s = jobStages({ takenBy: ['a'], briefs: [{ freelancerId: 'a', status: 'ready' }] });
    expect(s).toEqual({ briefing: 0, awaiting: 1, answering: 0, open: false });
  });
});
