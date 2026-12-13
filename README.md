# BriefReady

[![CI](https://github.com/sayanm24/BriefReady/actions/workflows/ci.yml/badge.svg)](https://github.com/sayanm24/BriefReady/actions/workflows/ci.yml)

Clients rarely send a clear brief. You get "need a website, something modern, budget around 50k, by Diwali if possible" and have to work out the rest yourself.

BriefReady helps with that. Paste the client's message (an email, a WhatsApp chat or your call notes) and it splits everything into what's **confirmed**, what's **unclear** and what's **missing**. Each point comes with the client's exact words. You also get a draft brief, a checklist and a short list of questions to send back before you quote a price.

One rule shaped the whole build: a point is only marked Confirmed if the client's own words back it up. That check is plain code, not the AI, so the AI can't sneak in a requirement the client never asked for.

Live app: _add the Vercel URL here after deploying_

![BriefReady intro](docs/screenshots/01-intro.png)

## Try it

1. Open the live app. Watch the short intro or hit **Skip intro**.
2. Pick one of the 10 examples, or paste your own message and click **Review request**.
3. Look through the result, fix anything you disagree with, then copy the questions or the whole brief.

The examples load from saved results, so they work without an API key and nothing gets sent anywhere.

## A quick tour

### Paste the message

Paste up to 10,000 characters. There are 10 examples if you just want to see how it works: a vague bakery site, a clinic booking app, a two-line kirana request, a streetwear brand written entirely in slang, an event site where the client contradicts themselves, and a few more.

![Paste screen](docs/screenshots/02-paste.png)

### Review

The client's message stays on the left with every quoted phrase highlighted, and clicking a highlight takes you to its point. On the right, each point shows its status, the exact quote and a one-line reason. Features also get a short "what to build" hint. The bar at the top shows how many quotes were checked and how many claims were blocked.

![Review tab](docs/screenshots/03-review.png)

### Unclear points

This client gave two different budgets (₹50,000 and ₹40,000), wants the site to look "festive" and go live "quickly", and says the last site was "too slow" without giving a target. Each of these is marked Unclear, and the vague word is pointed out.

![Unclear filter](docs/screenshots/04-unclear.png)

### Brief

The draft brief is built only from Confirmed points. You can edit, reorder or delete any line, and undo goes back 50 steps. Anything you change gets an "Edited by you" tag in copies and exports, so your wording never looks like the client's.

![Brief tab](docs/screenshots/05-brief.png)

### Questions

These are the questions to send the client. They only cover things that are unclear or missing, never things the client already told you. Each has a priority (dark red for high, dark orange for medium, dark blue for low) that you can change, plus a short note on why it's worth asking.

![Questions tab](docs/screenshots/06-questions.png)

### The step rail

On a computer, the rail on the left stays as a thin strip of icons so it doesn't get in the way. Move your mouse over it (or tab into it) and it opens to show the step names. On a phone it turns into a bar at the bottom.

![Step rail, collapsed and expanded](docs/screenshots/07-rail.png)

## How it works

Our own rule-based analyser runs first, every time. If an API key is set, the AI then checks that draft and corrects it. If the AI is down or we've hit the API limit, you still get the analyser's draft. Whichever result comes out goes through the same trust check before you see it.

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

**The analyser.** `server/basic/segment.ts` breaks the message into short phrases and `server/basic/classify.ts` works out what each phrase is. `server/basicAnalyze.ts` then puts it all together. It knows about:

- things the client rules out ("no mobile app")
- changes of mind ("actually, scratch the blog")
- the difference between a budget and a price
- dates that get corrected or conflict
- who is responsible for what ("my cousin will write the text")
- questions the client asks back
- quoted email replies, signatures and greetings
- text that tries to give the AI instructions

**The AI recheck.** The AI gets the client's message together with the analyser's draft. Its job is to fix the draft: correct wrong labels, add anything the rules missed and drop anything the message doesn't support. It never starts from scratch, and it can only quote the client's exact words. It makes one call at temperature 0.2 with a 25-second timeout, and a failed call gets one retry.

**When the API limit is hit.** If OpenRouter replies with `429 Too Many Requests`, we don't retry. The server stops calling the AI for as long as OpenRouter asks (its `Retry-After` header), or 60 seconds if it doesn't say, and never longer than 10 minutes. Until then, every request gets the analyser's draft straight away. Timeouts, broken JSON and other errors fall back the same way, so nobody sees an error just because the AI isn't available.

**Cache.** Good AI results are saved under a hash of the message, so pasting the same text twice is instant. Results from the analyser alone aren't cached, so the AI gets another try once the pause is over.

## Trust check rules

- A quote only counts if it really appears in the client's text. Case, extra spaces and curly or straight quote marks are ignored.
- A claim without a real quote is dropped and counted as blocked. If it was about something important, it comes back as a Missing point.
- If a number, date or amount isn't in the quote it came with, the point moves to Unclear and is counted as blocked. This covers lakh and crore as well as ₹.
- A vague word in a quote ("around", "quickly", "festive", "if possible", or slang like "lowkey") moves the point to Unclear and names the word.
- Every high-priority Unclear or Missing point gets a question.
- The brief and the checklist are built in code from Confirmed points only.
- The title is checked too. If it has a number or date that isn't in its quote, the client's own words are used instead.

## What's in the app

| Part          | What it does                                                                                                                                                                                 |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Review        | Confirmed, Unclear and Missing points grouped by category, each with its quote, the reason, the vague word if there is one, and a "what to build" hint for features (38 rules, no AI).       |
| Highlights    | Every quote is highlighted in the original message. Click it or press Enter to jump to its point. If two points share a phrase, clicking again switches between them.                        |
| Brief         | Edit the title, summary, deliverables, features, constraints and open decisions. Reorder, add or delete lines (delete asks you to click twice). Undo goes back 50 steps.                     |
| Questions     | Up to 7 questions, most important first, each with a reason. You can change the priority and add your own.                                                                                   |
| Export        | Copy everything, copy just the questions, download Markdown or print. Your edits are always marked "Edited by you".                                                                          |
| Progress      | A bar showing something like "6 of 13 points confirmed", plus how many quotes were checked and how many claims were blocked.                                                                 |
| Safety        | If the message tries to give the AI instructions, they're ignored and flagged. Messages that aren't project requests (a recipe, "call me") get one question back instead of a made-up brief. |
| Intro         | A five-step scroll intro (Paste, Scan, Review, Edit, Ask) that plays by itself and can be skipped.                                                                                           |
| Accessibility | Works with the keyboard, shows clear focus, uses AA contrast, respects reduced motion and has screen-reader labels.                                                                          |

## Decisions we made, and why

- **The analyser goes first and the AI checks it.** The draft is ready before we call the AI, so falling back costs nothing, the app keeps working at zero cost when we hit the API limit, and the AI gets something concrete to correct instead of a blank page.
- **We don't retry on a rate limit.** Retrying a 429 only burns time. We wait out the pause and serve the analyser's draft in the meantime.
- **The trust logic is pure functions** in `shared/`, so we can test it without a server or a browser.
- **Client and server share Zod schemas**, so both check the same shapes. The AI's JSON is checked against the same schema too.
- **The examples are saved results.** They work offline and without a key.
- **The package is CommonJS** so Vercel can resolve imports that have no file extension.
- **Your edits never pass as the client's words.** Anything you change is tagged in every copy and export.
- **The intro moves on by itself.** A lot of people, judges included, open a link and wait instead of scrolling. If nothing happens for 0.6 seconds after a step finishes, the next one plays. It pauses while your mouse is over the step card or the timeline, stops at Welcome, and is off if your device asks for reduced motion.
- **The rail waits a moment before opening and closing.** It opens 0.12 seconds after your mouse arrives and closes 0.25 seconds after it leaves, so it doesn't flicker when the mouse just passes by.

## What we used

- **OpenRouter** chat completions API. The default model is `openai/gpt-4o-mini`. Set `OPENROUTER_MODEL` to use any other OpenRouter model (Claude, Gemini, Llama and so on) without touching the code.
- React 18, Vite 5, TypeScript and Zod.
- Express for local development, and `@vercel/node` for the Vercel API function.
- Vitest for tests.
- ESLint, Prettier, concurrently, tsx and dotenv.
- Google Fonts: Bricolage Grotesque, Instrument Sans and Source Serif 4.
- Vercel for hosting and GitHub Actions for CI.

## How well it works

```
npm run evaluate
```

This uses the AI if `OPENROUTER_API_KEY` is set and the analyser alone if not. The numbers below come from `eval/results.md` and are for the **analyser alone**, since we didn't have an AI key while building.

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

"Agreement" means a point we expected was found with the same status and quoting the same words. "Extra points" are quoted points we didn't expect.

### Tricky test messages

We also wrote a test report of our own, with 25 tricky messages meant to test the tool the way a judge might. They live in `tests/judge/` with a check for every bug we found, plus more checks for problems that turned up when we retested. That's 383 checks, and they all pass. A few examples: nothing the client ruled out gets marked Confirmed, no budget is split at a comma, and the questions fit the kind of job.

They run as part of `npm test`. `npm run judge` prints a scoreboard, and `npm run judge T12` shows the full result for one message.

We tuned the rules against these 25 messages and used the 10 evaluation cases above to make sure we weren't just fitting to them. Agreement on those went from 75% to 91%.

### Tests

There are 484 tests across 15 files, including the 383 checks above. They cover the trust check, the analyser, the brief and question builders, the vague-word list, the cache, the rate limit and the API handler. The handler tests fake the AI's replies and check three things: the AI receives the draft, a 429 pauses the AI without a second call, and server errors fall back to the analyser.

## Known limitations

- We've only tested the AI path with fake replies, not with a real API key yet.
- The analyser runs on rules tuned against 35 messages, so new ways of phrasing things can still slip through. When one does, we add it to `tests/judge/` before fixing it.
- Mixed Hindi and English (Hinglish) is only partly understood by the rules.
- The cache, the rate limit and the AI pause are kept in memory, so each Vercel instance has its own copy. Another instance might try the API once before it pauses too, but the user still gets the analyser's result.
- There are no accounts or sharing yet. Those are planned for Round 3.

## Running it locally

You need Node 20 or newer.

```
npm install
cp .env.example .env        # optional: add OPENROUTER_API_KEY
npm run dev                 # Vite on port 5173, API on port 8787 via proxy
```

Without a key everything still works on the analyser alone, and the examples are the same.

| Command                | What it does                                           |
| ---------------------- | ------------------------------------------------------ |
| `npm test`             | Runs all tests, including the tricky-message checks    |
| `npm run judge`        | Scoreboard for the tricky messages (`T12` for one)     |
| `npm run evaluate`     | Runs the 10 evaluation cases, writes `eval/results.md` |
| `npm run lint`         | ESLint                                                 |
| `npm run typecheck`    | TypeScript                                             |
| `npm run format:check` | Prettier                                               |
| `npm run build`        | Production build into `dist/`                          |

### Environment variables

| Name                 | Needed? | Default              | What it's for                                          |
| -------------------- | ------- | -------------------- | ------------------------------------------------------ |
| `OPENROUTER_API_KEY` | No      | empty                | Turns on the AI recheck. Get one at openrouter.ai/keys |
| `OPENROUTER_MODEL`   | No      | `openai/gpt-4o-mini` | Any model ID from openrouter.ai/models                 |

## Deploying

1. Import the repository in Vercel.
2. Add `OPENROUTER_API_KEY`, and `OPENROUTER_MODEL` if you want a different model.

`vercel.json` sets the build command to `npm run build`, the output folder to `dist`, and gives `api/analyze.ts` up to 60 seconds.

## Where things are

```
shared/          schemas, types, trust check, brief/checklist/question builders,
                 vague-word list, build hints, gap topics, clarify questions, formatters
server/          analyze handler, rule-based analyser (basicAnalyze.ts), OpenRouter
                 client with the rate-limit pause, prompt, cache, rate limit, dev server
server/basic/    analyser parts: segment.ts and classify.ts
api/             Vercel function (analyze.ts)
src/             React app: intro, paste screen, workspace, step rail, examples
scripts/         evaluate.ts
eval/            evaluation requests and results
tests/           Vitest tests; tests/judge/ has the 25 tricky test messages
docs/            screenshots for this README
```

## A note on AI tools

We used AI tools (Claude Code) while building this, to help write and review code. We checked every feature ourselves, with tests and by using the app.
