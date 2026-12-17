import { describe, expect, it } from 'vitest';
import { briefFileName, finalBriefMarkdown } from '../shared/flow/finalMarkdown';
import type { FinalBrief, JobDoc } from '../shared/flow/types';
import { filterJobs } from '../shared/flow/filterJobs';

const brief: FinalBrief = {
  title: 'Bakery website',
  sections: [
    {
      id: 'features',
      label: 'Features',
      entries: [
        { key: 'i1', text: 'Online cake orders', source: 'request' },
        { key: 'i2', text: '₹45,000', source: 'answer', topic: 'What is your budget?' },
        { key: 'i3', text: 'To be confirmed', source: 'tbc', topic: 'Delivery area' },
      ],
    },
  ],
};

describe('finalBriefMarkdown', () => {
  it('writes every entry with its source', () => {
    const md = finalBriefMarkdown(brief, {
      freelancer: 'Asha',
      client: 'Priya',
      approvedOn: '14 Feb 2027',
      version: 4,
    });
    expect(md).toContain('# Bakery website');
    expect(md).toContain('Approved by both on 14 Feb 2027 (version 4).');
    expect(md).toContain('- Online cake orders');
    expect(md).toContain('- ₹45,000 _(client\'s answer to "What is your budget?")_');
    expect(md).toContain('- To be confirmed: Delivery area');
    expect(md.endsWith('\n')).toBe(true);
  });

  it('makes a safe file name', () => {
    expect(briefFileName('Bakery website: Pune!', 'md')).toBe('bakery-website-pune.md');
    expect(briefFileName('₹₹', 'md')).toBe('brief.md');
  });
});

describe('filterJobs', () => {
  const job = (id: string, title: string, extra: Partial<JobDoc> = {}) => ({
    id,
    title,
    message: `${title} details`,
    clientId: 'c',
    clientName: 'C',
    status: 'open' as const,
    freelancerId: null,
    briefId: null,
    createdAt: Number(id),
    demoOwner: null,
    ...extra,
  });
  const jobs = [
    job('1', 'Bakery website in Pune'),
    job('2', 'Saree store on Shopify', { status: 'taken', freelancerId: 'me' }),
    job('3', 'Coaching app'),
  ];

  it('searches title and message, every word, any case', () => {
    expect(filterJobs(jobs, 'PUNE bakery', 'all', 'me').map((j) => j.id)).toEqual(['1']);
    expect(filterJobs(jobs, 'details', 'all', 'me').map((j) => j.id)).toEqual(['3', '2', '1']);
  });

  it('filters by status', () => {
    expect(filterJobs(jobs, '', 'open', 'me').map((j) => j.id)).toEqual(['3', '1']);
    expect(filterJobs(jobs, '', 'mine', 'me').map((j) => j.id)).toEqual(['2']);
  });
});
