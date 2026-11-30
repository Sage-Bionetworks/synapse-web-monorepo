import { AnswerIssues } from '@/utils/jsonschema/answerIssues'
import { GeneratedFormStepForRjsf } from '@/utils/jsonschema/generateDataAccessSchema'
import { getStepPropertyKeys, SchemaData } from '@/utils/jsonschema/schemaData'
import isEqual from 'lodash-es/isEqual'
import pick from 'lodash-es/pick'
import pickBy from 'lodash-es/pickBy'
import { useMemo, useState } from 'react'
import { AnswerIssuesReason } from './AnswersNeedAttentionAlert'

/** Issues found with the answers, the answers they were found with, and when they were found. */
export type AnswerIssuesFound = {
  issues: AnswerIssues
  answers: SchemaData
  reason: AnswerIssuesReason
}

/** The issues that still stand: an issue stands until the requester changes the answer it was found with. */
export function getStandingIssues(
  found: AnswerIssuesFound,
  schemaData: SchemaData,
): AnswerIssues {
  return pickBy(found.issues, (_message, key) =>
    isEqual(schemaData[key], found.answers[key]),
  )
}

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
 * The issues found with the request wizard's answers, as they stand while the requester changes them.
 *
 * @param initial the issues found as the wizard opens, with the answers in `schemaData` then
 */
export function useAnswerIssues(
  steps: GeneratedFormStepForRjsf[],
  schemaData: SchemaData,
  initial: () => { issues: AnswerIssues; reason: AnswerIssuesReason },
) {
  const [found, setFound] = useState<AnswerIssuesFound>(() => {
    const { issues, reason } = initial()
    return { issues, answers: pick(schemaData, Object.keys(issues)), reason }
  })
  const issues = useMemo(
    () => getStandingIssues(found, schemaData),
    [found, schemaData],
  )
  const issuesByStep = useMemo(
    () => getIssuesByStep(steps, issues),
    [steps, issues],
  )

  return {
    /** The issues that still stand, keyed by property */
    issues,
    /** The standing issues of each form step, in step order */
    issuesByStep,
    reason: found.reason,
    /** Replaces the issues with ones found with the given answers */
    report: (
      newIssues: AnswerIssues,
      answers: SchemaData,
      reason: AnswerIssuesReason,
    ) =>
      setFound({
        issues: newIssues,
        answers: pick(answers, Object.keys(newIssues)),
        reason,
      }),
  }
}
