# BriefReady

![CI](https://github.com/OWNER/REPO/actions/workflows/ci.yml/badge.svg)
<!-- replace OWNER/REPO after pushing to GitHub -->

**Turn a vague client message into a clear, checkable project brief.**

A freelancer pastes what the client sent: an email, a WhatsApp chat or call notes. BriefReady sorts every point into **Confirmed**, **Unclear** or **Missing**, quotes the client's exact words for each one, and writes a draft brief, a deliverables checklist and the questions to send back before quoting a price.

**Code, not the AI, decides what counts as Confirmed.** Every point must be backed by words that really appear in the client's message. Anything the AI invents is blocked.

Live app: _add the Vercel URL here after deploying_

![BriefReady intro](docs/screenshots/01-intro.png)

---

## Contents

- [Try it in 3 steps](#try-it-in-3-steps)
- [Screenshots](#screenshots)
- [How it works](#how-it-works)
- [Trust check rules](#trust-check-rules)
- [Features](#features)
- [Main technical decisions](#main-technical-decisions)
- [APIs, models, libraries and services](#apis-models-libraries-and-services)
- [Evaluation](#evaluation)
- [Known limitations](#known-limitations)
- [Run locally](#run-locally)
- [Deploy](#deploy)
- [Project structure](#project-structure)

---

## Try it in 3 steps

1. Open the live app. Watch the short intro, or click **Skip intro**.
2. Click one of the 10 examples, or paste a client message and click **Review request**.
3. Check the result, edit the brief if needed, then copy the questions or the whole brief.

The examples open instantly from saved results, so they work without an API key and send nothing anywhere.

---

## Screenshots

### 1. Paste the client's message

Paste any message of up to 10,000 characters, or pick one of 10 examples covering a vague bakery site, a clinic booking app, a two-line kirana request, Gen-Z slang, a contradictory event site and more.

![Paste screen](docs/screenshots/02-paste.png)

### 2. Review: every point with the client's exact words

The client's message stays on the left, with every quoted phrase highlighted; click a highlight to jump to its point. On the right, each point shows its status, the exact quote, why it got that status and, for features, what to build. The bar at the top shows how many quotes were checked and how many unsupported claims were blocked.

![Review tab](docs/screenshots/03-review.png)

### 3. Unclear points say what is vague and why

Filter by Confirmed, Unclear or Missing. Here the client gave two budgets (₹50,000 and ₹40,000), asked for a site that is "festive" and "quick", and complained the old site was "slow" without giving a target. BriefReady flags each one and names the vague word.

![Unclear filter](docs/screenshots/04-unclear.png)

### 4. Brief: an editable draft built only from Confirmed points

Title, summary, deliverables, features, constraints and open decisions. Every line can be edited, moved or deleted, with 50 steps of undo. Anything you change is tagged "Edited by you" in copies and exports, so it is never passed off as the client's words.

![Brief tab](docs/screenshots/05-brief.png)

### 5. Questions to send back, most important first

Each question is about something Unclear or Missing, never about something the client already said. Priority is shown as a solid colour tag (high = dark red, medium = dark orange, low = dark blue) that you can change, and each question says why it is worth asking.

![Questions tab](docs/screenshots/06-questions.png)

### 6. Step rail

On desktop, the left rail is a slim strip of icon tiles. Hover over it, or tab into it, and it opens to show every step name; it closes when the mouse leaves or when you press Esc. On phones it becomes a bottom bar.

![Step rail, expanded](docs/screenshots/07-rail.png)

---

## How it works

**Our own algorithm always runs first. The AI only rechecks its work, and the app keeps working when the AI can't.**

```
Browser --POST /api/analyze--> Server handler
                                 |
                                 |-- input check (length, empty, format)
                                 |-- rate limit (10 requests per minute per IP)
                                 |-- cache hit? --> return the saved AI result
                                 v
                    1. Rule-based analyser  (server/basicAnalyze.ts)
                       always runs, no network, builds a full draft
                                 |
                                 v
                    2. AI recheck  (OpenRouter, if a key is set and not paused)
                       gets the client message + the draft, then fixes
                       labels, adds missed points, removes unsupported ones
                                 |
                  success -------+------- any failure / rate limit
                     |                          |
                 AI result              the rule-based draft
                     \                          /
                      v                        v
                    3. Trust check  (shared/trust, pure functions)
                       every quote verified against the original text
                                 |
                                 v
                    AnalyzeResult --> Browser
```

**1. Rule-based analyser (always first).** `server/basic/` splits the message into phrases (`segment.ts`), works out what each phrase is (`classify.ts`) and `server/basicAnalyze.ts` resolves the whole message. It handles:

- exclusions ("no mobile app") and changes of mind ("scratch the blog")
- budgets as opposed to prices or fees
- corrected or conflicting dates, and responsibilities ("my cousin will write the text")
- client questions and open decisions
- quoted email replies, signatures, greetings and text written to the AI

Every result starts as this draft, so a user always gets an answer.

**2. AI recheck.** If `OPENROUTER_API_KEY` is set, the AI receives both the client message and the draft. It keeps the correct points, fixes wrong categories or priorities, adds points the rules missed and drops points the message doesn't support. It never starts from scratch, and it must quote only the client's exact words. It makes one call with temperature 0.2 and a 25-second timeout, and transient errors get one retry.

**3. When the API limit is reached.** If OpenRouter answers `429 Too Many Requests`, the server doesn't retry. It pauses the AI for the time OpenRouter asks for (the `Retry-After` header, or 60 seconds by default, 10 minutes at most). During the pause every request goes straight to the rule-based draft, with no wasted calls and no waiting. A timeout, bad JSON or any other error also falls back to the draft. Users never see an error just because the AI is unavailable.

**4. Trust check.** Whichever result wins, AI or rules, passes the same code-based check before it reaches the browser (see below).

**Cache.** Successful AI results are saved under a SHA-256 hash of the normalised text, so the same message pasted twice gets the same answer instantly. Rule-based results are not cached, so the AI gets a fresh chance once a pause ends.

---

## Trust check rules

- A quote counts as found only when it matches the client's text, ignoring case, extra whitespace, and curly as opposed to straight quotes.
- A claim with no real quote is dropped. If it is an important category it becomes a Missing item; otherwise it is removed. Each one is counted as **blocked**.
- A number, date or currency that is not in its quote moves the point to Unclear and is counted as blocked. This covers lakh and crore as well as ₹.
- A vague word inside a quote ("around", "quickly", "festive", "if possible", slang such as "lowkey") moves the point to Unclear and names the word.
- Every high-priority Unclear or Missing point gets a question.
- The brief and the checklist are put together by code from Confirmed points only.
- The title is checked too: if it has a number or date that isn't in its quote, the client's own words are used instead.

---

## Features

| Area          | What you get                                                                                                                                                                                      |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Review        | Confirmed, Unclear and Missing points grouped by category. Each has the exact quote, the reason for its status, the vague word if any, and a "What to build" hint for features (38 rules, no AI). |
| Highlights    | Every quote is highlighted in the original message. Click or press Enter to jump to its point; a phrase used by two points cycles between them.                                                   |
| Brief         | Editable title, summary, deliverables, features, constraints and open decisions. Move, delete (with a second click to confirm) and add. Undo up to 50 steps.                                      |
| Questions     | Up to 7 questions, most important first, each with a reason. Priority is changeable, and you can add your own questions with an optional reason.                                                  |
| Export        | Copy all, copy questions, Markdown download and print. User edits are always marked "Edited by you".                                                                                              |
| Readiness     | A bar showing "6 of 13 points confirmed", plus how many quotes were checked and how many claims were blocked.                                                                                     |
| Safety        | Text in the message that tries to instruct the AI is ignored and flagged. Messages that aren't project requests (a recipe, "call me") get one question instead of a fake brief.                   |
| Intro         | A five-step scroll intro (Paste, Scan, Review, Edit, Ask) that plays by itself, with a Skip intro button.                                                                                         |
| Accessibility | Keyboard navigation everywhere, visible focus, AA colour contrast, reduced-motion support and screen-reader labels.                                                                               |

---

## Main technical decisions

- **Algorithm first, AI as a reviewer.** The rule-based draft is always ready before the AI is called. This makes the app fast to fail over, keeps working at zero cost when the API limit is hit, and gives the AI a concrete draft to correct instead of a blank page.
- **Rate-limit pause instead of retries.** A 429 is never retried. The server waits out the `Retry-After` time and serves the rule-based draft meanwhile.
- **Trust logic as pure functions** in `shared/`, so it can be tested without a server or a browser.
- **Shared Zod schemas** between client and server, so both check the same shapes. The AI's JSON is validated against the same schema.
- **Saved example results**, so the 10 examples work offline and without an API key.
- **CommonJS package**, so Vercel can resolve imports without file extensions.
- **User edits are never shown as client words.** They are tagged "Edited by you" everywhere they are copied or exported.
- **The intro plays by itself.** If you don't scroll for 0.6 seconds after a step finishes, the next step starts. Many first-time visitors, judges included, wait for something to happen instead of scrolling. The auto-play waits while the pointer is over the step card or timeline, stops at Welcome, and is off for reduced motion.
- **Auto-expanding step rail.** The rail stays a slim strip of icon tiles so it never covers the work. It opens 0.12 seconds after the mouse arrives and closes 0.25 seconds after it leaves, so it doesn't flicker as the mouse passes.

---

## APIs, models, libraries and services

- **OpenRouter** chat completions API. The default model is `openai/gpt-4o-mini`; set `OPENROUTER_MODEL` to use any other OpenRouter model (Claude, Gemini, Llama and others) without code changes.
- React 18, Vite 5, TypeScript and Zod.
- Express, for local development only, and `@vercel/node` for the Vercel API function.
- Vitest for tests.
- ESLint, Prettier, concurrently, tsx and dotenv for tooling.
- Google Fonts: Bricolage Grotesque, Instrument Sans and Source Serif 4.
- Vercel for hosting and GitHub Actions for CI.

---

## Evaluation

```
npm run evaluate
```

This uses the AI path if `OPENROUTER_API_KEY` is set; otherwise it runs the rules only. The table is copied from `eval/results.md`. These numbers are **rules only**, because no AI key was available during development.

| Case                                  | Mode  | Quotes checked | Blocked | Confirmed with real quote | Agreement    | Extra points |
| ------------------------------------- | ----- | -------------- | ------- | ------------------------- | ------------ | ------------ |
| Vague mithai & bakery website         | basic | 7              | 0       | n/a                       | 71% (5/7)    | 0            |
| Detailed clinic booking app           | basic | 18             | 0       | 100%                      | 100% (18/18) | 0            |
| Jaipur diya online store              | basic | 7              | 0       | 100%                      | 100% (6/6)   | 0            |
| Contradictory sangeet event site      | basic | 11             | 0       | 100%                      | 73% (8/11)   | 1            |
| Instruction injection                 | basic | 5              | 0       | 100%                      | 67% (2/3)    | 1            |
| Udaipur wedding photographer          | basic | 6              | 0       | 100%                      | 100% (4/4)   | 1            |
| Friendly message with no requirements | basic | 0              | 0       | n/a                       | n/a (0/0)    | 0            |
| Vague chai startup logo               | basic | 5              | 0       | 100%                      | 100% (4/4)   | 0            |
| Udaipur wedding website               | basic | 7              | 0       | 100%                      | 100% (5/5)   | 1            |
| Yoga app with conflicting dates       | basic | 7              | 0       | 100%                      | 100% (6/6)   | 0            |
| **All 10 cases**                      |       | 73             | 0       | 100%                      | 91%          | 4            |

Agreement counts an expected label as matched when a reviewed point quoting the same words has the same status. Extra points are quoted points that match no expected label.

### Tricky test messages

The 25 messages from our own test report (written to test the tool the way a judge might) are kept in `tests/judge/`, with one check per reported bug plus checks for every problem found when we retested: **383 checks, all passing**. Examples include "no ruled-out item confirmed", "no budget split at a comma" and "the right questions for the job". They run with `npm test`. `npm run judge` prints a scoreboard, and `npm run judge T12` shows one message's full output.

The rules were tuned against these messages. The 10 evaluation cases above served as a separate check that the changes didn't just fit those messages: agreement there rose from 75% to 91%.

### Test suite

**484 tests** across 15 files (including the 383 tricky-message checks) cover the trust check, the rule-based analyser, the brief and question builders, the vague-word list, the cache, the rate limit and the API handler. The handler tests use mocked AI replies and check that the draft is sent to the AI, that a 429 pauses the AI with no second call, and that server errors fall back to the rules.

---

## Known limitations

Every bug we found and fixed, what caused it and how we fixed it, is in **[BUGS.md](BUGS.md)** (also as [BUGS.pdf](BUGS.pdf)).

- The AI path is tested only with mocked replies, not with a live API key.
- The rules are heuristic, tuned on 35 messages; new phrasing can slip through. Each new miss should be added to `tests/judge/` first.
- Mixed Hindi–English (Hinglish) messages are only partly understood by the rules.
- The cache, the rate limit and the AI pause are kept in memory, so each Vercel server instance has its own. Another instance may try the API once before it pauses too; the user still gets the rule-based result.
- There are no accounts or sharing yet; these are planned for Round 3.

---

## Run locally

Requires Node 20 or later.

```
npm install
cp .env.example .env        # optional: add OPENROUTER_API_KEY
npm run dev                 # Vite on port 5173, API on port 8787 via proxy
```

Without an API key the app runs on the rule-based analyser only. Everything works, and the examples are unchanged.

| Command                | What it does                                              |
| ---------------------- | --------------------------------------------------------- |
| `npm test`             | All Vitest tests, including the tricky-message checks     |
| `npm run judge`        | Tricky-message scoreboard (`npm run judge T12` for one)   |
| `npm run evaluate`     | Runs the 10 evaluation cases and writes `eval/results.md` |
| `npm run lint`         | ESLint                                                    |
| `npm run typecheck`    | TypeScript                                                |
| `npm run format:check` | Prettier                                                  |
| `npm run build`        | Production build to `dist/`                               |

### Environment variables

| Name                 | Required | Default              | Purpose                                                 |
| -------------------- | -------- | -------------------- | ------------------------------------------------------- |
| `OPENROUTER_API_KEY` | No       | (empty)              | Turns on the AI recheck. Get one at openrouter.ai/keys. |
| `OPENROUTER_MODEL`   | No       | `openai/gpt-4o-mini` | Any model ID from openrouter.ai/models.                 |

---

## Deploy

1. Import the repository in Vercel.
2. Set `OPENROUTER_API_KEY` and, optionally, `OPENROUTER_MODEL`.

`vercel.json` sets the build command to `npm run build`, the output folder to `dist`, and the maximum duration of `api/analyze.ts` to 60 seconds.

---

## Project structure

```
shared/          schemas, types, trust check, brief/checklist/question builders,
                 vague-word list, build hints, gap topics, clarify questions, formatters
server/          analyze handler, OpenRouter client (with rate-limit pause),
                 prompt, cache, rate limit, dev server
server/basic/    rule-based analyser parts: segment.ts, classify.ts (basicAnalyze.ts sits in server/)
api/             Vercel function (analyze.ts)
src/             React app: intro, paste screen, workspace, step rail, examples
scripts/         evaluate.ts
eval/            evaluation requests and results
tests/           Vitest tests; tests/judge/ holds the 25 tricky test messages
docs/            README screenshots
```

---

## Note

AI tools (Claude Code) were used during development to write and review code. Every feature was checked with tests and by running the app.
