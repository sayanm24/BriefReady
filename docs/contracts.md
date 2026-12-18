# Shared contracts

## Role-aware home (freelancer Client jobs tab, client workspace)

### src/home/homeSession.ts (no firebase imports)

```ts
import type { Role } from '../../shared/flow/types';
export const HOME_ROLE_KEY = 'briefready.homeRole'; // localStorage
export const HOME_ROLE_EVENT = 'briefready:homerole'; // window event, fired by setHomeRole
export function getHomeRole(): Role | null;
export function setHomeRole(role: Role | null): void;
export function useHomeRole(): Role | null; // useSyncExternalStore (event + 'storage')
export function isHomeRoute(path: string): boolean; // '/jobs*' | '/post' | '/my-jobs' | '/briefs*'
```

Set only for a real (non-anonymous, non-demo) user with a role. Cleared on sign-out / demo / no user.

### src/home/HomePortal.tsx (lazy chunk; default export)

```ts
export default function HomePortal(props: { path: string; role: Role }): JSX.Element;
// <SessionProvider> + screenFor(path, session.view ?? role); shows 'Loading…' while session loads.
```

### src/portal/screens.tsx

```ts
export function screenFor(path: string, view: Role): ReactNode | null; // moved from PortalApp.tsx
```

### src/firebase/session.tsx (addition)

```ts
export async function signOutFromHome(): Promise<void>; // signOut(auth) + setHomeRole(null)
```

### src/components/StepRail.tsx

```ts
export type RailItemId =
  | 'home'
  | 'paste'
  | 'review'
  | 'edit'
  | 'ask' // anonymous + freelancer
  | 'jobs' // freelancer "Client jobs"
  | 'post'
  | 'myJobs'
  | 'inbox'; // client
export type StepId = 'paste' | 'review' | 'edit' | 'ask'; // unchanged
export interface RailItem {
  id: RailItemId;
  label: string;
  Icon: ComponentType<{ size?: number }>;
}
export const ANON_ITEMS: RailItem[]; // Home, Paste, Review, Edit, Ask (today's list)
export const FREELANCER_ITEMS: RailItem[]; // ANON_ITEMS + { id:'jobs', label:'Client jobs' }
export const CLIENT_ITEMS: RailItem[]; // Home, Post a job, My jobs, Inbox
interface StepRailProps {
  items: RailItem[];
  current: RailItemId; // 'home' is never shown active
  isEnabled: (id: RailItemId) => boolean; // 'home' always enabled
  onSelect: (id: RailItemId) => void; // 'home' included (replaces onHome)
}
```

Glide index = items.findIndex(current) (min 1); widths re-measured when item ids change;
stagger `--i` per item; hover-open, intro-hiding unchanged.

### PasteScreen props (addition)

```ts
mode?: 'paste' | 'client';  // default 'paste'
main?: ReactNode;           // client: rendered after ScrollIntro instead of the paste section
```

Client workspace heading keeps id `paste-main-heading`.

### Rail id -> hash path (App.tsx)

jobs -> `#/jobs`, post -> `#/post`, myJobs -> `#/my-jobs`, inbox -> `#/briefs`; home/paste steps clear the hash.
After sign-in / role choice (non-demo): `setHomeRole(view); goHome()`.

## Multi-take jobs, Accept, Inbox, Approvals (supersedes parts of the section above)

### Data model (shared/flow/types.ts) — additive, no migration

```ts
export type JobStatus = 'open' | 'taken' | 'closed'; // unchanged ids; 'taken' = locked to one freelancer
export type BriefStatus =
  'draft' | 'sent' | 'answering' | 'ready' | 'changes_requested' | 'approved' | 'declined';
interface JobDoc {
  // existing fields kept
  status: JobStatus; // 'open' while any number of freelancers take it; 'taken' after accept
  freelancerId: string | null; // the ACCEPTED freelancer (null until accept)
  briefId: string | null; // the ACCEPTED brief (null until accept)
  takenBy?: string[]; // every freelancer who took it (new; missing on legacy docs)
  acceptedAt?: number | null;
}
interface BriefDoc {
  // existing fields kept
  sentAt?: number | null; // set by briefs/send
  acceptedAt?: number | null; // set when the client accepts this brief
  declinedAt?: number | null; // set when another brief for the job was accepted
}
interface UserDoc {
  seen?: { jobs?: number; inbox?: number };
} // epoch ms, written by users/seen
JOB_STATUS_LABELS.taken = 'Assigned';
BRIEF_STATUS_LABELS.declined = 'Closed';
```

New brief doc id for takes: `${jobId}_${freelancerUid}` (idempotent per freelancer). Legacy random ids stay valid.

### shared/flow/jobFlow.ts (new, pure, unit-tested in tests/jobFlow.test.ts)

```ts
export const ASSIGNED_MESSAGE = 'This job has been given to another freelancer.';
export function takersOf(job: Pick<JobDoc, 'takenBy' | 'freelancerId'>): string[];
// job.takenBy ?? (job.freelancerId ? [job.freelancerId] : [])
export type TakeDecision =
  { kind: 'create' } | { kind: 'existing'; briefId: string } | { kind: 'refuse'; message: string };
export function takeDecision(
  job: JobDoc,
  uid: string,
  existingBriefId: string | null,
): TakeDecision;
// existing brief -> existing; status 'open' -> create; legacy taken+mine -> existing(job.briefId); else refuse
export interface AcceptPlan {
  declineIds: string[];
} // sibling briefs to set 'declined'
export function acceptPlan(
  job: JobDoc,
  brief: BriefDoc & { id: string },
  siblings: (BriefDoc & { id: string })[],
): AcceptPlan;
// throws FlowError: brief draft/declined; job not open unless job.briefId === brief.id (idempotent -> declineIds [])
export function isUnreadJob(job: JobDoc, uid: string, seenAt: number | undefined): boolean; // open, not mine, createdAt > (seenAt ?? 0)
export function isUnreadBrief(b: BriefDoc, seenAt: number | undefined): boolean; // non-draft, (sentAt ?? updatedAt) > (seenAt ?? 0)
export type ApprovalsTab = 'approved' | 'pending';
export function approvalsTab(b: BriefDoc): ApprovalsTab | null; // approved -> 'approved'; draft/declined -> null; else 'pending'
```

`approvals.ts` `assertNotLocked` also throws for `'declined'` ("This brief was closed: the client chose another freelancer.").
`filterJobs` 'mine' = `takersOf(j).includes(uid)`.

### API (server/api/router.ts) — all in transactions

| action                                                                                        | body                          | result                        | rules                                                                                                                                                                                                                                                |
| --------------------------------------------------------------------------------------------- | ----------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `jobs/take` (changed)                                                                         | `{ jobId }`                   | `{ briefId, alreadyYours }`   | freelancer; tx reads job + `briefs/${jobId}_${uid}`; create brief + `takenBy: arrayUnion(uid)`; job status stays 'open'; 409 ASSIGNED_MESSAGE when locked to someone else                                                                            |
| `jobs/accept` (new)                                                                           | `{ briefId }`                 | `{ jobId, declined: number }` | client of the brief; tx reads brief, job, `briefs where jobId==job && demoOwner==same`; writes job `{status:'taken', freelancerId, briefId, acceptedAt}`, brief `{acceptedAt}`, siblings (not approved) `{status:'declined', declinedAt, updatedAt}` |
| `briefs/approve` (changed)                                                                    | unchanged                     | unchanged                     | as client on a job brief with no `acceptedAt`: runs acceptPlan in the same tx first                                                                                                                                                                  |
| `briefs/send` (changed)                                                                       | unchanged                     | unchanged                     | also writes `sentAt`; declined brief -> 409                                                                                                                                                                                                          |
| `users/seen` (new)                                                                            | `{ what: 'jobs' \| 'inbox' }` | `{ at }`                      | any signed-in non-anonymous user; sets `users/{uid}.seen.{what} = now` (demo: no-op ok)                                                                                                                                                              |
| Errors keep `{ error: string }` JSON. Brief actions on a declined brief -> 400 via FlowError. |

### firestore.rules

jobs read adds `|| request.auth.uid in resource.data.get('takenBy', [])` (real data branch). Open jobs still readable by any freelancer.
Briefs unchanged (members). Users unchanged (self read, no client writes).
Indexes: jobs `takenBy array-contains + demoOwner`; briefs `jobId == + demoOwner ==` (server tx query).

### Client queries (src/portal/queries.ts)

```ts
takenByMeQuery(who); // where('takenBy','array-contains',uid) + demoOwner (real only, as today)
export const userRef = (uid: string) => doc(db, 'users', uid);
```

Client inbox/approvals reuse `myBriefsQuery` (client is a member of every brief for its jobs), filtered client-side.

### Rail (src/components/StepRail.tsx)

```ts
export type RailItemId =
  'home' | 'paste' | 'review' | 'edit' | 'ask' | 'jobs' | 'post' | 'myJobs' | 'approvals' | 'inbox';
export interface RailItem {
  id: RailItemId;
  label: string;
  Icon: ComponentType<{ size?: number }>;
}
export const FREELANCER_ITEMS: RailItem[]; // ANON_ITEMS + jobs 'Client jobs' + inbox 'Inbox'
export const CLIENT_ITEMS: RailItem[]; // home, post 'Post a job', myJobs 'My jobs', approvals 'Approvals', inbox 'Inbox'
interface StepRailProps {
  items;
  current;
  isEnabled;
  onSelect; // unchanged
  badges?: Partial<Record<RailItemId, number>>; // >0 shows a count pill (99+), aria-label "N new"
  account?: { role: Role; busy: boolean; onSignOut: () => void }; // bottom block: "Client"/"Freelancer" + Sign out
}
```

Paths (App.tsx): jobs `#/jobs`, post `#/post`, myJobs `#/my-jobs`, approvals `#/approvals`, inbox `#/inbox` (both roles).
`isHomeRoute` adds `/inbox`, `/approvals`. `screenFor`: `/inbox` client -> ClientInbox, freelancer -> JobInbox;
`/approvals` client -> Approvals. `/briefs` (BriefList) unchanged for demo portal / freelancer.

### src/home/RailBadges.tsx (lazy chunk, default export, renders null)

```ts
export default function RailBadges(props: {
  role: Role;
  onCounts: (b: Partial<Record<RailItemId, number>>) => void;
}): null;
// own auth + Firestore listeners (users/{uid}, open jobs / my briefs); freelancer -> { inbox }, client -> { inbox }
```

### New screens (src/portal)

- `client/ClientInbox.tsx` `ClientInbox()`: non-draft briefs grouped by job; row: title, freelancer, BriefStatusChip,
  Accepted/Closed chip, "New" if unread vs seen captured before mount; row link `#/briefs/:id`; inline Accept when job open.
  Calls `users/seen {what:'inbox'}` on mount.
- `client/Approvals.tsx` `Approvals()`: tabs Approved / Not approved using `ws-tabs` / `ws-tab` / `is-active` / `ws-tab-count`
  markup (role=tablist, arrow keys), lists by `approvalsTab`.
- `freelancer/JobInbox.tsx` `JobInbox()`: open jobs newest first, "New" chip, link `#/jobs/:id`; calls `users/seen {what:'jobs'}` on mount.
- BriefPage (client): `Accept this freelancer` button when job-linked, not draft/declined, no acceptedAt, job open; declined notice for both sides.

### Client home (App.tsx / PasteScreen / ClientIntro)

`src/home/ClientIntro.tsx` `ClientIntro(props: { onPost: () => void })`: static hero, 4 steps
(Post a job, Freelancers send briefs, Answer and compare, Accept one), primary CTA "Post a job".
PasteScreen `mode='client'` renders `<ClientIntro/>` + `main` (no ScrollIntro, no "Your client workspace" card, no HomeAccess);
keeps an element with id `paste-main-heading` before `main`. HomeAccess signed-in branch -> null (sign-out lives in the rail).
