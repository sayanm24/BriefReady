import { takersOf } from './jobFlow';
import type { JobDoc } from './types';

export type JobFilter = 'all' | 'open' | 'mine';

export function filterJobs(
  jobs: (JobDoc & { id: string })[],
  search: string,
  filter: JobFilter,
  uid: string,
): (JobDoc & { id: string })[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return jobs
    .filter(
      (j) =>
        filter === 'all' || (filter === 'open' ? j.status === 'open' : takersOf(j).includes(uid)),
    )
    .filter((j) => {
      const text = `${j.title} ${j.message}`.toLowerCase();
      return words.every((w) => text.includes(w));
    })
    .sort((a, b) => b.createdAt - a.createdAt);
}
