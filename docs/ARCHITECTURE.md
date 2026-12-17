# Architecture

## Overview

```
 Browser (React, Vite)                         Server (Express locally, Vercel functions)
 ┌─────────────────────────────┐               ┌──────────────────────────────────────────┐
 │ Home: Paste a request ──────┼── POST ──────▶│ /api/analyze                              │
 │   (no sign-in)              │  /api/analyze │   rule-based analyser → AI recheck        │
 │                             │               │   → merge rule → trust check              │
 │ Portal (#/…): jobs, briefs, │               │                                           │
 │   answers, approvals        │── POST ──────▶│ /api/{group}/{action}                     │
 │                             │  + ID token   │   verify Firebase ID token                │
 │   Firebase Auth             │               │   validate body (zod)                     │
 │   Firestore: READ ONLY      │               │   run action in a Firestore transaction   │
 │   (live listeners)          │               │   (firebase-admin)                        │
 └──────────────┬──────────────┘               └──────────────────┬────────────────────────┘
                │ reads, checked by firestore.rules                │ writes
                ▼                                                  ▼
          ┌──────────────────────── Firestore ─────────────────────────┐
          │ users/{uid}   jobs/{jobId}   briefs/{briefId}               │
          │                              ├─ questions/{qid}             │
          │                              └─ versions/{n}                │
          └─────────────────────────────────────────────────────────────┘
```

Locally, Auth and Firestore are the Firebase emulators (`npm run dev` starts them), so no Firebase project or keys are needed.

## Data model

| Path                          | Fields                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users/{uid}`                 | `role` (`freelancer` \| `client`), `name`, `email`, `isDemo`, `createdAt`                                                                                                                                                                                                                                                                                 |
| `jobs/{jobId}`                | `clientId`, `clientName`, `title`, `message`, `status` (`open` \| `taken` \| `closed`), `freelancerId` (null until taken), `briefId`, `createdAt`, `demoOwner`, `expireAt` (demo only)                                                                                                                                                                    |
| `briefs/{briefId}`            | `jobId`, `title`, `freelancerId`, `clientId`, `members` [freelancer, client], names, `sourceText`, `points[]`, `status` (`draft` \| `sent` \| `answering` \| `ready` \| `changes_requested` \| `approved`), `currentVersion`, `approvals` { freelancer, client: {version, at} \| null }, `changeRequest`, `lockedAt`, `demoOwner`, `expireAt` (demo only) |
| `briefs/{id}/questions/{qid}` | `text`, `why`, `priority`, `pointId`, `alsoFor[]`, `order`, `status` (`open` \| `clear` \| `vague` \| `not_decided`), `answers[]` { text, at, notDecided, vagueTerms[], followUp }, `acceptedAsTbc`                                                                                                                                                       |
| `briefs/{id}/versions/{n}`    | full snapshot: `points`, `final` (the built brief), `questions` (text, status, last answer), `reason` (`sent` \| `answers` \| `changes_requested` \| `approved`), `note`, `createdBy`, `createdAt`                                                                                                                                                        |

A point is a review item plus `source`: `request` points quote the job message; `answer` points quote the client's answer, name the question (`topic`) and the point they settle (`resolves`).

`demoOwner` is `null` for real records and the visitor's uid for demo records. Every query in the browser states it, so the rules can prove that demo data is only read by its visitor and real data only by real accounts.

## Status flow

```
draft ──send──▶ sent ──answer──▶ answering ──all settled──▶ ready ──both approve──▶ approved (locked)
                  │                  ▲   │                    │
                  └──────────────────┘   └── answer changes ──┘ (approvals cleared)
   any of sent / answering / ready ──request changes──▶ changes_requested ──finish──▶ ready or answering
```

A question is settled when it is `clear`, or `not_decided` and the freelancer chose "Continue with this as To be confirmed".

New versions are written when the brief is sent, every time the answers leave it ready, on a change request, and once more as the locked snapshot when both approve.

## Why every write goes through the API

The browser can read with live listeners, but `firestore.rules` denies every write. Each change goes through `server/api/router.ts`, which:

1. **Checks who is calling.** It verifies the Firebase ID token, then loads the user's role from `users/{uid}`. A client cannot act as a freelancer, and a member of one brief cannot touch another.
2. **Keeps the trust rules on the server.** Points sent by the freelancer are trust-checked again against the job message. A client's answer is checked by the vague-answer check, then turned into a point by code with its own trust check. Neither side can type a label, a status or an approval.
3. **Keeps related changes together.** Answering a question updates the question, the brief's points and status, clears approvals and may write a version, all in one transaction. "Take this job" is a transaction too, so two freelancers can never take the same job.
4. **Keeps the rules simple.** With no writes from browsers, the rules only describe who can read what, which is easy to test (see `tests-emulator/firestoreRules.test.ts`).

## Where the logic lives

| Module                           | Job                                                                                                         |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `shared/flow/vagueAnswer.ts`     | Clear or vague? Finds vague words and missing dates, amounts or numbers, and writes the follow-up question. |
| `shared/flow/answerPoint.ts`     | Turns a clear answer into a Confirmed point that quotes the client, with the trust check.                   |
| `shared/flow/finalBrief.ts`      | Builds the final brief from Confirmed points and clear answers; everything else is "To be confirmed".       |
| `shared/flow/approvals.ts`       | Approval of the current version, locking, clearing approvals after a change.                                |
| `shared/flow/compareVersions.ts` | Added, removed and changed entries between two versions.                                                    |
| `server/mergeDraft.ts`           | The AI may relabel or add points, never delete a rule-based point whose quote passes the trust check.       |
| `shared/build/tidyQuestions.ts`  | Removes duplicate questions; one real question for conflicting dates.                                       |
| `server/api/*.ts`                | The actions: role, demo seed, jobs, briefs.                                                                 |

All of `shared/` is plain TypeScript with no Firebase, so it is unit-tested without the emulators.
