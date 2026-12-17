import type { QuestionStatus } from '../../../shared/flow/types';

const LABELS: Record<QuestionStatus, string> = {
  open: 'Not answered',
  clear: 'Clear',
  vague: 'Vague',
  not_decided: 'Not decided yet',
};
const CLASS: Record<QuestionStatus, string> = {
  open: 'tag-missing',
  clear: 'tag-answer',
  vague: 'tag-unclear',
  not_decided: 'tag-tbc',
};

export function QuestionStatusTag({ status }: { status: QuestionStatus }) {
  return <span className={`tag ${CLASS[status]}`}>{LABELS[status]}</span>;
}
