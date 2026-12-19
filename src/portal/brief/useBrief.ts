import { useMemo } from 'react';
import type { BriefDoc, QuestionDoc, VersionDoc } from '../../../shared/flow/types';
import { isQuestionSettled, type QuestionWithId } from '../../../shared/flow/finalBrief';
import { useLiveDoc, useLiveQuery } from '../../firebase/live';
import { briefRef, questionsQuery, versionsQuery } from '../queries';

/** Live brief with its questions (in asking order) and versions (oldest first). */
export function useBrief(briefId: string) {
  const brief = useLiveDoc<BriefDoc>(briefRef(briefId), `brief-${briefId}`);
  // Subcollection reads are allowed only once the brief itself is readable.
  const readable = brief.data !== null;
  const questions = useLiveQuery<QuestionDoc>(
    readable ? questionsQuery(briefId) : null,
    `q-${briefId}-${readable}`,
  );
  const versions = useLiveQuery<VersionDoc>(
    readable ? versionsQuery(briefId) : null,
    `v-${briefId}-${readable}`,
  );
  const sortedQuestions: QuestionWithId[] = useMemo(
    () => [...questions.data].sort((a, b) => a.order - b.order),
    [questions.data],
  );
  const sortedVersions = useMemo(
    () => [...versions.data].sort((a, b) => a.n - b.n),
    [versions.data],
  );
  return {
    brief: brief.data,
    // Questions count as loading too, so the page never shows "0 of 0 clear" while they arrive.
    loading: brief.loading || questions.loading,
    error: brief.error ?? questions.error ?? versions.error,
    questions: sortedQuestions,
    versions: sortedVersions,
  };
}

/** Clear, or answered "Not decided yet" (kept To be confirmed). */
export const isSettled = (q: QuestionDoc): boolean => isQuestionSettled(q);

export function clearCount(questions: QuestionDoc[]): string {
  const clear = questions.filter((q) => q.status === 'clear').length;
  const undecided = questions.filter((q) => q.status === 'not_decided').length;
  return `${clear} of ${questions.length} clear${undecided ? `, ${undecided} not decided yet` : ''}`;
}
