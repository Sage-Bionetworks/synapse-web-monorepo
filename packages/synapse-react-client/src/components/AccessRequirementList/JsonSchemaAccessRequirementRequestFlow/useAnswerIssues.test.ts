import { GeneratedFormStepForRjsf } from '@/utils/jsonschema/generateDataAccessSchema'
import { getFirstStepIndexWithIssues, getIssuesByStep } from './useAnswerIssues'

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

describe('getIssuesByStep and getFirstStepIndexWithIssues', () => {
  const steps = [step('title'), step('purpose'), step('sites')]

  it('places each issue on the step that asks its question', () => {
    expect(getIssuesByStep(steps, issues)).toEqual([
      {},
      { purpose: 'No longer an option' },
      { sites: 'Too short' },
    ])
  })

  it('counts the requester information step before the form steps', () => {
    expect(getFirstStepIndexWithIssues(steps, issues)).toBe(2)
    expect(getFirstStepIndexWithIssues(steps, {})).toBeUndefined()
  })
})
