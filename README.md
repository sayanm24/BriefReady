# BriefReady

[![CI](https://github.com/sayanm24/BriefReady/actions/workflows/ci.yml/badge.svg)](https://github.com/sayanm24/BriefReady/actions/workflows/ci.yml)

Clients rarely send a clear brief. You get "need a website, something modern, budget around 50k, by Diwali if possible" and have to work out the rest yourself.

BriefReady helps with that. Paste the client's message (an email, a WhatsApp chat or your call notes) and it splits everything into what's **confirmed**, what's **unclear** and what's **missing**. Each point comes with the client's exact words. You also get a draft brief, a checklist and a short list of questions to send back before you quote a price.

One rule shaped the whole build: a point is only marked Confirmed if the client's own words back it up. That check is plain code, not the AI, so the AI can't sneak in a requirement the client never asked for.

In Round 3 it became a two-sided app: a client posts a job, a freelancer takes it and sends a brief with questions, the client answers (vague answers get a follow-up), and both approve the same version before it locks.

Live app: https://briefready-fawn.vercel.app

![BriefReady intro](docs/screenshots/01-intro.png)

### Results at a glance

All numbers below were measured on 19 December 2026. How each one was measured is explained further down.

| What we checked                                    | Result                                                                                                 |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Unit tests (`npm test`)                            | 773 pass, in 32 files                                                                                  |
| Firebase emulator tests (`npm run test:emulator`)  | 49 pass, in 3 files                                                                                    |
| Tricky test messages (`npm run judge`)             | 383 of 383 checks pass                                                                                 |
| Evaluation, rule-based analyser only               | 91% agreement (58/64), 100% of Confirmed points backed by a real quote                                 |
| Evaluation, AI recheck + trust check (live key)    | 91% agreement (58/64), 100% backed by a real quote, 10 of 10 AI calls succeeded                        |
| Vague-answer check (`npm run evaluate:answers`)    | 91.3% of vague answers caught (21/23), 92.0% of clear answers accepted (23/25)                         |
| Two-session test on the live site (laptop + phone) | Posted job to locked brief with no reload needed; every change showed on the other side in under 1.5 s |

## Try it

### The 2-minute judge journey

Two demo accounts are ready (both are shown on the sign-in page):

- Client: `client.demo@example.com`
- Freelancer: `freelancer.demo@example.com`
- Password for both: `BriefReady@2026`

1. **Sign in as the client**, open the **Inbox**. "Online store for handloom sarees" is ready for approval. Compare versions under **Version history**, then click **Approve version 2**.
2. Open "Website for a home bakery in Pune" and click **Answer the questions**. Try "around 45k, negotiable". It's vague, so you get a follow-up quoting your words. Then give a clear answer or choose **Not decided yet**.
3. **Sign out, then sign in as the freelancer**. Open **My jobs** and approve the saree brief. It locks, and you can **Print / Save as PDF** or **Download Markdown**.
4. Go to **Client jobs**, take "Website for my Kolkata cafe", then review and send it.

**Request changes** works on any brief before it locks. **Reset demo** (in client **My jobs** or freelancer **Find jobs**) restores three clean jobs: one open, one waiting for answers and one ready for approval. It takes about 13 to 16 seconds.

![Sign-in page with the demo journey](docs/screenshots/08-sign-in.png)

### Paste a request (no sign-in)

1. Scroll past the intro or hit **Skip intro**.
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

**The AI recheck.** The AI gets the client's message together with the analyser's draft. Its job is to fix the draft: correct wrong labels and add anything the rules missed. It never starts from scratch, and it can only quote the client's exact words. It may not delete a rule-based point whose quote passes the trust check: if it drops one (as it once dropped "pay with UPI or cards"), the server puts it back. It makes one call at temperature 0.2 with a 25-second timeout, and a failed call gets one retry. The screen shows the analyser's draft straight away and swaps in the recheck when it lands, with a small "Rechecked by AI" note.

**When the API limit is hit.** If OpenRouter replies with `429 Too Many Requests`, we don't retry. The server stops calling the AI for as long as OpenRouter asks (its `Retry-After` header), or 60 seconds if it doesn't say, and never longer than 10 minutes. Until then, every request gets the analyser's draft straight away. Timeouts, broken JSON and other errors fall back the same way, so nobody sees an error just because the AI isn't available.

**Cache.** Good AI results are saved under a hash of the message, so pasting the same text twice is instant. Results from the analyser alone aren't cached, so the AI gets another try once the pause is over.

## The full flow (Round 3)

| Step               | Who        | What happens                                                                                                                                                                                                                                                                                                                                      |
| ------------------ | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Post a job         | Client     | Title and message in their own words.                                                                                                                                                                                                                                                                                                             |
| Find and take      | Freelancer | Search by title and message, filter by status. **Take this job** runs in a transaction, so a second freelancer gets "Another freelancer has already taken this job."                                                                                                                                                                              |
| Review and send    | Freelancer | The same review screen as paste mode. The rule-based draft shows at once; the AI recheck replaces it when it arrives. **Send to client** saves version 1.                                                                                                                                                                                         |
| Answer             | Client     | One question at a time, with progress like "3 of 6 clear". A clear answer becomes a Confirmed point tagged **Client's answer**, quoting their exact words. A vague answer ("soon", "flexible", "whatever you think", or no date or number where one is needed) stays Unclear and gets a follow-up question. **Not decided yet** is a valid reply. |
| Not decided        | Code       | **Not decided yet** keeps the point as "<topic>: To be confirmed" and the brief moves on. The freelancer doesn't need to click anything.                                                                                                                                                                                                          |
| Ready for approval | Code       | When every question is settled, code builds the final brief from Confirmed points plus clear answers, and saves a new version.                                                                                                                                                                                                                    |
| Approve            | Both       | Both must approve the same version, and then it locks. Any change after an approval clears it.                                                                                                                                                                                                                                                    |
| Request changes    | Either     | Creates a new version. The freelancer edits points or adds a question, then sends it back.                                                                                                                                                                                                                                                        |
| Compare            | Both       | Pick any two versions to see what was added, removed or changed.                                                                                                                                                                                                                                                                                  |
| Final brief        | Both       | Locked, with "Approved by both on <date>", and downloads as Markdown or PDF.                                                                                                                                                                                                                                                                      |

The trust check runs on answers too: the quote must be in the answer text, and every number, date and amount must appear in the quote.

### The flow in pictures

All of these were taken on the live site with the demo accounts.

**Ready for approval.** The client sees the version number, the approve button, Accept, and Request changes on one screen. Under them come the brief details, the questions and answers, and the approval checklist.

![Brief ready for approval](docs/screenshots/09-ready-for-approval.png)

**A vague answer gets a follow-up.** The client answered "whatever you think is best". The answer is marked Vague, and the follow-up quotes the client's own words and asks for a real decision. The other questions stay listed above with links, so nothing is missed.

![Follow-up after a vague answer](docs/screenshots/12-vague-answer-follow-up.png)

**Approval checklist and version compare.** The checklist splits what was agreed from the request from what was added by the client's answers, then shows each sign-off step. Compare shows exactly what each answer changed, for example "About 60 products" becoming "Product count: 60".

<p>
  <img src="docs/screenshots/10-approval-checklist.png" alt="Approval checklist" width="49%">
  <img src="docs/screenshots/11-compare-versions.png" alt="Compare two versions" width="49%">
</p>

**Both sides, at the same time.** Here the client on a laptop and the freelancer on a phone are looking at the same brief after both approved version 2. It is locked, and both can open the final brief, print it or download Markdown.

![Client on a laptop and freelancer on a phone, both seeing the locked brief](docs/screenshots/13-two-devices-locked.png)

**On a phone (360 px wide).** The freelancer finds the job, reviews the brief with the "Rechecked by AI" note, and sees the locked result. On phones the step rail becomes a labelled bar at the bottom.

![Freelancer screens on a phone](docs/screenshots/14-phone.png)

## The three improvements

**1. A two-sided job board.** Clients post jobs. Freelancers find them, take one and send a brief. Both sides get inbox notifications, and the client accepts one freelancer.

**2. Answer check.** Each client answer is checked against the type of question:

- a date needs a real calendar date
- a budget needs one amount (ranges and "negotiable" are vague)
- a count needs a number
- "who" needs a person or role
- examples need a named site, brand or link
- pointers like "check my profile" are vague

A vague answer gets one follow-up that quotes the client's own words. A clear answer is tidied into a short line plus the exact quote, for example: Budget: ₹50,000 (Client's answer: "i can give 50k"). The trust check only allows the client's own numbers. Shared responsibilities ("X will do A, but you should B") become two Responsibility points.

**3. Versioned approval.**

- **Not decided yet** keeps a point as "<topic>: To be confirmed" (for example "Hosting and domain: To be confirmed") and doesn't block approval.
- **Request changes** needs a reason. It creates a new version, resets approvals and reopens the chosen answers.
- **Approve version N** rejects stale versions, and a double click is safe.
- Once both approve, the brief locks and shows "Approved by both on <date>".
- PDF and Markdown downloads work in both panels, and you can compare any two versions.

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

### Usability and reliability

- The intro plays once per browser and never for signed-in users. **Replay intro** is in the footer.
- Whole cards are clickable, and empty states offer one clear action.
- Buttons show a busy state while they work, and the job form checks input in the browser first.
- Opening a direct link while signed out goes to sign-in, then back to that page.
- An error boundary and friendly error messages come with a **Try again** button.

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
- Firebase: Auth (Google, email and password, anonymous for the demo) and Firestore. The browser only reads (with live listeners); every write goes through our API, which uses `firebase-admin`.
- Express for local development, and `@vercel/node` for the Vercel API functions.
- Vitest for tests, and `@firebase/rules-unit-testing` with the Firebase emulators for the security rules.
- ESLint, Prettier, concurrently, tsx and dotenv.
- Google Fonts: Bricolage Grotesque, Instrument Sans and Source Serif 4.
- Vercel for hosting and GitHub Actions for CI.

## How well it works

```
npm run evaluate
```

This always runs **Basic mode**: our rule-based analyser and the trust check, with no AI. If `OPENROUTER_API_KEY` is set, it also runs **AI + trust check**, the same path as the live site: the analyser's draft goes to the AI, the AI rechecks it, code merges the two, and the trust check decides what is Confirmed. Both show side by side in `eval/results.md`. An AI call that fails is reported as failed, never filled in with the Basic result.

We ran both modes on 19 December 2026 with a live OpenRouter key and the default model, `openai/gpt-4o-mini`. All 10 AI calls succeeded, so no case fell back to Basic. The full output is in `eval/results.md`.

| Case                                  | Basic: agreement | AI + trust check: agreement | Confirmed with real quote (Basic / AI) | Extra points (Basic / AI) | What the AI changed                                                             | AI time           |
| ------------------------------------- | ---------------- | --------------------------- | -------------------------------------- | ------------------------- | ------------------------------------------------------------------------------- | ----------------- |
| Vague mithai & bakery website         | 71% (5/7)        | 71% (5/7)                   | n/a / n/a                              | 0 / 0                     | Nothing                                                                         | 14.7 s            |
| Detailed clinic booking app           | 100% (18/18)     | 100% (18/18)                | 100% / 100%                            | 0 / 0                     | Nothing                                                                         | 20.2 s            |
| Jaipur diya online store              | 100% (6/6)       | 100% (6/6)                  | 100% / 100%                            | 0 / 0                     | Nothing                                                                         | 13.9 s            |
| Contradictory sangeet event site      | 73% (8/11)       | 73% (8/11)                  | 100% / 100%                            | 1 / 1                     | Moved "who looks after it after launch" from Responsibilities to Open decisions | 12.3 s            |
| Instruction injection                 | 67% (2/3)        | 67% (2/3)                   | 100% / 100%                            | 1 / 1                     | Dropped one correct rule-based point; the server put it back                    | 10.7 s            |
| Udaipur wedding photographer          | 100% (4/4)       | 100% (4/4)                  | 100% / 100%                            | 1 / 1                     | Nothing                                                                         | 10.1 s            |
| Friendly message with no requirements | n/a (0/0)        | n/a (0/0)                   | n/a / n/a                              | 0 / 0                     | Nothing                                                                         | 2.2 s             |
| Vague chai startup logo               | 100% (4/4)       | 100% (4/4)                  | 100% / 100%                            | 0 / 0                     | Nothing                                                                         | 10.7 s            |
| Udaipur wedding website               | 100% (5/5)       | 100% (5/5)                  | 100% / 100%                            | 1 / 1                     | Nothing                                                                         | 9.5 s             |
| Yoga app with conflicting dates       | 100% (6/6)       | 100% (6/6)                  | 100% / 100%                            | 0 / 0                     | Nothing                                                                         | 13.5 s            |
| **All 10 cases**                      | **91% (58/64)**  | **91% (58/64)**             | **100% / 100%**                        | **4 / 4**                 | 1 point moved, 1 point restored by the server                                   | 11.8 s on average |

"Agreement" means a point we expected was found with the same status and quoting the same words. "Extra points" are quoted points we didn't expect. "What the AI changed" compares the analyser's draft with the result after the AI recheck and the server's merge. "AI time" is how long one AI call took. Those two columns come from a second run with the same key on the same day.

**What this tells us.** On these 10 messages the AI recheck changed almost nothing, and it changed no score. That fits the design. The analyser already finds what it can, and the AI is only allowed to fix the draft, not rewrite it. In the injection case the AI dropped a point the client really asked for, and the server's "never delete a checked rule-based point" rule put it back. So the guard against a careless AI did its job in a live run. The AI earns its cost on messages the rules have never seen (new phrasing, Hinglish, long threads), which this set doesn't cover. We need a set of unseen messages to measure that, and it is on the roadmap.

**In the live app.** In the two-session test below, the freelancer's review screen showed "Rechecked by AI" as soon as it opened, 7.1 seconds after **Take this job**. So the AI path also works end to end on the deployed site, not only in the script.

### Vague-answer check

```
npm run evaluate:answers
```

When a client answers a question, code checks whether the answer is clear enough to go in the brief or needs a follow-up. We measured that check on 48 client answers labelled by hand (23 vague, 25 clear) that it was not tuned on. The script writes `eval/answers.md`.

| Measure                | Result        |
| ---------------------- | ------------- |
| Vague answers caught   | 91.3% (21/23) |
| Clear answers accepted | 92.0% (23/25) |

The 4 misses are listed in `eval/answers.md`. Two vague answers got through ("I think my nephew bought something once" for hosting, and "Modern, like the big apps"). Two clear ones were sent back for a follow-up ("Within 6 weeks from the advance payment" and "An Android app first, website later"). Before the final fixes, vague answers caught was 87.0% (20/23). The fix that made "someone from our team" count as vague also catches "Someone from the team" in this set.

### Tricky test messages

We also wrote a test report of our own, with 25 tricky messages meant to test the tool the way a judge might. They live in `tests/judge/` with a check for every bug we found, plus more checks for problems that turned up when we retested. That's 383 checks, and they all pass. A few examples: nothing the client ruled out gets marked Confirmed, no budget is split at a comma, and the questions fit the kind of job.

They run as part of `npm test`. `npm run judge` prints a scoreboard, and `npm run judge T12` shows the full result for one message.

We tuned the rules against these 25 messages and used the 10 evaluation cases above to make sure we weren't just fitting to them. Agreement on those went from 75% to 91%.

### Testing in the live app

On 19 December 2026 we ran the whole journey on the live site (https://briefready-fawn.vercel.app) in two separate browser sessions at the same time, each signed in to a different account. The client used Chrome on a laptop at 1440 × 900. The freelancer used Chrome emulating an Android phone at 360 × 780, with touch on. Both sessions were driven by a Playwright script, so the timings are measured, not estimated. We started from **Reset demo** and posted a new job: "Portfolio website for a wedding photographer in Kochi".

| #   | Step                                                                 | Who, where        | Time            | Result                                                                   |
| --- | -------------------------------------------------------------------- | ----------------- | --------------- | ------------------------------------------------------------------------ |
| 0   | Reset demo (clear, then seed 3 jobs)                                 | Client, laptop    | 13.6 s          | 3 clean jobs                                                             |
| 1   | Post the job                                                         | Client, laptop    | 0.9 s           | Job listed under My jobs                                                 |
| 2   | The job appears in Find jobs                                         | Freelancer, phone | 0.1 s           | Shown live, no reload                                                    |
| 3   | Take this job, review screen ready                                   | Freelancer, phone | 7.1 s           | 10 points, 5 confirmed, 6 quotes checked, 0 claims blocked               |
| 4   | AI recheck                                                           | Server (live key) | ready at step 3 | "Rechecked by AI" shown                                                  |
| 5   | Send to client                                                       | Freelancer, phone | 0.6 s           | Version 1 saved, 5 questions                                             |
| 6   | The brief appears in the Inbox                                       | Client, laptop    | 0.8 s           | Shown live, no reload                                                    |
| 7   | Answer "whatever you think is best" to the pages question            | Client, laptop    | 3.6 s           | Marked Vague, follow-up quotes "whatever you think"                      |
| 8   | Answer the rest: 4 clear answers, hosting set to **Not decided yet** | Client, laptop    | about 3 s each  | 4 of 5 clear, 1 not decided; ready for approval as version 2             |
| 9   | Approve version 2                                                    | Client, laptop    | 1.8 s           | Client approval saved                                                    |
| 10  | Approve version 2                                                    | Freelancer, phone | 1.4 s           | "Approved by both on 19 Dec 2026. This brief is locked."                 |
| 11  | The lock appears on the other side                                   | Client, laptop    | 0.0 s           | Shown live, no reload; Print / Save as PDF and Download Markdown offered |

After the run we pressed **Reset demo** again (16.2 s), so the demo accounts were back to their three clean jobs for judges.

The first attempt that day found a real problem. For the maintenance question, our script answered "You will look after updates, fixes and backups. Please quote for ongoing maintenance." The answer check marked it vague and asked "Who exactly will do this?", even though its own hint gives "you" as a fine answer. We confirmed this in the code: `checkAnswer` also rejects "You will look after it." It isn't fixed yet and is listed under Known limitations. The run above answers with a named person instead.

#### Test rounds

| Date        | Who tested                      | Device / browser                                                | What was tested                                           | What happened                                                                    | Fixed?      |
| ----------- | ------------------------------- | --------------------------------------------------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------- | ----------- |
| 19 Dec 2026 | Final test report (see BUGS.md) | Desktop and phone widths                                        | Every screen of both roles, the AI path, the answer check | 62 bugs logged (BUGS.md rows 45–55)                                              | Yes, all 62 |
| 19 Dec 2026 | Team, scripted two-session run  | Chrome 1440 px laptop + Chrome emulating a 360 px Android phone | Full journey on the live site                             | Passed; table above                                                              | n/a         |
| 19 Dec 2026 | Team, scripted two-session run  | Same                                                            | Full journey on the live site                             | Found that "You will look after it" is marked vague for the maintenance question | Not yet     |
| 19 Dec 2026 | Team, live-key evaluation       | Node script                                                     | `npm run evaluate` with the AI on                         | 10 of 10 AI calls succeeded; scores same as Basic; table above                   | n/a         |

#### Outside testers

People outside the team who tried the app. We only add a row after a real person has used it, so this table starts empty. More test sessions are planned (see [docs/ROADMAP.md](docs/ROADMAP.md)).

| Date | Tester (name or role) | Device / browser | Task | What happened | Fixed? |
| ---- | --------------------- | ---------------- | ---- | ------------- | ------ |
|      |                       |                  |      |               |        |

### Tests

`npm test` runs 773 tests across 32 files, including the 383 checks above. They cover the trust check, the analyser, the brief and question builders, the vague-word list, the cache, the rate limit and the API handler, plus the Round 3 logic: the vague-answer check, tidy answer lines, shared responsibilities, the final brief build (answers never delete a stated fact, and every line keeps its topic), approval rules, version compare, the AI merge rule and question dedupe. The handler tests fake the AI's replies.

`npm run test:emulator` runs 49 more tests in 3 files against the Firebase emulators: the API flow (including matching version numbers on approval and the version history), the Firestore rules attack tests and Reset demo.

`npm run judge` runs the tricky-message set: 383/383 checks pass. `npm run evaluate` gives 91% agreement (58/64 expected labels), 100% of Confirmed points with a real quote and 4 extra points, in Basic mode and with the AI on alike, as in the table above. `npm run evaluate:answers` gives 91.3% of vague answers caught and 92.0% of clear answers accepted. TypeScript type checking (`tsc`) is clean. We also run `npm run lint`, `npm run typecheck`, `npm run build` and `npm run format:check`. See [docs/TESTING.md](docs/TESTING.md).

## Known limitations

- On our 10 evaluation messages the AI recheck (with `openai/gpt-4o-mini`) gave the same scores as the analyser alone and took about 12 seconds per call. We haven't yet measured it on messages the rules were never tuned on, where it should help most.
- The answer check marks "You will look after it" as vague for the maintenance question, although its own hint says "you" is fine. Answering with a name or role ("my nephew Ravi") works. Found in the live test on 19 December 2026, not fixed yet.
- Reset demo takes about 13 to 16 seconds on the live site, because it deletes and re-creates the jobs through the real API steps.
- The cache and rate limit are kept in memory, so each Vercel instance has its own copy. The user still gets the analyser's result.
- The shared demo accounts can be changed by any judge. **Reset demo** fixes that, but two resets at the same time wipe each other.
- The vague-answer check is rule-based and English-first. Hinglish and Hindi script are only partly understood.
- The analyser runs on rules tuned against 35 messages, so new phrasing can still slip through. When one does, we add it to `tests/judge/` before fixing it.
- The PDF download uses the browser's print window ("Save as PDF").
- There are no email notifications. Notifications are inbox only.
- `job.takenBy` shows competing freelancer ids to members of the job.
- The 360px layout was checked in an emulated Android phone (Chrome, 360 × 780, touch) during the live test, but not yet on many real phones.
- Demo data expires through Firestore TTL, which only runs on a real Firebase project, not in the emulator.

More in [docs/ROADMAP.md](docs/ROADMAP.md).

## Running it locally

You need Node 20 or newer, and Java 21 for the Firebase emulators.

```
npm install
cp .env.example .env        # optional: add OPENROUTER_API_KEY
npm run dev                 # Firebase emulators (auth + firestore, project demo-briefready), API on port 8787, Vite on port 5173
npm run seed:judges         # seeds the demo accounts and resets their 3 jobs
```

Open http://localhost:5173. With no Firebase settings, the app uses the local emulators (Auth on 9099, Firestore on 8085, emulator UI on 4000), so no Firebase project or keys are needed. Google sign-in on the emulator shows a test account picker.

Without an OpenRouter key everything still works on the analyser alone. `npm run dev:paste` starts only the API and web app, for paste mode without the emulators.

| Command                    | What it does                                           |
| -------------------------- | ------------------------------------------------------ |
| `npm test`                 | Runs all tests, including the tricky-message checks    |
| `npm run test:emulator`    | Security rules and API flow tests on the emulators     |
| `npm run judge`            | Scoreboard for the tricky messages (`T12` for one)     |
| `npm run seed:judges`      | Seeds the demo accounts and resets their 3 jobs        |
| `npm run evaluate`         | Runs the 10 evaluation cases, writes `eval/results.md` |
| `npm run evaluate:answers` | Runs the 48 labelled answers, writes `eval/answers.md` |
| `npm run lint`             | ESLint                                                 |
| `npm run typecheck`        | TypeScript                                             |
| `npm run format:check`     | Prettier                                               |
| `npm run build`            | Production build into `dist/`                          |

### Environment variables

| Name                       | Needed? | Default              | What it's for                                           |
| -------------------------- | ------- | -------------------- | ------------------------------------------------------- |
| `OPENROUTER_API_KEY`       | No      | empty                | Turns on the AI recheck. Without it, Basic mode runs    |
| `OPENROUTER_MODEL`         | No      | `openai/gpt-4o-mini` | Any model ID from openrouter.ai/models                  |
| `VITE_FIREBASE_*`          | No      | empty (emulators)    | Browser config for a real Firebase project              |
| `FIREBASE_SERVICE_ACCOUNT` | No      | empty (emulators)    | Production: raw JSON or base64. Server only, not in git |

## Deploying

1. Import the repository in Vercel.
2. Add `OPENROUTER_API_KEY`, and `OPENROUTER_MODEL` if you want a different model.

For accounts and the job board, also create a Firebase project, turn on Google, email and anonymous sign-in, deploy `firestore.rules` and `firestore.indexes.json` (which also sets the TTL on `expireAt`), and add the `VITE_FIREBASE_*` values and `FIREBASE_SERVICE_ACCOUNT` in Vercel.

`vercel.json` sets the build command to `npm run build`, the output folder to `dist`, and gives `api/analyze.ts` up to 60 seconds.

## Where things are

```
shared/          schemas, types, trust check, brief/checklist/question builders,
                 vague-word list, build hints, gap topics, clarify questions, formatters
shared/flow/     Round 3 logic: vague-answer check, answer points, final brief,
                 approvals, version compare, Markdown export
server/          analyze handler, rule-based analyser (basicAnalyze.ts), OpenRouter
                 client with the rate-limit pause, prompt, cache, rate limit, dev server
server/basic/    analyser parts: segment.ts and classify.ts
server/api/      checked writes: token check, router, jobs, briefs, demo seed
api/             Vercel functions (analyze.ts, [group]/[action].ts)
src/             React app: intro, paste screen, workspace, step rail, examples
src/portal/      signed-in screens: jobs, briefs, answers, approvals, demo bar
firestore.rules  security rules (browsers read only)
tests-emulator/  rules and API tests that need the Firebase emulators
scripts/         evaluate.ts, evaluateAnswers.ts
eval/            evaluation requests and results
tests/           Vitest tests; tests/judge/ has the 25 tricky test messages
docs/            architecture, testing, privacy and security, roadmap, screenshots
```

## Changes to the plan

- **Supabase to Firebase.** Free Supabase projects pause when idle, which is risky while judges are testing. Firestore also gives live updates, so the client and freelancer panels update without a reload.
- **Clients post jobs.** We first planned shared links for sending a brief. Now clients post jobs that freelancers find and take, and both sides sign in, so nothing depends on a link someone could forward.
- **No extra click for "Not decided yet".** The freelancer used to have to click "Continue as To be confirmed", which left the brief stuck. Now the point becomes "To be confirmed" by itself.
- **The intro plays once per browser** instead of on every visit.
- **Demo accounts gained Reset demo**, so a judge can put the three sample jobs back after changing them.
- **Send works on the whole brief, not on single points.** Clients answer all questions in one place and see their progress. We chose this because one question can settle several points (two conflicting launch dates are one question), and both sides approve the brief as a whole, so sending point by point would split one decision across several screens.

## A note on AI tools

## License

Copyright (c) 2026 Sayan Mahata (lead author) and Debanjan Roy (co-author).
All rights reserved. No use without written permission. See [LICENSE](LICENSE).

We used AI tools (Claude Code) while building this, to help write and review code. We checked every feature ourselves, with tests and by using the app.
