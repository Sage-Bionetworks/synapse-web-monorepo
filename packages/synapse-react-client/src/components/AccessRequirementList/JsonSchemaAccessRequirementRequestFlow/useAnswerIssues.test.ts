import { GeneratedFormStepForRjsf } from '@/utils/jsonschema/generateDataAccessSchema'
import {
  getFirstFormStepIndexWithIssues,
  getIssuesByStep,
} from './useAnswerIssues'

const issues = { purpose: 'No longer an option', sites: 'Too short' }

function step(...keys: string[]): GeneratedFormStepForRjsf {
  return {
    jsonSchema: {
      type: 'object',
      properties: Object.fromEntries(keys.map(key => [key, {}])),
    },
    uiSchema: {},
  }
}

describe('getIssuesByStep and getFirstFormStepIndexWithIssues', () => {
  const steps = [step('title'), step('purpose'), step('sites')]

  it('places each issue on the step that asks its question', () => {
    expect(getIssuesByStep(steps, issues)).toEqual([
      {},
      { purpose: 'No longer an option' },
      { sites: 'Too short' },
    ])
  })

  it('finds the first form step with an issue', () => {
    expect(getFirstFormStepIndexWithIssues(steps, issues)).toBe(1)
    expect(getFirstFormStepIndexWithIssues(steps, {})).toBeUndefined()
  })
})
