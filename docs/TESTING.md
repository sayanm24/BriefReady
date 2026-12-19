# Testing

## Summary

| Suite                          | Command                                                                      | Result                                                                                 |
| ------------------------------ | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Unit                           | `npm test`                                                                   | 725 tests in 26 files                                                                  |
| Emulator                       | `npm run test:emulator`                                                      | 47 tests in 3 files                                                                    |
| Tricky-message judge set       | `npm run judge`                                                              | 383/383 checks pass                                                                    |
| Evaluation (Basic mode)        | `npm run evaluate`                                                           | 73 expected labels matched, 0 missed, 100% quotes valid, 91% agreement, 4 extra points |
| Lint, types, build, formatting | `npm run lint`, `npm run typecheck`, `npm run build`, `npm run format:check` | Run before each commit                                                                 |

The evaluation run uses Basic mode (`OPENROUTER_API_KEY` unset).

## Unit tests (`npm test`)

725 tests in 26 files. They need no network and no emulators. They cover:

- the basic (rule-based) analyser
- the trust check
- the vague-answer check, including 76 new answer cases (with the 5 that were reported to us)
- tidy answer lines (a clear answer turned into a short line plus the exact quote)
- shared responsibilities ("X will do A, but you should B" becomes two Responsibility points)
- approval rules: readiness when a point is "Not decided yet", a stale version being rejected, and a double approve
- the final brief build, version compare, the AI merge rule, question dedupe, Markdown export, the cache, the rate limit and the API handler (with faked AI replies)

The 383 tricky-message checks in `tests/judge/` run as part of this suite.

## Emulator tests (`npm run test:emulator`)

47 tests in 3 files. They start the Auth and Firestore emulators (Java 21 needed), run, and stop them. They also run in GitHub Actions as the `emulator` job.

They cover:

- the full story, from posting a job to a locked approval
- the "Not decided yet" path through to approval
- Request changes resetting approvals and reopening questions
- a stale approve and a double approve
- a non-member trying to request changes (checked through the API and through the rules)
- Reset demo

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

## Outside testers

Filled in by the team with real people only. Rows stay empty until someone outside the team has actually tried the app.

| Date | Tester (name or role) | Device/browser | Task | What happened | Fixed? |
| ---- | --------------------- | -------------- | ---- | ------------- | ------ |
|      |                       |                |      |               |        |
|      |                       |                |      |               |        |
|      |                       |                |      |               |        |
