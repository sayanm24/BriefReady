// Live "new" counts for the home rail (lazy chunk, renders nothing).
// Freelancer: open jobs posted since the last Inbox visit. Client: briefs sent since the last visit.
// Both: brief updates (answers, follow-ups, approvals) since the last Inbox visit.
import { useEffect, useRef } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { onSnapshot, type Unsubscribe } from 'firebase/firestore';
import { unreadActivity } from '../../shared/flow/activity';
import { isUnreadBrief, isUnreadJob } from '../../shared/flow/jobFlow';
import type { BriefDoc, JobDoc, Role, UserDoc } from '../../shared/flow/types';
import type { RailItemId } from '../components/StepRail';
import { auth } from '../firebase/client';
import { freelancerJobsQuery, myBriefsQuery, userRef } from '../portal/queries';

type Counts = Partial<Record<RailItemId, number>>;

export default function RailBadges({
  role,
  onCounts,
}: {
  role: Role;
  onCounts: (b: Counts) => void;
}): null {
  const report = useRef(onCounts);
  report.current = onCounts;

  useEffect(() => {
    let stops: Unsubscribe[] = [];
    const stopAll = () => {
      stops.forEach((s) => s());
      stops = [];
    };

    const stopAuth = onAuthStateChanged(auth, (user) => {
      stopAll();
      if (!user || user.isAnonymous) {
        report.current({});
        return;
      }
      const who = { uid: user.uid, isDemo: false };
      let seen: UserDoc['seen'];
      let seenLoaded = false; // no count until we know when the user last looked
      let jobs: JobDoc[] = [];
      let briefs: BriefDoc[] = [];
      const emit = () => {
        if (!seenLoaded) return;
        const updates = unreadActivity(briefs, role, seen?.inbox);
        const inbox =
          (role === 'freelancer'
            ? jobs.filter((j) => isUnreadJob(j, user.uid, seen?.jobs)).length
            : briefs.filter((b) => isUnreadBrief(b, seen?.inbox)).length) + updates;
        report.current({ inbox });
      };
      // A failed listener just leaves the badge at its last count.
      const ignore = () => undefined;

      stops.push(
        onSnapshot(
          userRef(user.uid),
          (snap) => {
            seen = (snap.data() as UserDoc | undefined)?.seen;
            seenLoaded = true;
            emit();
          },
          ignore,
        ),
      );
      if (role === 'freelancer')
        stops.push(
          onSnapshot(
            freelancerJobsQuery(who),
            (snap) => {
              jobs = snap.docs.map((d) => d.data() as JobDoc);
              emit();
            },
            ignore,
          ),
        );
      stops.push(
        onSnapshot(
          myBriefsQuery(who),
          (snap) => {
            briefs = snap.docs.map((d) => d.data() as BriefDoc);
            emit();
          },
          ignore,
        ),
      );
    });

    return () => {
      stopAuth();
      stopAll();
    };
  }, [role]);

  return null;
}
