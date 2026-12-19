# Vague-answer check

Made by `npm run evaluate:answers` from `eval/answers/cases.json` (48 client answers, labelled by hand as vague or clear; the check was not tuned on them).

| Measure                | Result                  |
| ---------------------- | ----------------------- |
| Total cases            | 48 (23 vague, 25 clear) |
| Vague answers caught   | 87.0% (20/23)           |
| Clear answers accepted | 92.0% (23/25)           |

## Misses

| Question                                                                                               | Answer                                  | Label | Check said    |
| ------------------------------------------------------------------------------------------------------ | --------------------------------------- | ----- | ------------- |
| Is there a date this needs to be ready by?                                                             | Within 6 weeks from the advance payment | clear | vague         |
| Who gives the final approval on your side?                                                             | Someone from the team                   | vague | clear         |
| Do you already have hosting and a domain, or should those be set up too?                               | I think my nephew bought something once | vague | clear         |
| Should this be a website, an Android app, an iPhone app, or a mix of these?                            | An Android app first, website later     | clear | vague (later) |
| What exactly do you need for "something modern like the big ed-tech apps"? A short example would help. | Modern, like the big apps               | vague | clear         |
