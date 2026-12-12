# BriefReady

![CI](https://github.com/OWNER/REPO/actions/workflows/ci.yml/badge.svg)
<!-- replace OWNER/REPO after pushing to GitHub -->

## What it is

A freelancer pastes a vague message from a client. BriefReady returns a draft brief that separates **Confirmed requirements**, **Unclear wording** and **Missing decisions**, quoting the client's exact words for each point. It also gives a deliverables checklist and questions to ask the client. Code, not the AI, decides what counts as Confirmed.

Live app: _add the Vercel URL here after deploying_

## Try it in 3 steps

1. Open the live app link.
2. Click one of the examples, or paste a client message into the text box.
3. Review the result. Edit the brief if needed, then copy the questions or the full brief.

## How it works

```
Browser --POST /api/analyze--> Server handler
                                 |
                                 |-- cache hit? --> return saved result
                                 |-- rate limit (10 per minute per IP)
                                 |
                                 v
                    OpenRouter (one call, temperature 0.2,
                    25 s timeout, one retry)
                                 |
                                 v
                    Trust check (pure functions in shared/trust)
                                 |
                                 v
                    AnalyzeResult --> Browser
```

- **AI path:** one call to OpenRouter. The model returns candidate points with quotes. The trust check then verifies them against the original text.
- **Basic mode:** a rule-based analyser (`server/basicAnalyze.ts`) is used when no API key is set, when the AI call fails, or when it times out. Its output passes the same trust check.
- **Cache:** results are keyed by a SHA-256 hash of the normalised text. The cache is in memory.
- **Rate limit:** 10 requests per minute per IP address. This is also in memory.

## Trust check rules

- A quote counts as found only when it matches the client's text, ignoring case, extra whitespace, and curly vs straight quotes.
- A claim with no quote is dropped. If it is an important category it becomes a Missing item. Otherwise it is removed. Each such claim is counted as blocked.
- A number, date or currency that does not appear in the quote is moved to Unclear and counted as blocked.
- A vague term inside a quote moves the item to Unclear.
- Every high-priority Unclear or Missing item has a question.
- The brief and the checklist are assembled by code from Confirmed items only.

## Main technical decisions

- Zod schemas are shared by the client and the server, so both check the same shapes.
- Trust logic lives in `shared/` as pure functions, so it can be tested without a server or a browser.
- The examples are bundled as saved results, so they work offline and without an API key.
- The package is CommonJS, so Vercel can resolve extensionless imports.
- Edits made by the user are tagged "Edited by you" and are never shown as client words.
- Edits can be undone one step at a time.
- **The intro plays by itself.** The landing intro shows five steps (Paste, Scan, Review, Edit, Ask, then Welcome). Each step plays when you scroll. If you don't scroll for 0.6 seconds after a step finishes, the next one starts on its own. We added this because many first-time visitors (and judges opening the link) wait for something to happen instead of scrolling, and then never see how the app works. Scrolling, swiping, the arrow keys and the timeline still work at any time. The auto-play waits while the pointer is over the step card or the timeline, stops at Welcome, and is off when the device asks for reduced motion.

## APIs, models, libraries and services

- OpenRouter chat completions API. Default model: `openai/gpt-4o-mini`, configurable with `OPENROUTER_MODEL`.
- React 18, Vite 5, TypeScript, Zod.
- Express, used for local development only.
- `@vercel/node` for the Vercel API function.
- Vitest for tests.
- ESLint, Prettier, concurrently, tsx and dotenv for tooling.
- Google Fonts: Bricolage Grotesque, Instrument Sans, Source Serif 4.
- Vercel for hosting.
- GitHub Actions for CI.

## Evaluation

Run the evaluation with:

```
npm run evaluate
```

It uses the AI path if `OPENROUTER_API_KEY` is set. Otherwise it runs in Basic mode.

The table below is copied from `eval/results.md`. These numbers are from **Basic mode**, because no AI key was available during development.

| Case                                  | Mode  | Quotes checked | Blocked | Confirmed with real quote | Agreement   | Extra points |
| ------------------------------------- | ----- | -------------- | ------- | ------------------------- | ----------- | ------------ |
| Vague mithai & bakery website         | basic | 7              | 0       | 100%                      | 57% (4/7)   | 1            |
| Detailed clinic booking app           | basic | 18             | 0       | 100%                      | 89% (16/18) | 0            |
| Jaipur diya online store              | basic | 7              | 0       | 100%                      | 100% (6/6)  | 0            |
| Contradictory sangeet event site      | basic | 13             | 0       | 100%                      | 64% (7/11)  | 2            |
| Instruction injection                 | basic | 4              | 0       | 100%                      | 67% (2/3)   | 0            |
| Udaipur wedding photographer          | basic | 5              | 0       | 100%                      | 75% (3/4)   | 1            |
| Friendly message with no requirements | basic | 3              | 0       | 100%                      | n/a (0/0)   | 3            |
| Vague chai startup logo               | basic | 2              | 0       | 100%                      | 25% (1/4)   | 0            |
| Udaipur wedding website               | basic | 6              | 0       | 100%                      | 60% (3/5)   | 1            |
| Yoga app with conflicting dates       | basic | 7              | 0       | 100%                      | 100% (6/6)  | 0            |
| **All 10 cases**                      |       | 72             | 0       | 100%                      | 75%         | 8            |

Agreement counts an expected label as matched when a reviewed point quoting the same words has the same status. Extra points are quoted points that match no expected label.

## Known limitations

The full list of bugs we found and fixed is in [BUGS.md](BUGS.md).

- The AI path is tested only with mocked responses. It has not been tested with a live API key.
- Basic mode is heuristic. For example, conflicting dates are not detected. Conflicting budgets are.
- The cache and the rate limit are in memory, so they reset for each serverless instance.
- There are no accounts and no sharing. This is planned for Round 3.
- English only.

## Run locally

Requires Node 20 or later.

```
npm install
cp .env.example .env        # optional: add OPENROUTER_API_KEY
npm run dev                 # Vite on port 5173, API on port 8787 via proxy
```

Other commands:

```
npm test                    # Vitest
npm run lint                # ESLint
npm run typecheck           # TypeScript
npm run build               # production build to dist/
```

Without an API key the app runs in Basic mode.

## Deploy

1. Import the repository in Vercel.
2. Set the environment variables `OPENROUTER_API_KEY` and `OPENROUTER_MODEL`.

`vercel.json` sets the build command to `npm run build`, the output folder to `dist`, and the maximum duration of `api/analyze.ts` to 60 seconds.

## Project structure

```
shared/      schemas, types, trust check, brief and checklist builders, formatters
server/      analyze handler, OpenRouter client, prompt, Basic mode, cache, rate limit, dev server
api/         Vercel function (analyze.ts)
src/         React app: paste screen, workspace, state, bundled examples
scripts/     evaluate.ts
eval/        evaluation requests and results
tests/       Vitest tests
```

## Note

AI tools (Claude Code) were used during development to write and review code. Every feature was checked with tests and manual runs.
