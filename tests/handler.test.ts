import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../server/cache';
import { handleAnalyze } from '../server/handler';
import { resetAiCooldown } from '../server/openrouter';
import { resetRateLimit } from '../server/rateLimit';
import type { AnalyzeResult } from '../shared/types';

const TEXT = 'We need a website for our bakery with an online order form. Budget is $2,000.';

function aiReply(): string {
  return JSON.stringify({
    title: { text: 'Bakery website', quote: 'a website for our bakery' },
    items: [
      {
        id: 'i1',
        category: 'deliverables',
        status: 'confirmed',
        text: 'a website for our bakery',
        quotes: ['a website for our bakery'],
        reason: 'Stated.',
      },
      {
        id: 'i2',
        category: 'features',
        status: 'confirmed',
        text: 'a native app',
        quotes: ['a native app'],
        reason: 'Invented.',
      },
    ],
    questions: [],
  });
}

describe('handleAnalyze', () => {
  beforeEach(() => {
    resetRateLimit();
    clearCache();
    resetAiCooldown();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('rejects bad input with a friendly 400', async () => {
    expect((await handleAnalyze({ text: 'hi' }, 'ip')).status).toBe(400);
    expect((await handleAnalyze({}, 'ip')).status).toBe(400);
    expect((await handleAnalyze(null, 'ip')).status).toBe(400);
    const long = await handleAnalyze({ text: 'a'.repeat(10_001) }, 'ip');
    expect(long.json).toMatchObject({ error: expect.stringContaining('10,000') });
  });

  it('falls back to basic mode without a key', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', '');
    const r = await handleAnalyze({ text: TEXT }, 'ip');
    expect(r.status).toBe(200);
    expect((r.json as AnalyzeResult).mode).toBe('basic');
  });

  it('uses the AI, trust-checks it and caches the reply', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', 'test-key');
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            choices: [{ message: { content: '```json\n' + aiReply() + '\n```' } }],
          }),
        ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const first = (await handleAnalyze({ text: TEXT }, 'ip')).json as AnalyzeResult;
    expect(first.mode).toBe('ai');
    expect(first.cached).toBe(false);
    expect(first.trust.claimsBlocked).toBe(1);
    // i2 (invented) is blocked; the clear budget point the AI dropped comes back from the draft.
    expect(first.items.map((i) => i.id)).toEqual(['i1', 'd-i2']);
    expect(first.items[1]?.quotes[0]?.text).toBe('Budget is $2,000');
    const second = (await handleAnalyze({ text: TEXT.toUpperCase() }, 'ip')).json as AnalyzeResult;
    expect(second.cached).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries once then falls back to basic when the AI keeps failing', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', 'test-key');
    const fetchMock = vi.fn(async () => new Response('nope', { status: 500 }));
    vi.stubGlobal('fetch', fetchMock);
    const r = (await handleAnalyze({ text: TEXT }, 'ip')).json as AnalyzeResult;
    expect(r.mode).toBe('basic');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('sends the rule-based draft to the AI for a recheck', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', 'test-key');
    const fetchMock = vi.fn(
      async (_url: unknown, _init?: RequestInit) =>
        new Response(JSON.stringify({ choices: [{ message: { content: aiReply() } }] })),
    );
    vi.stubGlobal('fetch', fetchMock);
    await handleAnalyze({ text: TEXT }, 'ip');
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const user = body.messages[1].content as string;
    expect(user).toContain('RECHECK');
    expect(user).toContain('<<<DRAFT');
    expect(user).toContain(TEXT);
  });

  it('on an API 429 makes one call, falls back, then skips the AI while cooling down', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', 'test-key');
    const fetchMock = vi.fn(
      async () => new Response('slow down', { status: 429, headers: { 'Retry-After': '30' } }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const first = (await handleAnalyze({ text: TEXT }, 'ip')).json as AnalyzeResult;
    expect(first.mode).toBe('basic');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const second = (await handleAnalyze({ text: TEXT + ' Also a blog.' }, 'ip'))
      .json as AnalyzeResult;
    expect(second.mode).toBe('basic');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns the rule-based draft at once for draftOnly, without the AI', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', 'test-key');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const res = await handleAnalyze({ text: TEXT, draftOnly: true }, 'ip');
    const body = res.json as AnalyzeResult;
    expect(res.status).toBe(200);
    expect(body.mode).toBe('basic');
    expect(body.recheckAvailable).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns 429 after 10 requests a minute', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', '');
    for (let i = 0; i < 10; i += 1) await handleAnalyze({ text: TEXT }, 'busy');
    const r = await handleAnalyze({ text: TEXT }, 'busy');
    expect(r.status).toBe(429);
  });
});
