// Which portal screen a #/ path shows for one side. Used by PortalApp and the home page.
import type { ReactNode } from 'react';
import type { Role } from '../../shared/flow/types';
import { Approvals } from './client/Approvals';
import { ClientInbox } from './client/ClientInbox';
import { JobInbox } from './freelancer/JobInbox';
import { AnswerScreen } from './client/AnswerScreen';
import { MyJobs } from './client/MyJobs';
import { PostJob } from './client/PostJob';
import { BriefList } from './brief/BriefList';
import { BriefPage } from './brief/BriefPage';
import { FinalBriefPage } from './brief/FinalBriefPage';
import { JobDetail } from './freelancer/JobDetail';
import { JobList } from './freelancer/JobList';
import { ReviewJob } from './freelancer/ReviewJob';
import { Profile } from './Profile';

export function screenFor(path: string, view: Role): ReactNode | null {
  const [, first, id, sub] = path.split('/');
  if (first === 'jobs' && id && view === 'freelancer') return <JobDetail jobId={id} />;
  if (first === 'jobs' && view === 'freelancer') return <JobList />;
  if (first === 'post' && view === 'client') return <PostJob />;
  if (first === 'my-jobs' && view === 'client') return <MyJobs />;
  if (first === 'inbox') return view === 'client' ? <ClientInbox /> : <JobInbox />;
  if (first === 'approvals' && view === 'client') return <Approvals />;
  if (first === 'briefs' && id && sub === 'review' && view === 'freelancer')
    return <ReviewJob briefId={id} />;
  if (first === 'briefs' && id && sub === 'answer' && view === 'client')
    return <AnswerScreen briefId={id} />;
  if (first === 'briefs' && id && sub === 'final') return <FinalBriefPage briefId={id} />;
  if (first === 'briefs' && id) return <BriefPage briefId={id} />;
  if (first === 'briefs') return <BriefList />;
  if (first === 'profile') return <Profile />;
  return null;
}
