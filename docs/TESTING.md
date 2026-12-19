# Testing

## Summary

| Suite                          | Command                                                                      | Result                                                                              |
| ------------------------------ | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Unit                           | `npm test`                                                                   | 748 tests in 28 files                                                               |
| Emulator                       | `npm run test:emulator`                                                      | 49 tests in 3 files                                                                 |
| Tricky-message judge set       | `npm run judge`                                                              | 383/383 checks pass                                                                 |
| Evaluation (Basic mode)        | `npm run evaluate`                                                           | 91% agreement (58/64), 100% of Confirmed points with a real quote, 4 extra points   |
| Vague-answer check             | `npm run evaluate:answers`                                                   | 48 labelled answers: 87.0% of vague caught (20/23), 92.0% of clear accepted (23/25) |
| Lint, types, build, formatting | `npm run lint`, `npm run typecheck`, `npm run build`, `npm run format:check` | Run before each commit                                                              |

The evaluation numbers above are Basic mode (`OPENROUTER_API_KEY` unset). With a key, `npm run evaluate` also fills an "AI + trust check" column in `eval/results.md`; that run has not been done yet.

## Vague-answer check (`npm run evaluate:answers`)

48 client answers to real follow-up questions, labelled by hand as vague (the freelancer still cannot plan or price from it) or clear, in `eval/answers/cases.json`. The check was not tuned on them. The script writes `eval/answers.md`.

| Measure                | Result                  |
| ---------------------- | ----------------------- |
| Total cases            | 48 (23 vague, 25 clear) |
| Vague answers caught   | 87.0% (20/23)           |
| Clear answers accepted | 92.0% (23/25)           |

Misses: "Someone from the team" (final approval), "I think my nephew bought something once" (hosting) and "Modern, like the big apps" were accepted as clear; "Within 6 weeks from the advance payment" (date) and "An Android app first, website later" (platform) were sent back for a follow-up.

## Unit tests (`npm test`)

748 tests in 28 files. They need no network and no emulators. They cover:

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

The team fills this in: one person signs in as the client on one device and another as the freelancer on a second device, and they go from posting a job to an approved brief.

| Date | Devices | Result |
| ---- | ------- | ------ |
|      |         |        |
|      |         |        |

## Outside testers

Filled in by the team with real people only. Rows stay empty until someone outside the team has actually tried the app.

| Date | Tester (name or role) | Device/browser | Task | What happened | Fixed? |
| ---- | --------------------- | -------------- | ---- | ------------- | ------ |
|      |                       |                |      |               |        |
|      |                       |                |      |               |        |
|      |                       |                |      |               |        |
