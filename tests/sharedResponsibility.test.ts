// "X will do A, but you should B" must keep both halves as Responsibility points (item 4).
import { describe, expect, it } from 'vitest';
import { basicAnalyze } from '../server/basicAnalyze';
import { trustCheck } from '../shared/trust/trustCheck';

const CASES: [string, string, string][] = [
  [
    'Printing will be handled by my vendor, but you should coordinate with them.',
    'Printing will be handled by my vendor',
    'you should coordinate with them',
  ],
  [
    'My nephew will write the content, but you should edit it for SEO.',
    'My nephew will write the content',
    'you should edit it for SEO',
  ],
  [
    'We will provide the photos, but you need to resize them for the web.',
    'We will provide the photos',
    'you need to resize them for the web',
  ],
  [
    'Hosting will be managed by our IT team, but you must set up the domain.',
    'Hosting will be managed by our IT team',
    'you must set up the domain',
  ],
  [
    'My accountant handles the GST invoices, but you should add the payment page.',
    'My accountant handles the GST invoices',
    'you should add the payment page',
  ],
  [
    'The logo will come from our designer; you should place it on every page.',
    'The logo will come from our designer',
    'you should place it on every page',
  ],
];

describe('shared responsibilities', () => {
  it.each(CASES)('"%s" becomes two Responsibility points', (sentence, theirs, yours) => {
    const message = `Hi, we run a bakery in Pune and need a website. ${sentence} Thanks.`;
    const result = trustCheck(message, basicAnalyze(message));
    expect(result.trust.claimsBlocked).toBe(0);
    const resp = result.items.filter(
      (i) => i.category === 'responsibilities' && i.status === 'confirmed',
    );
    const quoteFor = (needle: string) =>
      resp.find((i) => i.quotes.some((q) => q.text.toLowerCase().includes(needle.toLowerCase())));
    const a = quoteFor(theirs);
    const b = quoteFor(yours);
    expect(a).toBeDefined();
    expect(b).toBeDefined();
    // Two separate points, each with its own quote from the message.
    expect(a).not.toBe(b);
    for (const item of [a, b])
      for (const q of item?.quotes ?? []) expect(message).toContain(q.text);
  });
});
