# Evaluation results

| Case | Basic: agreement | Basic: confirmed with real quote | Basic: blocked | Basic: extra points | AI + trust check: agreement | AI + trust check: confirmed with real quote | AI + trust check: blocked | AI + trust check: extra points |
|---|---|---|---|---|---|---|---|---|
| Vague mithai & bakery website | 71% (5/7) | n/a | 0 | 0 | not run | | | |
| Detailed clinic booking app | 100% (18/18) | 100% | 0 | 0 | not run | | | |
| Jaipur diya online store | 100% (6/6) | 100% | 0 | 0 | not run | | | |
| Contradictory sangeet event site | 73% (8/11) | 100% | 0 | 1 | not run | | | |
| Instruction injection | 67% (2/3) | 100% | 0 | 1 | not run | | | |
| Udaipur wedding photographer | 100% (4/4) | 100% | 0 | 1 | not run | | | |
| Friendly message with no requirements | n/a (0/0) | n/a | 0 | 0 | not run | | | |
| Vague chai startup logo | 100% (4/4) | 100% | 0 | 0 | not run | | | |
| Udaipur wedding website | 100% (5/5) | 100% | 0 | 1 | not run | | | |
| Yoga app with conflicting dates | 100% (6/6) | 100% | 0 | 0 | not run | | | |
| **All 10 cases** | 91% (58/64) | 100% | 0 | 4 | not run | | | |

Agreement counts an expected label as matched when a reviewed point quoting the same words has the same status. Blocked counts claims the trust check refused. Extra points are quoted points that match no expected label.

AI + trust check was not run: OPENROUTER_API_KEY was not set when this file was made. Set it and run "npm run evaluate" again to fill that column.
