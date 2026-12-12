import { describe, expect, it } from 'vitest';
import { buildBrief } from '../shared/build/buildBrief';
import { buildChecklist } from '../shared/build/buildChecklist';
import { buildQuestions } from '../shared/build/buildQuestions';
import { formatCopyAll } from '../shared/format/formatCopyAll';
import { formatMarkdown } from '../shared/format/formatMarkdown';
import { formatQuestionsOnly } from '../shared/format/formatQuestionsOnly';
import { RESULT } from './fixtures';

const brief = buildBrief(RESULT);
const checklist = buildChecklist(RESULT);
const questions = buildQuestions(RESULT);

describe('formatters', () => {
  it('copy text has no markdown symbols', () => {
    const text = formatCopyAll(brief, checklist, questions);
    expect(text).not.toMatch(/[#*_`>]/);
    expect(text).toContain('- An online order form');
    expect(text).toContain('[ ] An online order form');
    expect(text).toContain('1. What is the firm budget?');
  });

  it('copy text shows ticked boxes', () => {
    const done = checklist.map((c, i) => ({ ...c, done: i === 0 }));
    expect(formatCopyAll(brief, done, questions)).toContain('[x] A website for their bakery');
  });

  it('copy text labels every edited item', () => {
    const edited = {
      ...brief,
      title: { ...brief.title, text: 'My title', source: 'edited' as const },
      summary: { ...brief.summary, text: 'My own summary.', source: 'edited' as const },
    };
    const cl = [{ id: 'c', text: 'Mine', done: false, source: 'edited' as const }];
    const qs = [
      {
        id: 'q',
        priority: 'low' as const,
        question: 'My question?',
        why: '',
        source: 'edited' as const,
      },
    ];
    const text = formatCopyAll(edited, cl, qs);
    expect(text).toContain('My title (edited by you)');
    expect(text).toContain('My own summary. (edited by you)');
    expect(text).toContain('[ ] Mine (edited by you)');
    expect(text).toContain('1. My question? (edited by you)');
    expect(text).toContain('Questions to ask');
    expect(formatQuestionsOnly(qs)).toContain('My question? (edited by you)');
  });

  it('markdown labels edited title, summary, checklist and questions', () => {
    const edited = {
      ...brief,
      title: { ...brief.title, source: 'edited' as const },
      summary: { ...brief.summary, source: 'edited' as const },
    };
    const cl = [{ id: 'c', text: 'Mine', done: true, source: 'edited' as const }];
    const qs = [
      {
        id: 'q',
        priority: 'low' as const,
        question: 'My question?',
        why: '',
        source: 'edited' as const,
      },
    ];
    const md = formatMarkdown(edited, cl, qs);
    expect(md).toContain('# Bakery website _(edited by you)_');
    expect(md).toContain('- [x] Mine _(edited by you)_');
    expect(md).toContain('1. My question? _(edited by you)_');
    expect(md).toContain('## Questions to ask');
  });

  it('markdown labels edited entries and never presents them as client words', () => {
    const sections = brief.sections.map((s) =>
      s.id === 'features'
        ? {
            ...s,
            entries: [...s.entries, { id: 'n', text: 'Gift cards', source: 'edited' as const }],
          }
        : s,
    );
    const md = formatMarkdown({ ...brief, sections }, checklist, questions);
    expect(md).toContain('# Bakery website');
    expect(md).toContain('- Gift cards _(edited by you)_');
    expect(md).toContain('- [ ] An online order form');
    expect(md).toMatch(/- .+: _To be confirmed_/);
    expect(md).not.toContain('> ');
  });

  it('questions-only is a friendly numbered list', () => {
    const text = formatQuestionsOnly(questions);
    expect(text.startsWith('Hi!')).toBe(true);
    expect(text).toContain('1. What is the firm budget?');
    expect(text).not.toMatch(/[#*_]/);
  });
});
