import { AnswerIssues } from '@/utils/jsonschema/answerIssues'
import { GeneratedFormStepForRjsf } from '@/utils/jsonschema/generateDataAccessSchema'
import { getStepPropertyKeys, SchemaData } from '@/utils/jsonschema/schemaData'
import pick from 'lodash-es/pick'
import union from 'lodash-es/union'
import { useMemo, useState } from 'react'
import { AnswerIssuesReason } from './AnswersNeedAttentionAlert'

/** The issues each form step holds, in step order. */
export function getIssuesByStep(
  steps: GeneratedFormStepForRjsf[],
  issues: AnswerIssues,
): AnswerIssues[] {
  return steps.map(step => pick(issues, getStepPropertyKeys(step)))
}

/** The index, among all of the wizard's steps, of the first form step with an issue. */
export function getFirstStepIndexWithIssues(
  steps: GeneratedFormStepForRjsf[],
  issues: AnswerIssues,
): number | undefined {
  const index = steps.findIndex(step =>
    getStepPropertyKeys(step).some(key => Object.hasOwn(issues, key)),
  )
  // The requester information step comes first
  return index === -1 ? undefined : index + 1
}

/**
 * The issues the request wizard shows, keyed by question. Each comes from validating the current answers, so a message
 * stands exactly as long as the answers break its rule, wherever the answer that fixes it is. What is kept besides is
 * which questions the requester has been shown a problem with, and why.
 *
 * As the wizard opens, a requester resuming a draft is shown only the answers they gave that the form rejects: a draft
 * is expected to leave questions unanswered. A requester the wizard opened for because the form changed while they
 * were finishing the request is also shown the questions left unanswered.
 *
 * @param findIssues finds the issues the given answers have; memoize it, since it runs whenever the answers change
 */
export function useAnswerIssues(
  steps: GeneratedFormStepForRjsf[],
  schemaData: SchemaData,
  findIssues: (
    schemaData: SchemaData,
    includeUnanswered: boolean,
  ) => AnswerIssues,
  initialReason: Extract<AnswerIssuesReason, 'resumed' | 'formChanged'>,
) {
  const [shown, setShown] = useState(() => ({
    questions: Object.keys(
      findIssues(schemaData, initialReason === 'formChanged'),
    ),
    reason: initialReason as AnswerIssuesReason,
  }))
  const issues = useMemo(
    () =>
      shown.questions.length > 0
        ? pick(findIssues(schemaData, true), shown.questions)
        : {},
    [shown.questions, findIssues, schemaData],
  )
  const issuesByStep = useMemo(
    () => getIssuesByStep(steps, issues),
    [steps, issues],
  )

  return {
    /** The current issues with the questions shown to the requester, keyed by question */
    issues,
    /** The issues of each form step, in step order */
    issuesByStep,
    reason: shown.reason,
    /** Shows the requester the issues with the given questions too */
    show: (questions: string[], reason: AnswerIssuesReason) =>
      setShown(previous => ({
        questions: union(previous.questions, questions),
        reason,
      })),
  }
}
