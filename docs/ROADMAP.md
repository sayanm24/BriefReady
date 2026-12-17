# Roadmap

## Known limits

- **AI path:** tested with faked replies only, not with a real OpenRouter key yet.
- **Vague-answer check:** rule-based. It knows common vague words and checks that a date, amount or number is present when the question needs one. Unusual phrasing can still slip through, and a mixed Hindi and English answer is only partly understood.
- **PDF:** made through the browser's print window ("Save as PDF"), not generated on the server.
- **Demo expiry:** Firestore TTL runs only on a real Firebase project, and can take up to a day after `expireAt` to delete. The emulator keeps demo data until it restarts.
- **Change requests:** the freelancer can edit a point's text, remove a point or add a question. Adding a brand-new point from scratch is not supported yet.
- **Closing jobs:** the `closed` job status exists in the data model, but there is no button for it yet.
- **One freelancer per job:** there is no bidding or invite flow; the first freelancer to take a job gets it.
- **Rate limits:** the analyse endpoint has an in-memory rate limit per server instance; the signed-in API relies on sign-in and has no rate limit of its own yet.

## Next steps

1. Run one real AI evaluation with a key and add the numbers to the README.
2. Let the freelancer add points during a change request, with the same trust check.
3. Email or in-app notifications when a brief is sent, answered or approved.
4. A "Close job" action for clients, and a way to release a taken job.
5. Server-made PDF with the same layout as the screen.
6. A per-user rate limit on the signed-in API.
7. Fill in the outside-tester log in [TESTING.md](TESTING.md) and fix what it finds.
