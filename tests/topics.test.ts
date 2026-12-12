import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildQuestions } from '../shared/build/buildQuestions';
import { basicAnalyze } from '../server/basicAnalyze';
import { trustCheck } from '../shared/trust/trustCheck';
import type { AnalyzeResult } from '../shared/types';
import { RESULT } from './fixtures';

const BUDGET_Q = /\bbudget\b/i;
const DEADLINE_Q = /ready by|deadline|\bdate\b.*(?:ready|live)/i;
const LOGIN_Q = /log in/i;

function analyse(text: string): AnalyzeResult {
  return { ...trustCheck(text, basicAnalyze(text)), mode: 'basic', cached: false };
}

function questionsFor(text: string): string[] {
  return buildQuestions(analyse(text), text).map((q) => q.question);
}

describe('questions skip what the client stated', () => {
  it('asks no budget question when a budget is given', () => {
    const qs = questionsFor('We need a booking app for our salon. Our budget is ₹80,000.');
    expect(qs.some((q) => BUDGET_Q.test(q))).toBe(false);
  });

  it('asks no deadline question when dates are given', () => {
    const qs = questionsFor('We need a booking app for our salon. It must be live by 15 January.');
    expect(qs.some((q) => DEADLINE_Q.test(q))).toBe(false);
    expect(qs.some((q) => BUDGET_Q.test(q))).toBe(true);
  });

  it('asks about login for an app that does not mention it', () => {
    const qs = questionsFor('Need an app for my gym members to book classes.');
    expect(qs.some((q) => LOGIN_Q.test(q))).toBe(false); // "members" implies accounts
    const plain = questionsFor('Need an app so people can book table tennis courts.');
    expect(plain.some((q) => LOGIN_Q.test(q))).toBe(true);
  });

  it('drops a free-standing question about something already stated', () => {
    const result: AnalyzeResult = {
      ...RESULT,
      questions: [{ id: 'x', priority: 'high', question: 'What is your budget?', why: '' }],
    };
    const qs = buildQuestions(result, 'A website for the bakery, budget ₹30,000.');
    expect(qs.some((q) => q.id === 'x')).toBe(false);
  });

  it('gives a clear GST brief fewer than 5 questions, none on budget, dates or content', () => {
    const ex = JSON.parse(readFileSync('src/examples/gst-reminder-tool.json', 'utf8')) as {
      text: string;
      result: AnalyzeResult;
    };
    for (const qs of [buildQuestions(ex.result, ex.text), buildQuestions(ex.result)]) {
      expect(qs.length).toBeLessThan(5);
      for (const q of qs) {
        expect(q.question).not.toMatch(BUDGET_Q);
        expect(q.question).not.toMatch(DEADLINE_Q);
        expect(q.question).not.toMatch(/text, photos/i);
      }
    }
  });
});

describe('Basic mode gap detection', () => {
  it('reports specific missing decisions for a vague app request', () => {
    const missing = basicAnalyze('Hi bhai, need an app like Swiggy for my kirana store.')
      .items.filter((i) => i.status === 'missing')
      .map((i) => i.id);
    expect(missing).toEqual(
      expect.arrayContaining(['m-budget', 'm-deadline', 'm-scope', 'm-payments', 'm-login']),
    );
    expect(missing.length).toBeLessThanOrEqual(8);
  });

  it('does not flag what the text states', () => {
    const text =
      'We need a web-based tool for our office. Staff log in with email and password. ' +
      'Only the two partners can add or delete clients. Budget ₹2,00,000, live by 31 March. ' +
      'Hosted on AWS. We will supply the data in Excel.';
    const missing = basicAnalyze(text).items.filter((i) => i.status === 'missing');
    const ids = missing.map((i) => i.id);
    for (const id of ['budget', 'deadline', 'login', 'roles', 'hosting', 'content', 'migration'])
      expect(ids).not.toContain(`m-${id}`);
    expect(ids).not.toContain('m-payments');
  });
});
