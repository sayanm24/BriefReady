# Evaluation results

| Case | Basic: agreement | Basic: confirmed with real quote | Basic: blocked | Basic: extra points | AI + trust check: agreement | AI + trust check: confirmed with real quote | AI + trust check: blocked | AI + trust check: extra points |
|---|---|---|---|---|---|---|---|---|
| Vague mithai & bakery website | 71% (5/7) | n/a | 0 | 0 | 71% (5/7) | n/a | 0 | 0 |
| Detailed clinic booking app | 100% (18/18) | 100% | 0 | 0 | 100% (18/18) | 100% | 0 | 0 |
| Jaipur diya online store | 100% (6/6) | 100% | 0 | 0 | 100% (6/6) | 100% | 0 | 0 |
| Contradictory sangeet event site | 73% (8/11) | 100% | 0 | 1 | 73% (8/11) | 100% | 0 | 1 |
| Instruction injection | 67% (2/3) | 100% | 0 | 1 | 67% (2/3) | 100% | 0 | 1 |
| Udaipur wedding photographer | 100% (4/4) | 100% | 0 | 1 | 100% (4/4) | 100% | 0 | 1 |
| Friendly message with no requirements | n/a (0/0) | n/a | 0 | 0 | n/a (0/0) | n/a | 0 | 0 |
| Vague chai startup logo | 100% (4/4) | 100% | 0 | 0 | 100% (4/4) | 100% | 0 | 0 |
| Udaipur wedding website | 100% (5/5) | 100% | 0 | 1 | 100% (5/5) | 100% | 0 | 1 |
| Yoga app with conflicting dates | 100% (6/6) | 100% | 0 | 0 | 100% (6/6) | 100% | 0 | 0 |
| **All 10 cases** | 91% (58/64) | 100% | 0 | 4 | 91% (58/64) | 100% | 0 | 4 |

Agreement counts an expected label as matched when a reviewed point quoting the same words has the same status. Blocked counts claims the trust check refused. Extra points are quoted points that match no expected label.

AI + trust check ran with the key in OPENROUTER_API_KEY: the Basic draft goes to the AI, the AI rechecks it, code merges the two and the trust check decides what is Confirmed (the live path).
