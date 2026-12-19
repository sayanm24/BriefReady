import { useId, useMemo, useState } from 'react';
import { ArrowRightIcon } from '../../components/icons';
import type { BriefDoc, JobDoc } from '../../../shared/flow/types';
import { useLiveQuery } from '../../firebase/live';
import { useSession } from '../../firebase/sessionContext';
import { filterJobs, type JobFilter } from '../../../shared/flow/filterJobs';
import { takersOf } from '../../../shared/flow/jobFlow';
import { freelancerJobsQuery, myBriefsQuery, takenByMeQuery } from '../queries';
import { formatDate } from '../actions';
import { DemoReset } from '../DemoReset';
import { EmptyState, JobStatusChip, Notice, PageHead } from '../ui';

export function JobList() {
  const { user, isDemo } = useSession();
  const uid = user?.uid ?? '';
  const who = { uid, isDemo };
  const open = useLiveQuery<JobDoc>(freelancerJobsQuery(who), `jobs-${uid}-${isDemo}`);
  const mineQuery = takenByMeQuery(who);
  const mine = useLiveQuery<JobDoc>(mineQuery, `mine-${uid}-${isDemo}`);
  const briefs = useLiveQuery<BriefDoc>(myBriefsQuery(who), `briefs-${uid}-${isDemo}`);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<JobFilter>('all');
  const ids = { search: useId(), filter: useId() };

  const all = useMemo(() => {
    const byId = new Map([...open.data, ...mine.data].map((j) => [j.id, j]));
    // A job you sent a brief for is yours even when the jobs queries missed it (no longer open).
    for (const b of briefs.data) {
      if (!b.jobId || byId.has(b.jobId)) continue;
      byId.set(b.jobId, {
        id: b.jobId,
        clientId: b.clientId,
        clientName: b.clientName,
        title: b.title,
        message: b.sourceText,
        status: b.acceptedAt ? 'taken' : 'open',
        freelancerId: b.acceptedAt ? b.freelancerId : null,
        briefId: b.acceptedAt ? b.id : null,
        takenBy: [uid],
        acceptedAt: b.acceptedAt ?? null,
        createdAt: b.createdAt,
        demoOwner: b.demoOwner,
      });
    }
    return [...byId.values()];
  }, [open.data, mine.data, briefs.data, uid]);
  const myJobIds = useMemo(
    () => new Set(briefs.data.map((b) => b.jobId).filter((id): id is string => Boolean(id))),
    [briefs.data],
  );
  const isMine = (j: JobDoc & { id: string }) =>
    takersOf(j).includes(uid) || j.freelancerId === uid || myJobIds.has(j.id);
  const shown = filterJobs(all, search, filter === 'mine' ? 'all' : filter, uid).filter(
    (j) => filter !== 'mine' || isMine(j),
  );
  const searching = search.trim() !== '';
  // The "taken by me" listener can be refused by the rules; the briefs fallback covers those jobs.
  const error = open.error;

  return (
    <section aria-labelledby="jobs-title">
      <PageHead
        title="Find jobs"
        lede="Client requests waiting for a freelancer. Take one to turn it into a brief; other freelancers may send one too."
      />
      <DemoReset />
      <div className="portal-filters">
        <div className="portal-field">
          <label className="field-label" htmlFor={ids.search}>
            Search jobs
          </label>
          <input
            id={ids.search}
            className="portal-input"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="For example: bakery, Shopify, Pune"
          />
        </div>
        <div className="portal-field">
          <label className="field-label" htmlFor={ids.filter}>
            Status
          </label>
          <select
            id={ids.filter}
            className="portal-input"
            value={filter}
            onChange={(e) => setFilter(e.target.value as JobFilter)}
          >
            <option value="all">All</option>
            <option value="open">Open</option>
            <option value="mine">Taken by you</option>
          </select>
        </div>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <p className="visually-hidden" aria-live="polite">
        {open.loading ? '' : `${shown.length} ${shown.length === 1 ? 'job' : 'jobs'} shown`}
      </p>
      {open.loading ? (
        <p className="portal-loading">Loading jobs…</p>
      ) : shown.length === 0 ? (
        all.length === 0 ? (
          <EmptyState href="#/briefs" action="Open my jobs">
            No open jobs right now. Check back soon.
          </EmptyState>
        ) : !searching ? (
          <div className="portal-empty portal-empty-box">
            <p>
              {filter === 'mine'
                ? "You haven't taken any jobs yet."
                : 'No open jobs right now. Check back soon.'}
            </p>
          </div>
        ) : (
          <div className="portal-empty portal-empty-box">
            <p>No jobs match your search.</p>
            <button
              type="button"
              className="btn btn-small"
              onClick={() => {
                setSearch('');
                setFilter('all');
              }}
            >
              Clear search
            </button>
          </div>
        )
      ) : (
        <ul className="portal-list">
          {shown.map((job) => (
            <li key={job.id}>
              <a className="portal-item card" href={`#/jobs/${job.id}`}>
                <span className="portal-item-head">
                  <span className="portal-item-title">{job.title}</span>
                  <JobStatusChip status={job.status} mine={isMine(job)} />
                </span>
                <span className="portal-item-text">{job.message}</span>
                <span className="portal-item-meta">
                  {job.clientName} · posted {formatDate(job.createdAt)}
                </span>
                <span className="portal-item-cta">
                  View job <ArrowRightIcon />
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
