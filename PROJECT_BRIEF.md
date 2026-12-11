# BriefReady — project brief

## Goal

CodeEncoders hackathon, Round 2. A freelancer pastes a vague client message and gets a draft brief: Confirmed requirements, Unclear wording and Missing decisions, each with the client's exact words quoted. Code decides what is Confirmed; the AI only proposes candidate points.

## Status

2026-12-11: White page with blue top bar and orange accents; example cards fade blue → orange on hover. All examples, eval cases and the demo use Indian names, places and ₹ (lakh/crore understood by the trust check). Bug log in BUGS.md. 65 tests pass; lint, types and build clean.

Logo (SVG, src/components/Logo.tsx + public/favicon.svg) and tagline "Brief generation & a freelancer platform" in the top bar. UI is neumorphic (warm yellowish off-white #f7f5ef base, raised/inset shadows); buttons are glossy white pills that turn orange gel on hover (no outer ring). Review request: page details fade away, the message box zooms in, then a ~5s scan lights up the client quotes as the line passes (examples too). Priorities: high red, medium orange, low blue; freelancer picks priority when adding a question. Browser Back from the review returns to the paste page (History API). UI never says whether AI or Basic mode ran. Missing is red.

- Code: trust check, Basic mode, API handler, React workspace and examples are specified in PLAN.md; source files were not re-checked in this pass.
- Evaluation: `eval/results.md` holds Basic-mode numbers only (10 cases, 70 quotes, 0 blocked, 72% agreement).
- README.md: written for judges (Round 2).
- AI path: tested with mocked responses only, no live OpenRouter key yet.
- Live app: not deployed yet, so the README link is a placeholder.

## Checklist

- [x] Trust check, Basic mode and tests verified (60 tests pass)
- [x] Evaluation run, results in eval/results.md
- [x] README.md
- [x] PROJECT_BRIEF.md
- [ ] Replace OWNER/REPO in README CI badge after GitHub push
- [x] CI workflow written (format, lint, type-check, tests, build); confirm it passes after the first push
- [ ] Deploy on Vercel with OPENROUTER_API_KEY and OPENROUTER_MODEL set
- [ ] Add live URL to README
- [ ] Live-key test of the AI path
- [x] Final check: npm test, lint, typecheck, build

## Next steps

1. Push to GitHub and fill in the badge link.
2. Deploy to Vercel and add the live URL to the README.
3. Run one real AI evaluation if a key is available, then update the README table (label it as AI mode).
4. Re-run the full check list before submission.

## Risks

- AI path has no live test yet.
- Basic mode cannot detect conflicting dates.
- In-memory cache and rate limit reset per serverless instance.
