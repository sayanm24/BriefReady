export const CATEGORY_IDS = [
  'deliverables',
  'features',
  'constraints',
  'dates',
  'responsibilities',
  'open_decisions',
] as const;

export type CategoryId = (typeof CATEGORY_IDS)[number];

export const CATEGORY_LABELS: Record<CategoryId, string> = {
  deliverables: 'Deliverables',
  features: 'Features',
  constraints: 'Constraints',
  dates: 'Dates',
  responsibilities: 'Responsibilities',
  open_decisions: 'Open decisions',
};

// Categories whose unresolved items become Missing (neutral wording) instead of being removed when unquoted.
export const IMPORTANT_CATEGORIES: readonly CategoryId[] = [
  'deliverables',
  'dates',
  'open_decisions',
];

export const STATUS_IDS = ['confirmed', 'unclear', 'missing'] as const;
export type ItemStatus = (typeof STATUS_IDS)[number];

export const PRIORITY_IDS = ['high', 'medium', 'low'] as const;
export type Priority = (typeof PRIORITY_IDS)[number];

export const MAX_INPUT_CHARS = 10_000;
export const MAX_MISSING_ITEMS = 8;
export const MAX_QUESTIONS = 7;
