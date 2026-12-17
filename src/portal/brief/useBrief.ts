import { useMemo } from 'react';
import type { BriefDoc, QuestionDoc, VersionDoc } from '../../../shared/flow/types';
import type { QuestionWithId } from '../../../shared/flow/finalBrief';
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
    loading: brief.loading,
    error: brief.error ?? questions.error ?? versions.error,
    questions: sortedQuestions,
    versions: sortedVersions,
  };
}

export const isSettled = (q: QuestionDoc): boolean =>
  q.status === 'clear' || (q.status === 'not_decided' && q.acceptedAsTbc);

export function clearCount(questions: QuestionDoc[]): string {
  const clear = questions.filter((q) => q.status === 'clear').length;
  return `${clear} of ${questions.length} clear`;
}
