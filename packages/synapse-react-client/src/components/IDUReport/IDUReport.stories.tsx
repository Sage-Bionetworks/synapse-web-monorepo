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
  mockClinicalSchema,
  mockGenomicsSchema,
} from '@/mocks/accessRequirement/mockJsonSchemas'
import { mockGenomicsTemplateV2 } from '@/mocks/dataaccess/mockPublicSubmissionInfo'
import { getFormTemplateVersionHandlers } from '@/mocks/msw/handlers/formTemplateHandlers'
import { getPublicSubmissionInfoHandlers } from '@/mocks/msw/handlers/publicSubmissionInfoHandlers'
import { getRegisteredSchemaHandlers } from '@/mocks/msw/handlers/schemaHandlers'
import { getUserProfileHandlers } from '@/mocks/msw/handlers/userProfileHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { JSONSchema7 } from 'json-schema'
import IDUReport from './IDUReport'

const meta = {
  title: 'Governance/IDUReport',
  component: IDUReport,
  parameters: {
    stack: 'mock',
    msw: {
      handlers: [
        ...getUserProfileHandlers(MOCK_REPO_ORIGIN),
        // Every row on one page, so the whole report renders without scrolling
        ...getPublicSubmissionInfoHandlers(MOCK_REPO_ORIGIN, undefined, 50),
        ...getFormTemplateVersionHandlers(MOCK_REPO_ORIGIN, [
          mockGenomicsTemplate,
          mockGenomicsTemplateV2,
          mockClinicalTemplate,
        ]),
        ...getRegisteredSchemaHandlers(MOCK_REPO_ORIGIN, [
          mockGenomicsSchema as JSONSchema7,
          mockClinicalSchema as JSONSchema7,
        ]),
      ],
    },
  },
} satisfies Meta<typeof IDUReport>
export default meta
type Story = StoryObj<typeof meta>

export const ManagedACTAccessRequirement: Story = {
  args: { accessRequirementId: String(mockManagedACTAccessRequirement.id) },
}

/** Rows submitted against two versions of the template, each labelled by its own version. */
export const JsonSchemaAccessRequirement: Story = {
  args: { accessRequirementId: String(mockJsonSchemaAR1.id) },
}

export const JsonSchemaAccessRequirementWithNoPublicAnswers: Story = {
  args: { accessRequirementId: String(mockJsonSchemaAR2.id) },
}
