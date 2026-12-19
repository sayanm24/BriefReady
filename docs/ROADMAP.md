# Roadmap

## Known limits

- **AI recheck:** tested with a live key on 19 Dec 2026 (10 of 10 calls succeeded, about 12 s each). On our 10 evaluation messages it gave the same scores as the analyser alone; it is not yet measured on messages the rules were never tuned on.
- **Answer check:** "You will look after it" is marked vague for the maintenance question, although the hint offers "you". Found in the live test, not fixed yet.
- **In-memory cache and rate limit:** both reset per serverless instance.
- **Shared demo accounts:** any judge can change them. Reset demo helps, but two resets at the same time wipe each other.
- **Vague-answer check:** rule-based and English-first. Hinglish and Hindi script are only partly understood.
- **PDF:** made through the browser's print window ("Save as PDF"), not generated on the server.
- **Notifications:** inbox only, no email.
- **`job.takenBy`:** shows competing freelancer ids to job members.
- **Small screens:** the 360px layout was checked in an emulated Android phone during the live test, not yet on many real phones.
- **Demo expiry:** Firestore TTL runs only on a real Firebase project, and can take up to a day after `expireAt` to delete. The emulator keeps demo data until it restarts.

## Next steps

1. Email and WhatsApp notifications.
2. Hindi support for the answer check.
3. Testing on real devices.
4. Payments and milestones.
5. A separate demo copy per judge.
6. Fill in the outside-tester table in [TESTING.md](TESTING.md) and fix what it finds.
7. Measure the AI recheck on a new set of messages the rules were never tuned on (Hinglish, long threads, new phrasing).
8. Accept "you" (the freelancer) as an answer to who-questions such as maintenance.
