import { describe, expect, it } from 'vitest';
import { basicAnalyze } from '../server/basicAnalyze';
import { reconcile } from '../server/reconcile';
import { SYSTEM_PROMPT } from '../server/prompt';
import { buildSummary } from '../shared/build/summary';
import { buildHint } from '../shared/build/buildHints';
import { openTopics, TOPICS } from '../shared/build/topics';
import type { AiResponse, AnalyzeResult } from '../shared/types';

const now = new Date('2026-12-19');
const YOGA =
  "I'm Meera Iyer, a yoga teacher in Chennai. I need a 4-page website: Home, Classes, About and Contact. It should show my weekly class timetable and have a WhatsApp button for bookings. English only. Budget is ₹20,000. I need it live by 15 January 2027. I will write all the text and send 10 photos.";
const GYM =
  'Hey, we run FitZone gym in Baner, Pune. We want an app for members, they should see class schedules and book slots. Budget around 2 lakh.';

describe('round 4 analysis fixes', () => {
  it('#24 the self-introduction is not a point (Basic)', () => {
    const r = basicAnalyze(YOGA, { now });
    expect(r.items.some((i) => /Meera Iyer/.test(i.text))).toBe(false);
  });

  it('#24 reconcile drops an AI item quoting only the intro', () => {
    const res: AiResponse = {
      title: null,
      questions: [],
      items: [
        {
          id: 'i1',
          category: 'features',
          status: 'confirmed',
          text: "I'm Meera Iyer, a yoga teacher in Chennai",
          quotes: ["I'm Meera Iyer, a yoga teacher in Chennai"],
          reason: 'Stated.',
        },
      ],
    };
    const out = reconcile(YOGA, res);
    expect(out.items.some((i) => /Meera Iyer/.test(i.text))).toBe(false);
    expect(SYSTEM_PROMPT).toMatch(/Never make the client's self-introduction a point/);
  });

  it('#49 timetable and WhatsApp button are two points', () => {
    const texts = basicAnalyze(YOGA, { now }).items.map((i) => i.text);
    expect(texts).toContain('It should show my weekly class timetable');
    expect(texts).toContain('A WhatsApp button for bookings');
    expect(SYSTEM_PROMPT).toMatch(/One item per feature/);
  });

  it('#18 Hinglish design line is kept as Unclear', () => {
    const msg = 'Ek website chahiye for my boutique. Design ekdum mast hona chahiye.';
    const out = reconcile(msg, { title: null, questions: [], items: [] });
    expect(
      out.items.some((i) => i.status === 'unclear' && /Design ekdum mast/.test(i.quotes[0] ?? '')),
    ).toBe(true);
    expect(SYSTEM_PROMPT).toMatch(/Hinglish/);
  });

  it('#29 title names the business and the summary uses "an"', () => {
    expect(basicAnalyze(GYM, { now }).title?.text).toBe('FitZone gym app');
    const result = {
      title: { text: 'App project' },
      items: [{ status: 'confirmed', category: 'features', text: 'Members can book slots' }],
    } as unknown as AnalyzeResult;
    expect(buildSummary(result)).toMatch(/^The client wants an app\./);
  });

  it('#30 admin hint does not end on a dangling clause', () => {
    const hint = buildHint({
      text: 'Staff should be able to edit it easily without calling me',
      status: 'confirmed',
      category: 'features',
    });
    expect(hint).toBe('Admin panel with staff login to edit it');
  });

  it('#31 owner and staff editing close the approval and content gaps', () => {
    const msg =
      'Hi, Rahul is the owner of Spice Route restaurant. Neha: Koramangala menu changes daily, staff must edit it. We need a website with our menu.';
    const ids = openTopics(msg, [], []).map((t) => t.id);
    expect(ids).not.toContain('approval');
    expect(ids).not.toContain('admin');
    const admin = TOPICS.find((t) => t.id === 'admin');
    const plain = 'We need a website with our menu. Neha will update the menu every week.';
    expect(admin && openTopics(plain, [], []).some((t) => t.id === 'admin')).toBe(false);
  });
});
