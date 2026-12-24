import { mockFolderEntityHeaders } from '@/mocks/entity/mockEntity'
import { mockNamedEvaluationQueues } from '@/mocks/entity/mockEvaluationQueue'
import { getEntityHeadersHandler } from '@/mocks/msw/handlers/entityHandlers'
import { getEvaluationsHandler } from '@/mocks/msw/handlers/evaluationHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { ENTITY_HEADERS, EVALUATION } from '@/utils/APIConstants'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpHandler, HttpResponse } from 'msw'
import { fn } from 'storybook/test'
import ViewScopePanel from './ViewScopePanel'

const handlers: Record<string, HttpHandler[]> = {
  entityHeaders: [
    getEntityHeadersHandler(MOCK_REPO_ORIGIN, mockFolderEntityHeaders),
  ],
  evaluations: [
    getEvaluationsHandler(MOCK_REPO_ORIGIN, mockNamedEvaluationQueues),
  ],
}

const forbidden = () =>
  HttpResponse.json(
    { reason: 'You are not allowed to see this scope.' },
    { status: 403 },
  )

const meta = {
  title: 'Synapse/Entity/Tables/ViewScopePanel',
  component: ViewScopePanel,
  parameters: {
    stack: 'mock',
    withRouter: true,
    msw: { handlers },
  },
  args: {
    entityType: EntityType.entityview,
    scopeIds: mockFolderEntityHeaders.map(header => header.id),
    canEdit: true,
    onEditScope: fn(),
    onClose: fn(),
  },
} satisfies Meta<typeof ViewScopePanel>
export default meta
type Story = StoryObj<typeof meta>

export const EntityViewScope: Story = {}

export const EmptyEntityViewScope: Story = {
  args: { scopeIds: [] },
}

export const ReadOnly: Story = {
  args: { canEdit: false },
}

export const EntityViewScopeError: Story = {
  parameters: {
    msw: {
      handlers: {
        ...handlers,
        entityHeaders: [
          http.post(`${MOCK_REPO_ORIGIN}${ENTITY_HEADERS}`, forbidden),
        ],
      },
    },
  },
}

export const SubmissionViewScope: Story = {
  args: {
    entityType: EntityType.submissionview,
    scopeIds: mockNamedEvaluationQueues.map(evaluation => evaluation.id!),
  },
}

export const SubmissionViewScopeError: Story = {
  args: SubmissionViewScope.args,
  parameters: {
    msw: {
      handlers: {
        ...handlers,
        evaluations: [http.get(`${MOCK_REPO_ORIGIN}${EVALUATION}`, forbidden)],
      },
    },
  },
}
