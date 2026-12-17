import { z } from 'zod';
import { CATEGORY_IDS, MAX_INPUT_CHARS, PRIORITY_IDS, STATUS_IDS } from './categories';

export const CategorySchema = z.enum(CATEGORY_IDS);
export const StatusSchema = z.enum(STATUS_IDS);
export const PrioritySchema = z.enum(PRIORITY_IDS);

export const AnalyzeRequestSchema = z.object({
  text: z.string().trim().min(1).max(MAX_INPUT_CHARS),
  // Ask for the rule-based draft only, so the screen can show it before the AI recheck lands.
  draftOnly: z.boolean().optional(),
});

// Raw model output: untrusted, validated before the trust check runs.
export const AiItemSchema = z.object({
  id: z.string().min(1),
  category: CategorySchema,
  status: StatusSchema,
  text: z.string(),
  quotes: z.array(z.string()),
  reason: z.string(),
  vagueTerm: z.string().optional(),
});

export const AiQuestionSchema = z.object({
  id: z.string().min(1),
  itemId: z.string().optional(),
  // Other points this one question also settles (one question for a conflict or a shared style ask).
  alsoFor: z.array(z.string()).optional(),
  priority: PrioritySchema,
  question: z.string().min(1),
  why: z.string(),
});

export const AiResponseSchema = z.object({
  title: z.object({ text: z.string(), quote: z.string() }).nullable(),
  items: z.array(AiItemSchema),
  questions: z.array(AiQuestionSchema),
});

export const QuoteMatchSchema = z.object({
  text: z.string(),
  start: z.number().int().nonnegative(),
  end: z.number().int().nonnegative(),
});

export const ReviewItemSchema = z.object({
  id: z.string().min(1),
  category: CategorySchema,
  status: StatusSchema,
  text: z.string(),
  quotes: z.array(QuoteMatchSchema),
  reason: z.string(),
  vagueTerm: z.string().optional(),
  // Present when the trust check downgraded or rewrote this item; says why.
  blocked: z.string().optional(),
});

export const QuestionSchema = AiQuestionSchema;

export const TrustSummarySchema = z.object({
  quotesChecked: z.number().int().nonnegative(),
  claimsBlocked: z.number().int().nonnegative(),
});

export const AnalyzeResultSchema = z.object({
  title: z.object({ text: z.string(), quote: QuoteMatchSchema }).nullable(),
  items: z.array(ReviewItemSchema),
  questions: z.array(QuestionSchema),
  trust: TrustSummarySchema,
  mode: z.enum(['ai', 'basic', 'example']),
  cached: z.boolean(),
  // On a draft-only reply: true when the AI recheck can run, so the client should ask for it.
  recheckAvailable: z.boolean().optional(),
});

export const ApiErrorSchema = z.object({ error: z.string() });
