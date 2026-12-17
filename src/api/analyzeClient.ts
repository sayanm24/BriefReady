import { AnalyzeResultSchema, ApiErrorSchema } from '../../shared/schemas';
import type { AnalyzeResult } from '../../shared/types';

export class AnalyzeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AnalyzeError';
  }
}

const TIMEOUT_MS = 60_000;

function fallbackMessage(status: number): string {
  if (status === 429) return 'Too many requests right now. Wait a minute, then try again.';
  if (status === 400) return 'That text could not be reviewed. Check it is not empty or too long.';
  if (status >= 500) return 'The review service had a problem. Please try again in a moment.';
  return `Something went wrong (error ${status}). Please try again.`;
}

export async function analyzeText(
  text: string,
  options: { draftOnly?: boolean } = {},
): Promise<AnalyzeResult> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options.draftOnly ? { text, draftOnly: true } : { text }),
      signal: controller.signal,
    });
  } catch (err) {
    const aborted = err instanceof DOMException && err.name === 'AbortError';
    throw new AnalyzeError(
      aborted
        ? 'The review took too long. Please try again.'
        : 'Could not reach the server. Check your connection and try again.',
    );
  } finally {
    window.clearTimeout(timer);
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    const apiError = ApiErrorSchema.safeParse(body);
    const message =
      response.status === 429
        ? fallbackMessage(429)
        : apiError.success && apiError.data.error.trim()
          ? apiError.data.error
          : fallbackMessage(response.status);
    throw new AnalyzeError(message);
  }

  const parsed = AnalyzeResultSchema.safeParse(body);
  if (!parsed.success) {
    throw new AnalyzeError('The server sent back a result we could not read. Please try again.');
  }
  return parsed.data;
}
