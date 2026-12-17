# Testing

## Unit tests (`npm test`)

599 tests in 20 files, all passing (last run on 15 Dec 2026). They need no network and no emulators.

| File                          | Tests | What it covers                                                                                                            |
| ----------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------- |
| `tests/judge.test.ts`         | 383   | Our 25 tricky test messages (Round 2)                                                                                     |
| `tests/vagueAnswer.test.ts`   | 68    | Vague-answer check: 23 clear answers, 27 vague answers, 5 "Not decided yet" replies, question kinds and follow-up wording |
| `tests/flow.test.ts`          | 19    | Answer points, final brief build, readiness, approvals (including reset), version compare                                 |
| `tests/tidyQuestions.test.ts` | 15    | Question dedupe and the conflicting-dates question                                                                        |
| `tests/mergeDraft.test.ts`    | 8     | The AI merge rule ("pay with UPI or cards" is never dropped)                                                              |
| `tests/handler.test.ts`       | 8     | API handler with faked AI replies, draft-only mode                                                                        |
| `tests/finalMarkdown.test.ts` | 4     | Markdown export, file names, job search and filter                                                                        |
| other Round 2 files           | 94    | Trust check, analyser, builders, cache, rate limit, input checks                                                          |

## Emulator tests (`npm run test:emulator`)

These start the Auth and Firestore emulators (Java 21 needed), run, and stop them. They also run in GitHub Actions as the `emulator` job.

**Status: written, not yet run on our machine.** We will add the result here after the first run.

`tests-emulator/firestoreRules.test.ts` (18 tests) checks `firestore.rules` with `@firebase/rules-unit-testing`. Attack cases:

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

`tests-emulator/apiFlow.test.ts` (9 tests) runs the API actions against the emulator: two freelancers racing for one job (exactly one wins, the other gets "Another freelancer has already taken this job."), the whole story from send to locked approval, approval reset on a change request, demo seed and reset, one visitor playing both sides, and isolation between demo visitors.

## Manual checks

Each piece was checked with format, lint, type check, tests and build before it was committed.

## Outside-tester log

For the team to fill in after real people try the app.

| Date | Tester | Device / browser | Steps tried | What went wrong | Fixed in |
| ---- | ------ | ---------------- | ----------- | --------------- | -------- |
|      |        |                  |             |                 |          |
|      |        |                  |             |                 |          |
|      |        |                  |             |                 |          |
