import { AiResponseSchema } from '../shared/schemas';
import type { AiResponse } from '../shared/types';
import { SYSTEM_PROMPT, buildUserMessage } from './prompt';

const ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';
const DEFAULT_MODEL = 'openai/gpt-4o-mini';
const TIMEOUT_MS = 25_000;
const DEFAULT_COOLDOWN_S = 60;
const MAX_COOLDOWN_S = 600;

let cooldownUntil = 0;

export class RateLimitedError extends Error {
  constructor() {
    super('OpenRouter rate limit reached');
    this.name = 'RateLimitedError';
  }
}

export function aiCoolingDown(): boolean {
  return Date.now() < cooldownUntil;
}

export function resetAiCooldown(): void {
  cooldownUntil = 0;
}

function retryAfterSeconds(header: string | null): number {
  const n = Number(header);
  return Number.isFinite(n) && n > 0 ? Math.min(n, MAX_COOLDOWN_S) : DEFAULT_COOLDOWN_S;
}

export function hasApiKey(): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY);
}

function stripFences(raw: string): string {
  const m = raw.trim().match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return m?.[1] ?? raw.trim();
}

async function callOnce(text: string, draft?: AiResponse): Promise<AiResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY ?? ''}`,
      },
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL || DEFAULT_MODEL,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: buildUserMessage(text, draft) },
        ],
      }),
    });
    if (res.status === 429) {
      cooldownUntil = Date.now() + retryAfterSeconds(res.headers.get('Retry-After')) * 1000;
      throw new RateLimitedError();
    }
    if (!res.ok) throw new Error(`OpenRouter responded with ${res.status}`);
    const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const content = body.choices?.[0]?.message?.content;
    if (!content) throw new Error('OpenRouter returned no content');
    return AiResponseSchema.parse(JSON.parse(stripFences(content)));
  } finally {
    clearTimeout(timer);
  }
}

// One retry covers transient failures and the occasional malformed JSON reply.
export async function analyzeWithAi(text: string, draft?: AiResponse): Promise<AiResponse> {
  try {
    return await callOnce(text, draft);
  } catch (err) {
    if (err instanceof RateLimitedError) throw err;
    return callOnce(text, draft);
  }
}
