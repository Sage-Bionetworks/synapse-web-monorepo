import { mockAdministratorEvaluationPermissions } from '@/mocks/entity/mockEvaluationQueue'
import {
  getEvaluationHandlers,
  getUserEvaluationPermissionsHandler,
} from '@/mocks/msw/handlers/evaluationHandlers'
import { getRealmHandlers } from '@/mocks/msw/handlers/realmHandlers'
import { getUserProfileHandlers } from '@/mocks/msw/handlers/userProfileHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { HttpHandler } from 'msw'
import { fn } from 'storybook/test'
import { EvaluationAclEditorDialog } from './EvaluationAclEditorDialog'

const handlers: Record<string, HttpHandler[]> = {
  user: getUserProfileHandlers(MOCK_REPO_ORIGIN),
  realm: getRealmHandlers(MOCK_REPO_ORIGIN),
  evaluation: getEvaluationHandlers(MOCK_REPO_ORIGIN),
}

const meta = {
  title: 'Synapse/Challenge/EvaluationAclEditorDialog',
  component: EvaluationAclEditorDialog,
  args: {
    open: true,
    evaluation: { id: '9614690', name: 'Sample Evaluation Queue' },
    onClose: fn(),
    onSaved: fn(),
  },
  parameters: { stack: 'mock', msw: { handlers } },
} satisfies Meta<typeof EvaluationAclEditorDialog>
export default meta
type Story = StoryObj<typeof meta>

export const Administrator: Story = {}

export const ReadOnly: Story = {
  parameters: {
    msw: {
      handlers: {
        ...handlers,
        evaluation: [
          getUserEvaluationPermissionsHandler(MOCK_REPO_ORIGIN, {
            ...mockAdministratorEvaluationPermissions,
            canChangePermissions: false,
          }),
          ...getEvaluationHandlers(MOCK_REPO_ORIGIN),
        ],
      },
    },
  },
}
