import {
  mockJsonSchemaAR1,
  mockJsonSchemaAR1WikiPage,
  mockJsonSchemaAR1WikiPageKey,
} from '@/mocks/accessRequirement/mockJsonSchemaAccessRequirements'
import { mockAccessRequirementsByType } from '@/mocks/governance/mockAccessRequirementsByType'
import { getAllAccessRequirementHandlers } from '@/mocks/msw/handlers/accessRequirementHandlers'
import { getActMemberStorybookHandlers } from '@/mocks/msw/handlers/governanceHandlers'
import { getAllWikiHandlers } from '@/mocks/msw/handlers/wikiHandlers'
import {
  ACCESS_REQUIREMENT_STATUS,
  ACCESS_REQUIREMENT_WIKI_PAGE_KEY,
  WIKI_PAGE_ID,
} from '@/utils/APIConstants'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { AccessRequirementStatus } from '@sage-bionetworks/synapse-client'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import AccessRequirementCard, {
  AccessRequirementCardProps,
} from './AccessRequirementCard'

const ACT_MEMBER_HANDLERS = getActMemberStorybookHandlers(MOCK_REPO_ORIGIN)

const meta = {
  title: 'Governance/AccessRequirementCard',
  component: AccessRequirementCard,
  parameters: {
    stack: 'mock',
    withRouter: true,
    msw: { handlers: ACT_MEMBER_HANDLERS },
  },
  args: {
    isAuthenticated: true,
    accessRequirement:
      mockAccessRequirementsByType[
        'org.sagebionetworks.repo.model.ManagedACTAccessRequirement'
      ],
  },
} satisfies Meta<AccessRequirementCardProps & { isAuthenticated: boolean }>
export default meta
type Story = StoryObj<typeof meta>

export const ManagedForAct: Story = {}

export const ManagedForUser: Story = {
  parameters: {
    msw: { handlers: getActMemberStorybookHandlers(MOCK_REPO_ORIGIN, false) },
  },
}

export const ManagedWithoutReviewRequests: Story = {
  args: { hideReviewRequests: true },
}

// The JSON schema requirement is not one of the default mocks, so its status, wiki key and wiki are served here
const JSON_SCHEMA_AR_ID = String(mockJsonSchemaAR1.id)
const unmetJsonSchemaStatus: AccessRequirementStatus = {
  accessRequirementId: JSON_SCHEMA_AR_ID,
  concreteType:
    'org.sagebionetworks.repo.model.dataaccess.ManagedACTAccessRequirementStatus',
  isApproved: false,
}

export const JsonSchemaForAct: Story = {
  args: {
    accessRequirement:
      mockAccessRequirementsByType[
        'org.sagebionetworks.repo.model.JsonSchemaAccessRequirement'
      ],
  },
  parameters: {
    msw: {
      handlers: {
        // The wiki group serves every `/:ownerObjectType/:id/wikikey`, so the requirement's wiki key belongs here
        wiki: [
          http.get(
            `${MOCK_REPO_ORIGIN}${ACCESS_REQUIREMENT_WIKI_PAGE_KEY(JSON_SCHEMA_AR_ID)}`,
            () => HttpResponse.json(mockJsonSchemaAR1WikiPageKey),
          ),
          http.get(
            `${MOCK_REPO_ORIGIN}${WIKI_PAGE_ID(
              mockJsonSchemaAR1WikiPageKey.ownerObjectType,
              mockJsonSchemaAR1WikiPageKey.ownerObjectId,
              mockJsonSchemaAR1WikiPageKey.wikiPageId,
            )}`,
            () => HttpResponse.json(mockJsonSchemaAR1WikiPage),
          ),
          ...getAllWikiHandlers(MOCK_REPO_ORIGIN),
        ],
        accessRequirement: [
          http.get(
            `${MOCK_REPO_ORIGIN}${ACCESS_REQUIREMENT_STATUS(JSON_SCHEMA_AR_ID)}`,
            () => HttpResponse.json(unmetJsonSchemaStatus),
          ),
          ...getAllAccessRequirementHandlers(MOCK_REPO_ORIGIN),
        ],
      },
    },
  },
}

export const LegacyActForAct: Story = {
  args: {
    accessRequirement:
      mockAccessRequirementsByType[
        'org.sagebionetworks.repo.model.ACTAccessRequirement'
      ],
  },
}

export const TermsOfUseForAct: Story = {
  args: {
    accessRequirement:
      mockAccessRequirementsByType[
        'org.sagebionetworks.repo.model.TermsOfUseAccessRequirement'
      ],
  },
}

export const SelfSignForAct: Story = {
  args: {
    accessRequirement:
      mockAccessRequirementsByType[
        'org.sagebionetworks.repo.model.SelfSignAccessRequirement'
      ],
  },
}

export const LockForAct: Story = {
  args: {
    accessRequirement:
      mockAccessRequirementsByType[
        'org.sagebionetworks.repo.model.LockAccessRequirement'
      ],
  },
}

export const UnsupportedType: Story = {
  args: {
    accessRequirement:
      mockAccessRequirementsByType[
        'org.sagebionetworks.repo.model.PostMessageContentAccessRequirement'
      ],
  },
}
