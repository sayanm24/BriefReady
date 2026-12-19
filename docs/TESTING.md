# Testing

## Summary

| Suite                                                | Command | Result |
| ---------------------------------------------------- | ------- | ------ |
| All results below were measured on 19 December 2026. |

| Suite                          | Command                                                                      | Result                                                                                     |
| ------------------------------ | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Unit                           | `npm test`                                                                   | 773 tests in 32 files                                                                      |
| Emulator                       | `npm run test:emulator`                                                      | 49 tests in 3 files                                                                        |
| Tricky-message judge set       | `npm run judge`                                                              | 383/383 checks pass                                                                        |
| Evaluation, Basic mode         | `npm run evaluate`                                                           | 91% agreement (58/64), 100% of Confirmed points with a real quote, 4 extra points          |
| Evaluation, AI + trust check   | `npm run evaluate` with `OPENROUTER_API_KEY` set                             | 91% agreement (58/64), 100% with a real quote, 4 extra points; 10 of 10 AI calls succeeded |
| Vague-answer check             | `npm run evaluate:answers`                                                   | 48 labelled answers: 91.3% of vague caught (21/23), 92.0% of clear accepted (23/25)        |
| Two-session live test          | Playwright script, laptop and phone sessions at once                         | Posted job to locked brief, every live update under 1.5 s (see below)                      |
| Lint, types, build, formatting | `npm run lint`, `npm run typecheck`, `npm run build`, `npm run format:check` | Run before each commit                                                                     |

## AI evaluation (`npm run evaluate` with a key)

Run with a live OpenRouter key and `openai/gpt-4o-mini`. The AI path is the same as on the live site: the analyser's draft goes to the AI, the AI rechecks it, code merges the two, and the trust check decides what is Confirmed. All 10 calls succeeded, so no case fell back to Basic.

- Scores were identical to Basic mode on every case: 91% agreement (58/64), 100% of Confirmed points with a real quote, 4 extra points, 0 claims blocked.
- Compared with the analyser's draft, the AI changed two points in all. In the sangeet case it moved "who looks after it after launch" from Responsibilities to Open decisions. In the injection case it dropped a correct rule-based point, which the server put back.
- One AI call took between 2.2 s (the friendly message with no requirements) and 20.2 s (the detailed clinic app), 11.8 s on average.

The per-case table is in the README under "How well it works", and the raw output is in `eval/results.md`.

## Vague-answer check (`npm run evaluate:answers`)

48 client answers to real follow-up questions, labelled by hand as vague (the freelancer still cannot plan or price from it) or clear, in `eval/answers/cases.json`. The check was not tuned on them. The script writes `eval/answers.md`.

| Measure                | Result                  |
| ---------------------- | ----------------------- |
| Total cases            | 48 (23 vague, 25 clear) |
| Vague answers caught   | 91.3% (21/23)           |
| Clear answers accepted | 92.0% (23/25)           |

Misses: "I think my nephew bought something once" (hosting) and "Modern, like the big apps" were accepted as clear. "Within 6 weeks from the advance payment" (date) and "An Android app first, website later" (platform) were sent back for a follow-up. Before the Round 4 fixes, "Someone from the team" (final approval) also got through, and vague answers caught was 87.0% (20/23).

## Unit tests (`npm test`)

773 tests in 32 files. They need no network and no emulators. They cover:

- the basic (rule-based) analyser
- the trust check
- the vague-answer check, including 76 new answer cases (with the 5 that were reported to us)
- tidy answer lines (a clear answer turned into a short line plus the exact quote)
- shared responsibilities ("X will do A, but you should B" becomes two Responsibility points)
- approval rules: readiness when a point is "Not decided yet", a stale version being rejected, and a double approve
- answers that never delete facts: the seeded saree brief and five similar ones keep every confirmed fact of version 1 in the final brief, and Compare shows "about 60 → 60 products at launch"
- answer lines that keep their topic ("Languages: English and Marathi", "Hosting and domain: To be confirmed"), with no doubled labels
- the final brief build, version compare, the AI merge rule, question dedupe, Markdown export, the cache, the rate limit and the API handler (with faked AI replies)

The 383 tricky-message checks in `tests/judge/` run as part of this suite.

## Emulator tests (`npm run test:emulator`)

49 tests in 3 files. They start the Auth and Firestore emulators (Java 21 needed), run, and stop them. They also run in GitHub Actions as the `emulator` job.

They cover:

- the full story, from posting a job to a locked approval
- the "Not decided yet" path through to approval
- both sides approving version N, with the lock, the final version and the sign-off all on version N
- version history: every version has its date and who made it, including versions made after an approval
- Request changes resetting approvals and reopening questions
- a stale approve and a double approve
- a non-member trying to request changes (checked through the API and through the rules)
- Reset demo, in two steps (clear, then seed), with different answers for the seeded questions; about 0.5 to 1 s on the emulator

`tests-emulator/firestoreRules.test.ts` checks `firestore.rules` with `@firebase/rules-unit-testing`. Attack cases:

| Attack                                                             | Expected |
| ------------------------------------------------------------------ | -------- |
| A client reads someone else's brief, its questions or its versions | Denied   |
| A client lists briefs they are not a member of                     | Denied   |
| A client sets their own brief's status to approved                 | Denied   |
| A client writes an approval, a question status or a version        | Denied   |
| A freelancer takes an already-taken job by writing to it           | Denied   |
| A freelancer takes an open job without the API                     | Denied   |
| A client posts a job, or anyone creates a brief, from the browser  | Denied   |
| One demo visitor reads another visitor's demo job                  | Denied   |
| A user changes their own role                                      | Denied   |
| A signed-out visitor reads jobs or briefs                          | Denied   |

It also checks the allowed reads, including the exact queries the app runs.

`tests-emulator/apiFlow.test.ts` runs the API actions against the emulator, including two freelancers racing for one job (exactly one wins, the other gets "Another freelancer has already taken this job.").

## Manual checks

Each piece was checked with format, lint, type check, tests and build before it was committed.

## Two-device test

The client and the freelancer each sign in on their own screen and go from posting a job to an approved brief, at the same time, on the live site.

| Date        | Devices                                                                                                                                                                          | Result                                                                                                                                                                                               |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 19 Dec 2026 | Two separate browser sessions on one laptop, driven by a Playwright script. Client: Chrome at 1440 × 900. Freelancer: Chrome emulating an Android phone at 360 × 780 with touch. | Passed. Posted job to locked brief (version 2, 4 of 5 answers clear, 1 not decided). Every change showed on the other side in 0.0–0.8 s with no reload. "Rechecked by AI" shown. Step timings below. |
| 19 Dec 2026 | Same                                                                                                                                                                             | First attempt. Found that "You will look after updates, fixes and backups" is marked vague for the maintenance question. Not fixed yet (see ROADMAP).                                                |
|             | Two real devices (for example a laptop and an Android phone), two people                                                                                                         | Not run yet                                                                                                                                                                                          |

Step timings from the passing run:

| Step                                                | Who, where        | Time   |
| --------------------------------------------------- | ----------------- | ------ |
| Reset demo                                          | Client, laptop    | 13.6 s |
| Post a job                                          | Client, laptop    | 0.9 s  |
| Job appears in Find jobs, no reload                 | Freelancer, phone | 0.1 s  |
| Take this job, review ready (AI recheck already in) | Freelancer, phone | 7.1 s  |
| Send to client                                      | Freelancer, phone | 0.6 s  |
| Brief appears in the Inbox, no reload               | Client, laptop    | 0.8 s  |
| Vague answer, follow-up shown                       | Client, laptop    | 3.6 s  |
| Approve version 2                                   | Client, laptop    | 1.8 s  |
| Approve version 2, brief locks                      | Freelancer, phone | 1.4 s  |
| "Approved by both" shows on the laptop, no reload   | Client, laptop    | 0.0 s  |

The screenshots `docs/screenshots/12-…` to `14-…` come from this run. After it, Reset demo (16.2 s) put the demo accounts back to their three clean jobs.

## Test rounds

| Date        | Who tested                        | What was tested                                                        | What happened                                     | Fixed?      |
| ----------- | --------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------- | ----------- |
| 19 Dec 2026 | Round 4 test report (see BUGS.md) | Every screen of both roles, the AI path, the answer check, phone width | 62 bugs logged (BUGS.md rows 45–55)               | Yes, all 62 |
| 19 Dec 2026 | Team, scripted two-session run    | Full journey on the live site                                          | Passed; see the two-device test above             | n/a         |
| 19 Dec 2026 | Team, live-key evaluation         | `npm run evaluate` with the AI on                                      | 10 of 10 AI calls succeeded, same scores as Basic | n/a         |

## Outside testers

Filled in with real people only. A row is added only after someone outside the team has actually tried the app, so the table starts empty.

| Date | Tester (name or role) | Device/browser | Task | What happened | Fixed? |
| ---- | --------------------- | -------------- | ---- | ------------- | ------ |
|      |                       |                |      |               |        |
