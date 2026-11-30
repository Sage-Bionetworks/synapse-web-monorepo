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
import {
  decideSubmission,
  reviewRequestSubmission,
} from './requestAnswerIssues'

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

describe('reviewRequestSubmission', () => {
  const form = clinicalForm(DataAccessRequestType.REQUEST)

  it.each([
    {
      reason: 'it is not schema-driven',
      isJsonSchemaAccessRequirement: false,
      loadFailed: false,
    },
    {
      reason: 'its form cannot be loaded',
      isJsonSchemaAccessRequirement: true,
      loadFailed: true,
    },
  ])(
    'submits the request as it is when $reason, leaving the answers to the server',
    ({ isJsonSchemaAccessRequirement, loadFailed }) => {
      expect(
        reviewRequestSubmission({
          isJsonSchemaAccessRequirement,
          loadFailed,
          form: undefined,
          request,
        }),
      ).toEqual({ status: 'ready', request })
    },
  )

  it('is checking until the form and the request have loaded', () => {
    expect(
      reviewRequestSubmission({
        isJsonSchemaAccessRequirement: true,
        loadFailed: false,
        form: undefined,
        request,
      }),
    ).toEqual({ status: 'checking' })
    expect(
      reviewRequestSubmission({
        isJsonSchemaAccessRequirement: true,
        loadFailed: false,
        form,
        request: undefined,
      }),
    ).toEqual({ status: 'checking' })
  })

  it('decides with the form once it has loaded, as the request wizard does', () => {
    expect(
      reviewRequestSubmission({
        isJsonSchemaAccessRequirement: true,
        loadFailed: false,
        form,
        request,
      }),
    ).toEqual(decideSubmission(request, form))
  })
})
