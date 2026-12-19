import { AnalyzeRequestSchema } from '../shared/schemas';
import type { AiResponse, AnalyzeResult, ApiError } from '../shared/types';
import { trustCheck } from '../shared/trust/trustCheck';
import { validateInput } from '../shared/validateInput';
import { basicAnalyze } from './basicAnalyze';
import { getCached, hashText, normaliseForCache, setCached } from './cache';
import { mergeWithDraft } from './mergeDraft';
import { reconcile } from './reconcile';
import { aiCoolingDown, analyzeWithAi, hasApiKey } from './openrouter';
import { RATE_LIMIT_MESSAGE, allowRequest } from './rateLimit';

export interface HandlerResponse {
  status: number;
  json: AnalyzeResult | ApiError;
}

function readText(body: unknown): unknown {
  return typeof body === 'object' && body !== null
    ? (body as Record<string, unknown>).text
    : undefined;
}

const fail = (status: number, error: string): HandlerResponse => ({ status, json: { error } });

export async function handleAnalyze(body: unknown, ip: string): Promise<HandlerResponse> {
  const parsed = AnalyzeRequestSchema.safeParse(body);
  if (!parsed.success) {
    const friendly = validateInput(readText(body));
    return fail(400, friendly.ok ? 'Please send the message as {"text": "..."}.' : friendly.error);
  }
  const checked = validateInput(parsed.data.text);
  if (!checked.ok) return fail(400, checked.error);
  const original = checked.text;

  // The draft is cheap rule-based code, so it does not count against the AI rate limit.
  if (parsed.data.draftOnly) {
    const res = ok(original, basicAnalyze(original), 'basic', false);
    return { ...res, json: { ...res.json, recheckAvailable: hasApiKey() && !aiCoolingDown() } };
  }

  if (!allowRequest(ip)) return fail(429, RATE_LIMIT_MESSAGE);

  const key = await hashText(normaliseForCache(original));
  const hit = getCached(key);
  if (hit) return ok(original, hit, 'ai', true);

  const draft = basicAnalyze(original);
  if (hasApiKey() && !aiCoolingDown()) {
    try {
      const ai = reconcile(
        original,
        mergeWithDraft(original, draft, await analyzeWithAi(original, draft)),
      );
      setCached(key, ai);
      return ok(original, ai, 'ai', false);
    } catch {
      // Any AI failure falls through to the rule-based draft so the user still gets a result.
    }
  }
  return ok(original, draft, 'basic', false);
}

function ok(
  original: string,
  ai: AiResponse,
  mode: 'ai' | 'basic',
  cached: boolean,
): HandlerResponse {
  return { status: 200, json: { ...trustCheck(original, ai), mode, cached } };
}
