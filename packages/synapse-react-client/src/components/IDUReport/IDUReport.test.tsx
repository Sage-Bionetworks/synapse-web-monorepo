import { mockManagedACTAccessRequirement } from '@/mocks/accessRequirement/mockAccessRequirements'
import {
  mockClinicalTemplate,
  mockGenomicsTemplate,
} from '@/mocks/accessRequirement/mockFormTemplates'
import {
  mockJsonSchemaAR1,
  mockJsonSchemaAR2,
} from '@/mocks/accessRequirement/mockJsonSchemaAccessRequirements'
import {
  GENOMICS_TERMS_LABEL,
  mockClinicalSchema,
  mockGenomicsSchema,
} from '@/mocks/accessRequirement/mockJsonSchemas'
import { mockGenomicsTemplateV2 } from '@/mocks/dataaccess/mockPublicSubmissionInfo'
import { getFormTemplateVersionHandlers } from '@/mocks/msw/handlers/formTemplateHandlers'
import { getPublicSubmissionInfoHandlers } from '@/mocks/msw/handlers/publicSubmissionInfoHandlers'
import { getRegisteredSchemaHandlers } from '@/mocks/msw/handlers/schemaHandlers'
import { server } from '@/mocks/msw/server'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  FormTemplate,
  PublicSubmissionInfo,
} from '@sage-bionetworks/synapse-client'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import { JSONSchema7 } from 'json-schema'
import { mockAllIsIntersecting } from 'react-intersection-observer/test-utils'
import IDUReport from './IDUReport'

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

async function waitForAnswersToLoad() {
  await waitFor(() =>
    expect(
      document.querySelector('.SubmissionInfoCard .MuiSkeleton-root'),
    ).not.toBeInTheDocument(),
  )
}

function renderComponent(
  accessRequirementId: string | number | undefined,
  { isSignedIn = true }: { isSignedIn?: boolean } = {},
) {
  return render(
    <IDUReport accessRequirementId={String(accessRequirementId)} />,
    {
      wrapper: createWrapper(
        isSignedIn ? undefined : { accessToken: undefined },
      ),
    },
  )
}

describe('IDUReport', () => {
  beforeEach(() => {
    server.use(
      ...getPublicSubmissionInfoHandlers(REPO_ENDPOINT),
      ...getFormTemplateVersionHandlers(REPO_ENDPOINT, [
        mockGenomicsTemplate,
        mockGenomicsTemplateV2,
        mockClinicalTemplate,
      ]),
      ...getRegisteredSchemaHandlers(REPO_ENDPOINT, [
        mockGenomicsSchema as JSONSchema7,
        mockClinicalSchema as JSONSchema7,
      ]),
    )
  })

  describe('for a ManagedACTAccessRequirement', () => {
    it('shows the research project of each approved submission, loading more when in view', async () => {
      renderComponent(mockManagedACTAccessRequirement.id)

      await screen.findByText('Prof. Farnsworth')
      expect(screen.getByText('Project Lead:')).toBeInTheDocument()
      expect(screen.getByText('Institution:')).toBeInTheDocument()
      expect(screen.getByText('Mars University')).toBeInTheDocument()
      // The Intended Data Use statement renders as markdown
      expect(await screen.findByText('genomics')).toBeInTheDocument()
      expect(
        screen.getByText(
          'Intended Data Use Statement (accepted on 9/15/2026):',
        ),
      ).toBeInTheDocument()
      expect(screen.queryByText('Wong')).not.toBeInTheDocument()

      act(() => {
        mockAllIsIntersecting(true)
      })
      await screen.findByText('Wong')
    })

    it('never shows accessor changes', async () => {
      const rowWithAccessorChanges = {
        publicValues: { projectLead: 'Prof. Farnsworth' },
        submittedBy: MOCK_USER_ID.toString(),
        modifiedOn: '2026-09-15T12:01:45.223Z',
        accessorChanges: [{ userId: '123', type: 'GAIN_ACCESS' }],
      } as PublicSubmissionInfo
      server.use(
        ...getPublicSubmissionInfoHandlers(REPO_ENDPOINT, {
          [String(mockManagedACTAccessRequirement.id)]: [
            rowWithAccessorChanges,
          ],
        }),
      )
      renderComponent(mockManagedACTAccessRequirement.id)

      await screen.findByText('Prof. Farnsworth')
      expect(screen.queryByText(/GAIN_ACCESS/)).not.toBeInTheDocument()
    })

    it('shows who was approved, without empty labels, when the research project is not public', async () => {
      server.use(
        ...getPublicSubmissionInfoHandlers(REPO_ENDPOINT, {
          [String(mockManagedACTAccessRequirement.id)]: [
            {
              publicValues: {},
              submittedBy: MOCK_USER_ID.toString(),
              modifiedOn: '2026-09-15T12:01:45.223Z',
            },
          ],
        }),
      )
      renderComponent(mockManagedACTAccessRequirement.id)

      await screen.findByText('Accepted on:')
      expect(screen.getByText('9/15/2026')).toBeInTheDocument()
      expect(
        screen.getByText('Data Access Request Submitted By:'),
      ).toBeInTheDocument()
      expect(screen.queryByText('Project Lead:')).not.toBeInTheDocument()
      expect(screen.queryByText('Institution:')).not.toBeInTheDocument()
      expect(
        screen.queryByText(/Intended Data Use Statement/),
      ).not.toBeInTheDocument()
    })
  })

  describe('for a JsonSchemaAccessRequirement', () => {
    it('labels each row with the template version it was submitted against', async () => {
      renderComponent(mockJsonSchemaAR1.id)

      const v2Answer = await screen.findByText(/Train a variant-calling model/)
      const v2Row = v2Answer.closest('.SubmissionInfoCard') as HTMLElement
      expect(within(v2Row).getByRole('term')).toHaveTextContent(
        'Research Summary',
      )

      act(() => {
        mockAllIsIntersecting(true)
      })
      const v1Answer = await screen.findByText(
        'Compare allele frequencies across populations.',
      )
      const v1Row = v1Answer.closest('.SubmissionInfoCard') as HTMLElement
      expect(within(v1Row).getByRole('term')).toHaveTextContent(
        'Intended Data Use Statement',
      )
    })

    it('shows anonymous users the same public answers', async () => {
      renderComponent(mockJsonSchemaAR1.id, { isSignedIn: false })

      const answer = await screen.findByText(/Train a variant-calling model/)
      const row = answer.closest('.SubmissionInfoCard') as HTMLElement
      expect(within(row).getByRole('term')).toHaveTextContent(
        'Research Summary',
      )
      expect(screen.queryByText(GENOMICS_TERMS_LABEL)).not.toBeInTheDocument()
    })

    it('lists only the answers in publicValues', async () => {
      renderComponent(mockJsonSchemaAR1.id)

      await screen.findByText(/Train a variant-calling model/)
      expect(screen.queryByText(GENOMICS_TERMS_LABEL)).not.toBeInTheDocument()
      expect(screen.getAllByRole('term')).toHaveLength(1)
    })

    it('shows who was approved when no answer is public', async () => {
      renderComponent(mockJsonSchemaAR2.id)

      await screen.findByText('Accepted on:')
      expect(screen.getByText('11/20/2026')).toBeInTheDocument()
      expect(
        screen.getByText('Data Access Request Submitted By:'),
      ).toBeInTheDocument()
      await waitForAnswersToLoad()
      expect(screen.queryByRole('term')).not.toBeInTheDocument()
    })

    it('labels a public answer to a renewal-only field by its template', async () => {
      const templateWithRenewalLabel: FormTemplate = {
        ...mockClinicalTemplate,
        versionNumber: 3,
        steps: mockClinicalTemplate.steps.map(step => ({
          ...step,
          fields: step.fields.map(field =>
            field.schemaPath === '/irbApprovalNumber'
              ? { ...field, uiDefinition: { 'ui:title': 'IRB Number' } }
              : field,
          ),
        })),
      }
      server.use(
        ...getFormTemplateVersionHandlers(REPO_ENDPOINT, [
          templateWithRenewalLabel,
        ]),
        ...getPublicSubmissionInfoHandlers(REPO_ENDPOINT, {
          [String(mockJsonSchemaAR2.id)]: [
            {
              templateRef: {
                templateId: templateWithRenewalLabel.id!,
                templateVersionNumber: 3,
              },
              publicValues: { irbApprovalNumber: 'IRB-2026-001' },
              submittedBy: MOCK_USER_ID.toString(),
              modifiedOn: '2026-11-20T12:00:00.000Z',
            },
          ],
        }),
      )
      renderComponent(mockJsonSchemaAR2.id)

      await screen.findByText('IRB-2026-001')
      expect(screen.getByRole('term')).toHaveTextContent('IRB Number')
    })

    it('shows an error in the row, and who was approved, when its template cannot be loaded', async () => {
      server.use(
        ...getPublicSubmissionInfoHandlers(REPO_ENDPOINT, {
          [String(mockJsonSchemaAR1.id)]: [
            {
              templateRef: {
                templateId: 'template-1',
                templateVersionNumber: 99,
              },
              publicValues: { intendedDataUse: 'An answer' },
              submittedBy: MOCK_USER_ID.toString(),
              modifiedOn: '2026-11-20T12:00:00.000Z',
            },
          ],
        }),
      )
      renderComponent(mockJsonSchemaAR1.id)

      await screen.findByRole('alert')
      expect(screen.getByText('Accepted on:')).toBeInTheDocument()
      // Without the template, the answer is still listed by its key
      expect(screen.getByRole('term')).toHaveTextContent('intendedDataUse')
    })
  })
})
