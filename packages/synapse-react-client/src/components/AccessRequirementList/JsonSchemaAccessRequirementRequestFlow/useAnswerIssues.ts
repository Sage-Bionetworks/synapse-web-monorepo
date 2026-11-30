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

/**
 * The issues that still stand. An issue stands until the requester changes the answer it was found with, or until the
 * answers no longer have that issue, as when the requester changes another answer that a rule across questions ties
 * it to.
 *
 * @param currentIssues the issues the current answers have
 */
export function getStandingIssues(
  found: AnswerIssuesFound,
  schemaData: SchemaData,
  currentIssues: AnswerIssues,
): AnswerIssues {
  return pickBy(
    found.issues,
    (_message, key) =>
      isEqual(schemaData[key], found.answers[key]) &&
      Object.hasOwn(currentIssues, key),
  )
}

/**
 * The issues with answers to questions the given steps ask. An issue with any other property cannot be shown to the
 * requester, so it is left for the server to report.
 */
export function getIssuesOnSteps(
  steps: GeneratedFormStepForRjsf[],
  issues: AnswerIssues,
): AnswerIssues {
  return pick(issues, steps.flatMap(getStepPropertyKeys))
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
 * @param findIssues finds the issues the given answers have; memoize it, since it runs whenever the answers change
 * @param initial the issues found as the wizard opens, with the answers in `schemaData` then
 */
export function useAnswerIssues(
  steps: GeneratedFormStepForRjsf[],
  schemaData: SchemaData,
  findIssues: (schemaData: SchemaData) => AnswerIssues,
  initial: () => { issues: AnswerIssues; reason: AnswerIssuesReason },
) {
  const [found, setFound] = useState<AnswerIssuesFound>(() => {
    const { issues, reason } = initial()
    return {
      issues: getIssuesOnSteps(steps, issues),
      answers: pick(schemaData, Object.keys(issues)),
      reason,
    }
  })
  const currentIssues = useMemo(
    () => (Object.keys(found.issues).length > 0 ? findIssues(schemaData) : {}),
    [found.issues, findIssues, schemaData],
  )
  const issues = useMemo(
    () => getStandingIssues(found, schemaData, currentIssues),
    [found, schemaData, currentIssues],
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
    /** Replaces the issues with ones found with the given answers; issues no step can show are dropped */
    report: (
      newIssues: AnswerIssues,
      answers: SchemaData,
      reason: AnswerIssuesReason,
    ) =>
      setFound({
        issues: getIssuesOnSteps(steps, newIssues),
        answers: pick(answers, Object.keys(newIssues)),
        reason,
      }),
  }
}
