import { GeneratedFormStepForRjsf } from '@/utils/jsonschema/generateDataAccessSchema'
import {
  AnswerIssuesFound,
  getFirstStepIndexWithIssues,
  getIssuesByStep,
  getIssuesOnSteps,
  getStandingIssues,
} from './useAnswerIssues'

const found: AnswerIssuesFound = {
  issues: { purpose: 'No longer an option', sites: 'Too short' },
  answers: { purpose: 'Commercial', sites: ['NY', 'X'] },
  reason: 'resumed',
}

function step(...keys: string[]): GeneratedFormStepForRjsf {
  return {
    jsonSchema: {
      type: 'object',
      properties: Object.fromEntries(keys.map(key => [key, {}])),
    },
    uiSchema: {},
  }
}

describe('getStandingIssues', () => {
  it('keeps an issue while its answer is unchanged, compared by value', () => {
    expect(
      getStandingIssues(
        found,
        { purpose: 'Commercial', sites: ['NY', 'X'] },
        found.issues,
      ),
    ).toEqual(found.issues)
  })

  it('drops an issue once its answer changes, or is cleared', () => {
    expect(
      getStandingIssues(
        found,
        { purpose: 'Research', sites: ['NY', 'X'] },
        found.issues,
      ),
    ).toEqual({ sites: 'Too short' })
    expect(
      getStandingIssues(found, { sites: ['NY', 'X'] }, found.issues),
    ).toEqual({ sites: 'Too short' })
  })

  it('drops an issue the answers no longer have, as when a rule across questions is met by another answer', () => {
    // `irb` must be "approved" while `usesHumanData` is true; the requester changed `usesHumanData` instead
    const acrossQuestions: AnswerIssuesFound = {
      issues: { irb: 'Must be "approved"' },
      answers: { irb: 'exempt' },
      reason: 'resumed',
    }
    expect(
      getStandingIssues(
        acrossQuestions,
        { usesHumanData: false, irb: 'exempt' },
        {},
      ),
    ).toEqual({})
  })

  it('drops an issue with an unanswered question once it is answered', () => {
    const unanswered: AnswerIssuesFound = {
      issues: { title: 'This field is required' },
      answers: {},
      reason: 'beforeSubmit',
    }
    expect(getStandingIssues(unanswered, {}, unanswered.issues)).toEqual(
      unanswered.issues,
    )
    expect(
      getStandingIssues(unanswered, { title: 'Trial' }, unanswered.issues),
    ).toEqual({})
  })
})

describe('getIssuesOnSteps', () => {
  it('leaves out an issue with a property that no step asks', () => {
    expect(
      getIssuesOnSteps([step('purpose')], {
        purpose: 'No longer an option',
        unbound: 'This field is required',
      }),
    ).toEqual({ purpose: 'No longer an option' })
  })
})

describe('getIssuesByStep and getFirstStepIndexWithIssues', () => {
  const steps = [step('title'), step('purpose'), step('sites')]

  it('places each issue on the step that asks its question', () => {
    expect(getIssuesByStep(steps, found.issues)).toEqual([
      {},
      { purpose: 'No longer an option' },
      { sites: 'Too short' },
    ])
  })

  it('counts the requester information step before the form steps', () => {
    expect(getFirstStepIndexWithIssues(steps, found.issues)).toBe(2)
    expect(getFirstStepIndexWithIssues(steps, {})).toBeUndefined()
  })
})
