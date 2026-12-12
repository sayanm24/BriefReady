import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildHint } from '../shared/build/buildHints';
import type { AnalyzeResult } from '../shared/types';
import { EXAMPLE_SOURCES } from '../scripts/exampleData';

const words = (s: string): number => s.split(/\s+/).filter(Boolean).length;

describe('buildHint', () => {
  it('turns agents who add and edit listings into an admin panel with a count', () => {
    expect(
      buildHint({
        text: 'three agents add and edit listings',
        status: 'confirmed',
        quotes: [{ text: 'My three agents will add and edit listings', start: 0, end: 42 }],
      }),
    ).toBe('Admin panel with 3 agent logins to add and edit listings');
  });

  it('names the login method', () => {
    expect(buildHint({ text: 'login with mobile number and an OTP', status: 'confirmed' })).toMatch(
      /OTP/,
    );
  });

  it('maps payments to a payment gateway', () => {
    expect(buildHint({ text: 'UPI payment at the table', status: 'unclear' })).toMatch(
      /Payment gateway/,
    );
  });

  it('returns null when no rule matches', () => {
    expect(buildHint({ text: 'a modern, clean look', status: 'confirmed' })).toBeNull();
  });

  it('returns null for missing items', () => {
    expect(buildHint({ text: 'How customers pay not stated', status: 'missing' })).toBeNull();
  });

  it('keeps every hint in the bundled examples short', () => {
    for (const { id } of EXAMPLE_SOURCES) {
      const ex = JSON.parse(readFileSync(`src/examples/${id}.json`, 'utf8')) as {
        result: AnalyzeResult;
      };
      for (const item of ex.result.items) {
        const hint = buildHint(item);
        if (hint) expect(words(hint), hint).toBeLessThanOrEqual(14);
      }
    }
  });
});
