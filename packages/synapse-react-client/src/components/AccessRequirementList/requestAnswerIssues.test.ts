import { mockClinicalTemplate } from '@/mocks/accessRequirement/mockFormTemplates'
import {
  mockClinicalSchema,
  toMockValidationSchema,
} from '@/mocks/accessRequirement/mockJsonSchemas'
import { MOCK_DATA_ACCESS_REQUEST } from '@/mocks/dataaccess/MockDataAccessRequest'
import { GeneratedRequestForm } from '@/synapse-queries/dataaccess/useGeneratedRequestForm'
import { generateDataAccessSchema } from '@/utils/jsonschema/generateDataAccessSchema'
import { SUBMISSION_CONTEXT_PROPERTY } from '@/utils/jsonschema/submissionContext'
import { RJSFSchema } from '@rjsf/utils'
import { DataAccessRequestType } from '@sage-bionetworks/synapse-client'
import { Renewal, Request } from '@sage-bionetworks/synapse-types'
import { decideSubmission } from './requestAnswerIssues'

function clinicalForm(
  requestType: DataAccessRequestType,
): GeneratedRequestForm {
  const { $id: _$id, ...validationSchema } = toMockValidationSchema(
    mockClinicalSchema,
  ) as RJSFSchema
  return {
    ...generateDataAccessSchema(
      mockClinicalTemplate,
      mockClinicalSchema,
      requestType,
    ),
    schema: mockClinicalSchema,
    validationSchema,
  }
}

const answers = {
  projectTitle: 'Trial',
  dataUsePurpose: 'Research',
  signedDataUseAgreement: 123,
}

const request: Request = {
  ...MOCK_DATA_ACCESS_REQUEST,
  schemaData: { ...answers, retiredQuestion: 'An earlier answer' },
  attachments: ['123', '456'],
}

describe('decideSubmission', () => {
  const form = clinicalForm(DataAccessRequestType.REQUEST)

  it('readies the request without answers the form does not ask, listing the attachments the remaining answers give', () => {
    expect(decideSubmission(request, form)).toMatchObject({
      status: 'ready',
      request: {
        schemaData: { ...answers, [SUBMISSION_CONTEXT_PROPERTY]: 'REQUEST' },
        attachments: ['123'],
      },
    })
  })

  it('readies a renewal in the renewal context', () => {
    const renewal: Renewal = {
      ...request,
      concreteType: 'org.sagebionetworks.repo.model.dataaccess.Renewal',
    }
    expect(
      decideSubmission(renewal, clinicalForm(DataAccessRequestType.RENEWAL)),
    ).toMatchObject({
      status: 'ready',
      request: { schemaData: { [SUBMISSION_CONTEXT_PROPERTY]: 'RENEWAL' } },
    })
  })

  it('names the questions needing attention, including required ones left unanswered', () => {
    const decision = decideSubmission(
      {
        ...request,
        schemaData: { projectTitle: 'Trial', dataUsePurpose: 'Not an option' },
      },
      form,
    )
    expect(decision.status).toBe('needsAttention')
    expect(
      decision.status === 'needsAttention' && Object.keys(decision.issues),
    ).toEqual(
      expect.arrayContaining(['dataUsePurpose', 'signedDataUseAgreement']),
    )
  })

  it('leaves an issue with a question no step asks for the server to report', () => {
    const validationSchema = form.validationSchema
    const decision = decideSubmission(request, {
      ...form,
      validationSchema: {
        ...validationSchema,
        required: [...(validationSchema.required ?? []), 'unboundQuestion'],
      },
    })
    expect(decision.status).toBe('ready')
  })
})
