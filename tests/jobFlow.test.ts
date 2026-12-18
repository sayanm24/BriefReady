import { describe, expect, it } from 'vitest';
import { FlowError } from '../shared/flow/approvals';
import {
  acceptPlan,
  approvalsTab,
  ASSIGNED_MESSAGE,
  isUnreadBrief,
  isUnreadJob,
  takeDecision,
  takersOf,
} from '../shared/flow/jobFlow';
import { filterJobs } from '../shared/flow/filterJobs';
import type { BriefDoc, JobDoc } from '../shared/flow/types';

const job = (o: Partial<JobDoc> = {}): JobDoc => ({
  clientId: 'c',
  clientName: 'C',
  title: 'T',
  message: 'M',
  status: 'open',
  freelancerId: null,
  briefId: null,
  createdAt: 100,
  demoOwner: null,
  ...o,
});
const brief = (id: string, o: Partial<BriefDoc> = {}): BriefDoc & { id: string } =>
  ({ id, status: 'sent', updatedAt: 50, sentAt: 60, ...o }) as BriefDoc & { id: string };

describe('takersOf', () => {
  it('uses takenBy, falls back to the legacy freelancerId', () => {
    expect(takersOf(job({ takenBy: ['a', 'b'] }))).toEqual(['a', 'b']);
    expect(takersOf(job({ status: 'taken', freelancerId: 'f' }))).toEqual(['f']);
    expect(takersOf(job())).toEqual([]);
  });
});

describe('takeDecision', () => {
  it('creates on an open job, reuses an existing brief, refuses a locked job', () => {
    expect(takeDecision(job(), 'u', null)).toEqual({ kind: 'create' });
    expect(takeDecision(job(), 'u', 'b1')).toEqual({ kind: 'existing', briefId: 'b1' });
    const locked = job({ status: 'taken', freelancerId: 'f', briefId: 'bf' });
    expect(takeDecision(locked, 'f', null)).toEqual({ kind: 'existing', briefId: 'bf' });
    expect(takeDecision(locked, 'u', null)).toEqual({ kind: 'refuse', message: ASSIGNED_MESSAGE });
  });
});

describe('acceptPlan', () => {
  it('declines the other open briefs but not approved or declined ones', () => {
    const plan = acceptPlan(job(), brief('a'), [
      brief('a'),
      brief('b'),
      brief('c', { status: 'draft' }),
      brief('d', { status: 'approved' }),
      brief('e', { status: 'declined' }),
    ]);
    expect(plan.declineIds).toEqual(['b', 'c']);
  });
  it('refuses draft and declined briefs, and a job locked to another brief', () => {
    expect(() => acceptPlan(job(), brief('a', { status: 'draft' }), [])).toThrow(FlowError);
    expect(() => acceptPlan(job(), brief('a', { status: 'declined' }), [])).toThrow(FlowError);
    const locked = job({ status: 'taken', briefId: 'x' });
    expect(() => acceptPlan(locked, brief('a'), [])).toThrow(FlowError);
    expect(acceptPlan(locked, brief('x'), [brief('a')])).toEqual({ declineIds: [] });
  });
});

describe('unread and tabs', () => {
  it('flags new open jobs not taken by me', () => {
    expect(isUnreadJob(job(), 'u', undefined)).toBe(true);
    expect(isUnreadJob(job(), 'u', 100)).toBe(false);
    expect(isUnreadJob(job({ takenBy: ['u'] }), 'u', 0)).toBe(false);
    expect(isUnreadJob(job({ status: 'taken' }), 'u', 0)).toBe(false);
  });
  it('flags briefs sent after the last visit, never drafts', () => {
    expect(isUnreadBrief(brief('a'), 59)).toBe(true);
    expect(isUnreadBrief(brief('a'), 60)).toBe(false);
    expect(isUnreadBrief(brief('a', { status: 'draft' }), 0)).toBe(false);
    expect(isUnreadBrief(brief('a', { sentAt: undefined }), 49)).toBe(false); // never sent, or older brief: read
    expect(
      isUnreadBrief(brief('a', { status: 'declined', sentAt: undefined, updatedAt: 99 }), 49),
    ).toBe(false);
  });
  it('sorts briefs into approval tabs', () => {
    expect(approvalsTab({ status: 'approved' })).toBe('approved');
    expect(approvalsTab({ status: 'ready' })).toBe('pending');
    expect(approvalsTab({ status: 'draft' })).toBeNull();
    expect(approvalsTab({ status: 'declined' })).toBeNull();
  });
  it('filterJobs mine uses every taker', () => {
    const j = { ...job({ takenBy: ['u', 'v'] }), id: '1' };
    expect(filterJobs([j], '', 'mine', 'v')).toHaveLength(1);
    expect(filterJobs([j], '', 'mine', 'w')).toHaveLength(0);
  });
});
