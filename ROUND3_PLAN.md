# Round 3 plan

Runs on localhost against the Firebase emulators (Auth + Firestore), so no Firebase keys are needed to try it.

## Order of work

1. **Round 2 bug fixes**
   - `server/mergeDraft.ts`: the AI may relabel or add points, never drop a rule-based point whose quote passes the trust check. Used in `server/handler.ts`.
   - `shared/build/tidyQuestions.ts`: dedupe questions by normalised text and by point; one proper question for conflicting dates. Used in `shared/trust/trustCheck.ts` and `shared/build/buildQuestions.ts`.
   - Speed: `/api/analyze` accepts `{ draftOnly: true }`; the paste screen shows the draft at once and swaps in the AI recheck when it lands ("Rechecked by AI").
   - `src/components/icons.tsx`: plain magnifier for Review.
2. **Firebase setup and auth with roles**: `firebase.json`, `.firebaserc`, `firestore.rules`, `firestore.indexes.json`; `src/firebase/` (client init, auth hook, API client); `server/firebase/admin.ts` (token check); `server/api/` (one handler per action) wired into `server/dev.ts` and `api/[...path].ts`.
3. **Demo mode**: `server/api/demo.ts` seeds a demo client and 3 jobs (`demoOwner`, `expireAt` +24h); view toggle in the app header.
4. **Jobs**: post (client), list with search and status filter, take (transaction).
5. **Send and client inbox**: brief created from a taken job, reviewed with the existing workspace, then sent (version 1).
6. **Answers and the vague-answer check**: `shared/flow/vagueAnswer.ts`, `shared/flow/answerPoint.ts`.
7. **Final brief build**: `shared/flow/finalBrief.ts`.
8. **Approvals and versions**: `shared/flow/approvals.ts` (pure state changes, approval reset).
9. **Compare**: `shared/flow/compareVersions.ts`.
10. **Final brief page and download**: Markdown file plus print-to-PDF view.
11. **Accessibility pass**: keyboard, focus, labels, `aria-live`, 360px.
12. **Docs**: README, `docs/ARCHITECTURE.md`, `docs/TESTING.md`, `docs/PRIVACY_SECURITY.md`, `docs/ROADMAP.md`.

Each piece: format, lint, types, tests, build, then commit.

## Tests to add

Vague-answer check (40+ cases), final brief build, version compare, approval reset, AI merge rule, question dedupe, Firestore rules (emulator, `npm run test:rules`).
