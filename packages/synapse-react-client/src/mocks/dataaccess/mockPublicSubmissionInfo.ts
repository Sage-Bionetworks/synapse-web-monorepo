import { mockGenomicsTemplate } from '@/mocks/accessRequirement/mockFormTemplates'
import {
  mockJsonSchemaAR1,
  mockJsonSchemaAR2,
} from '@/mocks/accessRequirement/mockJsonSchemaAccessRequirements'
import { mockManagedACTAccessRequirement } from '@/mocks/accessRequirement/mockAccessRequirements'
import {
  MOCK_USER_ID,
  MOCK_USER_ID_2,
  MOCK_USER_ID_3,
} from '@/mocks/user/mock_user_profile'
import {
  FormTemplate,
  PublicSubmissionInfo,
} from '@sage-bionetworks/synapse-client'

/** Version 2 of {@link mockGenomicsTemplate}, which relabels its public Intended Data Use field. */
export const mockGenomicsTemplateV2: FormTemplate = {
  ...mockGenomicsTemplate,
  versionNumber: 2,
  steps: [
    {
      ...mockGenomicsTemplate.steps[0],
      fields: [
        {
          ...mockGenomicsTemplate.steps[0].fields[0],
          uiDefinition: {
            'ui:widget': 'textarea',
            'ui:title': 'Research Summary',
          },
        },
      ],
    },
    mockGenomicsTemplate.steps[1],
  ],
}

/** Rows of a ManagedACTAccessRequirement, which hold the research project in publicValues. */
export const mockManagedPublicSubmissionInfo: PublicSubmissionInfo[] = [
  {
    publicValues: {
      institution: 'Mars University',
      projectLead: 'Prof. Farnsworth',
      intendedDataUseStatement:
        'We will use the data to study the **genomics** of interplanetary travel.',
    },
    submittedBy: MOCK_USER_ID.toString(),
    modifiedOn: '2026-09-15T12:01:45.223Z',
  },
  {
    publicValues: {
      institution: 'Mars University',
      projectLead: 'Wong',
      intendedDataUseStatement: 'My test requires another IDU',
    },
    submittedBy: MOCK_USER_ID_2.toString(),
    modifiedOn: '2026-09-14T12:01:47.223Z',
  },
]

/**
 * Rows of {@link mockJsonSchemaAR1}, made against two versions of its template, which label the
 * same public answer differently.
 */
export const mockSchemaPublicSubmissionInfo: PublicSubmissionInfo[] = [
  {
    templateRef: {
      templateId: mockGenomicsTemplateV2.id!,
      templateVersionNumber: mockGenomicsTemplateV2.versionNumber!,
    },
    publicValues: {
      intendedDataUse:
        'Train a variant-calling model on the cohort.\nResults will be published openly.',
    },
    submittedBy: MOCK_USER_ID_3.toString(),
    modifiedOn: '2026-11-02T17:12:00.000Z',
  },
  {
    templateRef: {
      templateId: mockGenomicsTemplate.id!,
      templateVersionNumber: mockGenomicsTemplate.versionNumber!,
    },
    publicValues: {
      intendedDataUse: 'Compare allele frequencies across populations.',
    },
    submittedBy: MOCK_USER_ID.toString(),
    modifiedOn: '2026-10-21T09:30:00.000Z',
  },
]

/** Public submission info rows keyed by access requirement ID. */
export const mockPublicSubmissionInfoByAccessRequirementId: Record<
  string,
  PublicSubmissionInfo[]
> = {
  [String(mockManagedACTAccessRequirement.id)]: mockManagedPublicSubmissionInfo,
  [String(mockJsonSchemaAR1.id)]: mockSchemaPublicSubmissionInfo,
  // A template whose answers are all private still lists who was approved
  [String(mockJsonSchemaAR2.id)]: [
    {
      templateRef: { templateId: 'template-2', templateVersionNumber: 1 },
      publicValues: {},
      submittedBy: MOCK_USER_ID_2.toString(),
      modifiedOn: '2026-11-20T12:00:00.000Z',
    },
  ],
}
