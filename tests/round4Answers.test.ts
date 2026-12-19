import { describe, expect, it } from 'vitest';
import { checkAnswer, questionKind } from '../shared/flow/vagueAnswer';

describe('round 4 answer checks', () => {
  it('a feature question that mentions pay is not a budget question', () => {
    const q =
      'Should "Members should book classes and pay monthly fees, maybe through Paytm or something" be in the first version, or added later as an extra?';
    expect(questionKind(q)).not.toBe('money');
    expect(
      checkAnswer(q, 'Yes, in the first version. Not Paytm, use Razorpay with UPI.').clear,
    ).toBe(true);
  });
  it('still treats a real budget question as money', () => {
    expect(questionKind('What is the most you can spend on this project, as one figure?')).toBe(
      'money',
    );
  });
  it('accepts "later" when the question offers it', () => {
    const q = 'Should the diet plan be in the first version, or added later as an extra?';
    expect(checkAnswer(q, 'Add the diet plan later, as phase 2.').clear).toBe(true);
  });
  it('asks for examples, not a person, on a style question', () => {
    const q = 'Can you share 2 or 3 sites or apps whose style you like?';
    expect(questionKind(q)).toBe('examples');
    const r = checkAnswer(q, 'Something sleek and modern, like the big fitness apps.');
    expect(r.clear).toBe(false);
    expect(r.followUp).not.toMatch(/Who exactly/);
  });
  it('flags "someone" on a who question', () => {
    const r = checkAnswer(
      'Who will update the menu after launch?',
      'someone from our team will handle it',
    );
    expect(r.clear).toBe(false);
    expect(r.followUp).toMatch(/Who exactly/);
  });
  it('flags "the usual tools we use"', () => {
    const q =
      'Should it send notifications by SMS, WhatsApp or email, and does it need to connect to any tools you already use?';
    expect(checkAnswer(q, 'WhatsApp, and connect it to the usual tools we use').clear).toBe(false);
  });
  it('rejects an amount and a date as a reference-sites answer', () => {
    const q = 'Are there any apps or websites you like that I can look at for reference?';
    expect(checkAnswer(q, '₹45,000 by 14 February').clear).toBe(false);
  });
  it('asks for both parts of a two-part question', () => {
    const q =
      'Roughly how many pages or screens do you expect, and which features must be in the first version?';
    expect(checkAnswer(q, '5').clear).toBe(false);
    expect(checkAnswer(q, '5 screens; booking and payments first').clear).toBe(true);
  });
});
