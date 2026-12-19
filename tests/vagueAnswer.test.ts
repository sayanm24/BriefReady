import { describe, expect, it } from 'vitest';
import { checkAnswer, isNotDecided, questionKind } from '../shared/flow/vagueAnswer';

const DATE_Q = 'What exact date should the website go live?';
const MONEY_Q = 'What is your budget for this project?';
const COUNT_Q = 'How many pages do you need?';
const YESNO_Q = 'Do you need a login for customers?';
const CHOICE_Q = 'Should payments use Razorpay or PayU?';
const OTHER_Q = 'Who will write the text for each page?';
const EXAMPLES_Q = 'Can you share examples of websites you like?';
const STYLE_Q = 'What look and colours do you want for the site?';
const CONTACT_Q = 'What phone number should the contact page show?';
const HOSTING_Q = 'Do you already have a domain and hosting set up?';
const HOURS_Q = 'What are the cafe opening hours?';

describe('questionKind', () => {
  it.each([
    [DATE_Q, 'date'],
    ['When should we launch?', 'date'],
    [MONEY_Q, 'money'],
    ['How much can you pay in ₹?', 'money'],
    [COUNT_Q, 'count'],
    [YESNO_Q, 'yesno'],
    [CHOICE_Q, 'choice'],
    [OTHER_Q, 'who'],
    [EXAMPLES_Q, 'examples'],
    [STYLE_Q, 'other'],
  ])('%s -> %s', (q, kind) => {
    expect(questionKind(q)).toBe(kind);
  });
});

describe('clear answers', () => {
  it.each([
    [DATE_Q, '14 March 2027'],
    [DATE_Q, 'By 10th February, before the Holi sale.'],
    [DATE_Q, 'End of March is fine, latest 31 March.'],
    [DATE_Q, 'ASAP, but latest 5 Jan.'],
    [DATE_Q, 'The date is not flexible: 1 April.'],
    [DATE_Q, '15/08/2027'],
    [MONEY_Q, '₹40,000'],
    [MONEY_Q, 'Rs 1,50,000 including hosting'],
    [MONEY_Q, '1.5 lakh total'],
    [MONEY_Q, '50k for the full website'],
    [MONEY_Q, 'We can pay 25000 rupees in two parts.'],
    [COUNT_Q, '5 pages: Home, Menu, About, Gallery, Contact'],
    [COUNT_Q, 'Three pages only.'],
    [YESNO_Q, 'Yes'],
    [YESNO_Q, 'No, guests can order without an account.'],
    [YESNO_Q, 'Yes, with OTP on the phone number.'],
    [CHOICE_Q, 'Razorpay'],
    [CHOICE_Q, 'Razorpay please, we already have an account.'],
    [OTHER_Q, 'My sister Anjali will write all the text.'],
    [OTHER_Q, 'You write it, I will check and approve.'],
    ['Which languages should the site support?', 'Hindi and English'],
    ['Who approves the final design?', 'Our founder, Rahul Mehta.'],
  ])('%s / "%s" is clear', (q, a) => {
    const out = checkAnswer(q, a);
    expect(out).toEqual({ clear: true, notDecided: false, vagueTerms: [], followUp: null });
  });
});

describe('vague answers get a follow-up', () => {
  it.each([
    [DATE_Q, 'soon', 'soon'],
    [DATE_Q, 'ASAP', 'ASAP'],
    [DATE_Q, 'as soon as possible please', 'as soon as possible'],
    [DATE_Q, 'Sometime next month', 'Sometime'],
    [DATE_Q, 'next month', 'next month'],
    [DATE_Q, "We're flexible on that", 'flexible'],
    [DATE_Q, 'before Diwali', null],
    [DATE_Q, 'whenever it is ready', null],
    [MONEY_Q, 'around ₹50,000', 'around'],
    [MONEY_Q, 'Roughly 1 lakh', 'Roughly'],
    [MONEY_Q, 'flexible', 'flexible'],
    [MONEY_Q, 'something reasonable', 'reasonable'],
    [MONEY_Q, 'not too expensive please', 'not too expensive'],
    [MONEY_Q, 'depends on the quote', 'depends'],
    [MONEY_Q, 'whatever you think', 'whatever you think'],
    [COUNT_Q, 'a few pages', 'a few'],
    [COUNT_Q, 'some pages, as needed', 'some'],
    [COUNT_Q, 'not many', null],
    [YESNO_Q, 'maybe', 'maybe'],
    [YESNO_Q, 'probably yes', 'probably'],
    [CHOICE_Q, 'up to you', 'up to you'],
    [CHOICE_Q, 'you decide', 'you decide'],
    [OTHER_Q, 'not sure, we will see', 'not sure'],
    [OTHER_Q, 'ok', null],
    [OTHER_Q, 'yes', null],
    [OTHER_Q, 'idk', 'idk'],
    [OTHER_Q, 'Whatever works', 'Whatever works'],
  ])('%s / "%s" is vague', (q, a, term) => {
    const out = checkAnswer(q, a);
    expect(out.clear).toBe(false);
    expect(out.notDecided).toBe(false);
    expect(out.followUp).toBeTruthy();
    if (term) {
      expect(out.vagueTerms[0]).toBe(term);
      expect(out.followUp).toContain(`"${term}"`);
    }
  });

  it('asks for an exact date when the answer has none', () => {
    expect(checkAnswer(DATE_Q, 'soon').followUp).toBe(
      'You said "soon". What exact date should this be ready by (for example 14 March)?',
    );
  });

  it('asks for an amount in ₹ when the budget answer has no number', () => {
    expect(checkAnswer(MONEY_Q, 'we have a fixed budget').followUp).toMatch(/amount in ₹/);
  });

  it('asks the client to decide when they hand the choice over', () => {
    expect(checkAnswer(CHOICE_Q, 'up to you').followUp).toMatch(/name the option you want/);
  });

  it('lists every vague term it found, in order', () => {
    expect(checkAnswer(MONEY_Q, 'maybe around 40k, flexible').vagueTerms).toEqual([
      'maybe',
      'around',
      'flexible',
    ]);
  });
});

describe('"Not decided yet"', () => {
  it.each(['Not decided yet', 'not decided', "Haven't decided yet.", 'TBD', 'undecided'])(
    '"%s" is a valid not-decided reply',
    (a) => {
      expect(isNotDecided(a)).toBe(true);
      expect(checkAnswer(DATE_Q, a)).toEqual({
        clear: false,
        notDecided: true,
        vagueTerms: [],
        followUp: null,
      });
    },
  );

  it('a longer answer that mentions deciding is not treated as not decided', () => {
    expect(isNotDecided('Not decided on colours, but the date is 4 May')).toBe(false);
  });
});

// The answers the judges found accepted as clear, plus the rules behind them (item 2 of the fix list).
describe('stricter check: answers that must come back vague', () => {
  it.each([
    // The five reported answers.
    [EXAMPLES_Q, 'i wish my cafe type'],
    [STYLE_Q, 'i wish my cafe type'],
    [CONTACT_Q, 'i will give you can check my number on my profile'],
    [MONEY_Q, 'i can give 50k for the website you can negotiate also'],
    [COUNT_Q, 'like 6 to 5'],
    [HOURS_Q, 'like 6 to 5'],
    [HOSTING_Q, 'i dont have u set up'],
    // Dates: only a real calendar date is clear.
    [DATE_Q, 'Within 6 weeks of the kickoff call.'],
    [DATE_Q, 'end of March'],
    [DATE_Q, 'next Friday'],
    [DATE_Q, 'after Diwali'],
    [DATE_Q, '31 February'],
    [DATE_Q, 'in 2 weeks'],
    [DATE_Q, 'same as the old site launch'],
    [DATE_Q, 'check my profile for the dates'],
    [DATE_Q, 'mid April'],
    // Budget: one amount, not a range or a negotiation.
    [MONEY_Q, '40-50k'],
    [MONEY_Q, '₹40,000 to ₹50,000'],
    [MONEY_Q, 'between 1 and 2 lakh'],
    [MONEY_Q, 'negotiable'],
    [MONEY_Q, '50k or so'],
    [MONEY_Q, 'like 50k'],
    [MONEY_Q, 'see my previous message'],
    [MONEY_Q, 'same as last time'],
    [MONEY_Q, 'we can negotiate'],
    [MONEY_Q, '30k or 40k'],
    // Counts: a number; reversed or open ranges are vague.
    [COUNT_Q, '6 to 5'],
    [COUNT_Q, '5+'],
    [COUNT_Q, 'at least 5 pages'],
    [COUNT_Q, 'more than 3'],
    [COUNT_Q, 'many pages'],
    [COUNT_Q, 'the usual pages'],
    [COUNT_Q, 'same as before'],
    // Who: a person or a role.
    [OTHER_Q, 'someone'],
    [OTHER_Q, 'whoever is free'],
    [OTHER_Q, 'as discussed'],
    [OTHER_Q, 'the usual'],
    // Examples: at least one named site, brand or link.
    [EXAMPLES_Q, 'that type'],
    [EXAMPLES_Q, 'something modern'],
    [EXAMPLES_Q, 'nice and clean ones'],
    [EXAMPLES_Q, 'like my old site'],
    // Pointers elsewhere, hand-overs and too-short replies.
    [CONTACT_Q, 'see my website'],
    [CONTACT_Q, 'like before'],
    [CONTACT_Q, 'already shared'],
    [STYLE_Q, 'that type'],
    [STYLE_Q, 'same as my cafe'],
    [STYLE_Q, 'you decide'],
    [STYLE_Q, 'nice'],
    [STYLE_Q, 'as i said before'],
    [HOSTING_Q, 'maybe later'],
    [HOSTING_Q, 'hmm'],
    [HOSTING_Q, 'u know'],
    [CHOICE_Q, 'any'],
    [CHOICE_Q, 'both are fine'],
    [CHOICE_Q, 'whichever'],
    // Only repeats the question.
    [STYLE_Q, 'look and colours'],
    [HOURS_Q, 'opening hours'],
  ])('%s / "%s" is vague, with a follow-up that quotes the client', (q, a) => {
    const out = checkAnswer(q, a);
    expect(out.clear).toBe(false);
    expect(out.notDecided).toBe(false);
    expect(out.followUp).toMatch(/^You said "[^"]+"\. /);
    // The quoted words are the client's own.
    const quoted = /^You said "([^"]+)"/.exec(out.followUp ?? '')?.[1] ?? '';
    expect(a.toLowerCase()).toContain(quoted.replace(/…$/, '').toLowerCase());
  });
});

describe('stricter check: real clear answers still pass', () => {
  it.each([
    [DATE_Q, 'March 14'],
    [DATE_Q, 'Launch on 1 April please.'],
    [MONEY_Q, 'i can give 50k'],
    [MONEY_Q, 'Rs 75,000 including hosting'],
    [MONEY_Q, 'up to ₹40,000'],
    [COUNT_Q, 'exactly 4'],
    [COUNT_Q, 'Seven pages: home, menu, about, gallery, contact, blog, careers'],
    [OTHER_Q, 'You'],
    [OTHER_Q, 'our designer Ravi'],
    [EXAMPLES_Q, 'Chaayos and Blue Tokai'],
    [EXAMPLES_Q, 'www.thirdwavecoffee.in'],
    [EXAMPLES_Q, 'the starbucks website'],
    [HOSTING_Q, "I don't have hosting set up yet."],
    [HOSTING_Q, 'Yes, on GoDaddy.'],
    [CHOICE_Q, 'PayU please'],
    [CONTACT_Q, '98765 43210'],
    [STYLE_Q, 'Dark green and cream, with big food photos.'],
    [HOURS_Q, '8 am to 10 pm every day'],
  ])('%s / "%s" is clear', (q, a) => {
    expect(checkAnswer(q, a).clear).toBe(true);
  });
});
