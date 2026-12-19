# Roadmap

## Known limits

- **AI recheck:** no live-key test yet. It has only been tested with faked replies.
- **In-memory cache and rate limit:** both reset per serverless instance.
- **Shared demo accounts:** any judge can change them. Reset demo helps, but two resets at the same time wipe each other.
- **Vague-answer check:** rule-based and English-first. Hinglish and Hindi script are only partly understood.
- **PDF:** made through the browser's print window ("Save as PDF"), not generated on the server.
- **Notifications:** inbox only, no email.
- **`job.takenBy`:** shows competing freelancer ids to job members.
- **Small screens:** the 360px layout is checked by CSS rules, not yet on many real devices.
- **Demo expiry:** Firestore TTL runs only on a real Firebase project, and can take up to a day after `expireAt` to delete. The emulator keeps demo data until it restarts.

## Next steps

1. Email and WhatsApp notifications.
2. Hindi support for the answer check.
3. Testing on real devices.
4. Payments and milestones.
5. A separate demo copy per judge.
6. Fill in the outside-tester table in [TESTING.md](TESTING.md) and fix what it finds.
