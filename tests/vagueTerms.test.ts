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
});
