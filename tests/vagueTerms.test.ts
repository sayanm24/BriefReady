import { describe, it, expect } from 'vitest';
import { findVagueTerm } from '../shared/trust/vagueTerms';

describe('findVagueTerm', () => {
  it('ignores compound nouns', () => {
    expect(findVagueTerm('a menu for your fast food restaurant')).toBeNull();
    expect(findVagueTerm('a fast-food menu')).toBeNull();
  });
  it('flags other uses', () => {
    expect(findVagueTerm('a fast website')?.term).toBe('fast');
    expect(findVagueTerm('fast food app that loads fast')?.term).toBe('fast');
    expect(findVagueTerm('reasonable budget')?.term).toBe('reasonable');
    expect(findVagueTerm('sleek design')?.term).toBe('sleek');
  });
  it('flags quality words with no target', () => {
    expect(findVagueTerm('We want it to be robust')?.term).toBe('robust');
    expect(findVagueTerm('The app must be scalable')?.term).toBe('scalable');
    expect(findVagueTerm('We want everyone to work together, and it must be robust')?.term).toBe(
      'robust',
    );
  });
  it('accepts quality words when the client states the load or a figure', () => {
    expect(
      findVagueTerm(
        'We want it to be robust because all students log in at the same time on Sunday mornings',
      ),
    ).toBeNull();
    expect(findVagueTerm('It must be scalable to 10,000 users')).toBeNull();
    expect(findVagueTerm('Pages should load fast, under 2 seconds')).toBeNull();
  });
  it('treats seamless as a feature before checkout-style flows', () => {
    expect(findVagueTerm('We need a seamless checkout')).toBeNull();
    expect(findVagueTerm('Add seamless payments and seamless sign-up')).toBeNull();
    expect(findVagueTerm('A seamless experience for users')?.term).toBe('seamless');
  });
  it('flags slang and hedges', () => {
    expect(findVagueTerm('We want good vibes')?.term).toBe('vibes');
    expect(findVagueTerm('It should hit different')?.term).toBe('hit different');
    expect(findVagueTerm('We want the site to go viral')?.term).toBe('go viral');
    expect(findVagueTerm('An AI-powered tool')?.term).toBe('ai-powered');
    expect(findVagueTerm('The logo should pop')?.term).toBe('pop');
    expect(findVagueTerm('Launch in March-ish')?.term).toBe('ish');
    expect(findVagueTerm('Budget is 5k-ish')?.term).toBe('ish');
    expect(findVagueTerm('We need it rn')?.term).toBe('rn');
    expect(findVagueTerm('Make it lowkey minimal')?.term).toBe('minimal');
    expect(findVagueTerm('Kinda like Apple')?.term).toBe('kinda');
    expect(findVagueTerm('Date is TBD')?.term).toBe('tbd');
  });
  it('does not flag ordinary uses of slang words', () => {
    expect(findVagueTerm('A page for the pop-up shop')).toBeNull();
    expect(findVagueTerm('An extra charge of 200 applies')).toBeNull();
    expect(findVagueTerm('An app for the smart TV')).toBeNull();
    expect(findVagueTerm('Leave form for sick leave')).toBeNull();
    expect(findVagueTerm('A website for an aesthetic clinic')).toBeNull();
    expect(findVagueTerm('Link to our IG page')).toBeNull();
    expect(findVagueTerm('Use mid-October as the deadline')).toBeNull();
  });
});
