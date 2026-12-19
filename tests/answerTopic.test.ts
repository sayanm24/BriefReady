// Every answer line in the final brief keeps its topic, and never doubles a label.
import { describe, expect, it } from 'vitest';
import { answerToPoint } from '../shared/flow/answerPoint';
import { questionTopic } from '../shared/flow/answerTopic';
import { buildFinalBrief } from '../shared/flow/finalBrief';
import { unsupportedFacts } from '../shared/trust/factTokens';

const CASES: [question: string, answer: string, line: string][] = [
  [
    'Which languages should it support: English only, or also Hindi or a regional language?',
    'English and Marathi',
    'Languages: English and Marathi',
  ],
  [
    'Should it send notifications by SMS, WhatsApp or email, and does it need to connect to any tools you already use?',
    'WhatsApp only.',
    'Notifications: WhatsApp only',
  ],
  [
    'Who will look after updates, fixes and backups once it is live, and should I quote for ongoing maintenance?',
    'You, for 6 months, at Rs 2,000 per month.',
    'Maintenance: You, for 6 months, at Rs 2,000 per month',
  ],
  [
    'Who gives the final approval on your side?',
    'Ananya Kulkarni (owner)',
    'Final approval: Ananya Kulkarni (owner)',
  ],
  [
    'You mentioned both 10 March and 25 March. Which is the launch date?',
    'Launch on 25 March 2027.',
    'Launch date: 25 March 2027',
  ],
  ['What budget do you have in mind for this project?', 'i can give 50k', 'Budget: ₹50,000'],
  ['Is 60 the final number of products?', '60 products at launch', 'Product count: 60'],
  [
    'Are there any apps or websites you like that I can look at for reference?',
    'FabIndia and Taneira',
    'References: FabIndia and Taneira',
  ],
  [
    'Do you already have hosting and a domain, or should those be set up too?',
    'We have a domain on GoDaddy, please set up hosting.',
    'Hosting and domain: We have a domain on GoDaddy, please set up hosting',
  ],
];

describe('answer lines keep their topic', () => {
  for (const [question, answer, line] of CASES) {
    it(`"${question.slice(0, 40)}…" → "${line}"`, () => {
      const point = answerToPoint('q1', { text: question, pointId: null }, answer, []);
      expect(point?.text).toBe(line);
      // The trust check still holds: only the client's numbers, plus the topic name.
      expect(unsupportedFacts(point?.text ?? '', answer)).toEqual([]);
    });
  }

  it('never doubles a label', () => {
    for (const [question, answer] of CASES) {
      const text = answerToPoint('q1', { text: question, pointId: null }, answer, [])?.text ?? '';
      expect(text).not.toMatch(/^[^:]+: [A-Z][a-z]+: /);
    }
  });

  it('writes "To be confirmed" lines under the topic', () => {
    const brief = buildFinalBrief(
      'T',
      [],
      [
        {
          id: 'q1',
          text: 'Do you already have hosting and a domain, or should those be set up too?',
          why: '',
          priority: 'medium',
          pointId: null,
          alsoFor: [],
          order: 0,
          status: 'not_decided',
          answers: [],
          acceptedAsTbc: false,
        },
      ],
    );
    expect(brief.sections[0]?.entries[0]?.text).toBe('Hosting and domain: To be confirmed');
  });

  it('ignores words quoted from the request when picking the topic', () => {
    expect(
      questionTopic(
        'What exactly do you need for "a site in Hindi"? A short example would help.',
        'Scope',
      ),
    ).toBe('Scope');
  });
});
