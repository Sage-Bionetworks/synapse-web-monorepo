import { createMockNextTaskExecutorRegistration } from '@/mocks/curation/mockCurationTask'
import { getOAuthClientExchangePolicyHandlers } from '@/mocks/msw/handlers/curationTaskHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import { fn } from 'storybook/test'
import {
  TaskExecutorExchangePolicy,
  TaskExecutorExchangePolicyProps,
} from './TaskExecutorExchangePolicy'

const POLICY_URL = `${MOCK_REPO_ORIGIN}/auth/v1/oauth2/client/:id/exchangePolicy`

/** Pass `&args=clientId:<id>` with `&globals=stack:local` as an ACT member to edit a real client's policy. */
const meta: Meta<
  TaskExecutorExchangePolicyProps & { isAuthenticated: boolean }
> = {
  title: 'Governance/Task Executor Exchange Policy',
  component: TaskExecutorExchangePolicy,
  args: {
    isAuthenticated: true,
    clientId: '1001',
    onSaved: fn(),
    onCancel: fn(),
  },
  argTypes: { clientId: { control: 'text' } },
  parameters: {
    stack: 'mock',
    msw: {
      handlers: {
        exchangePolicy: getOAuthClientExchangePolicyHandlers({
          backendOrigin: MOCK_REPO_ORIGIN,
        }),
      },
    },
  },
}
export default meta
type Story = StoryObj<typeof meta>

export const EditPolicy: Story = {}

/** The next task's executor's client has no policy, so its runs need attention until ACT creates one. */
export const NoPolicy: Story = {
  args: { clientId: createMockNextTaskExecutorRegistration().oauthClientId },
}

/** Edit and save: someone else changed the policy meanwhile, so the server refuses its old etag. */
export const ChangedMeanwhile: Story = {
  parameters: {
    msw: {
      handlers: {
        exchangePolicy: [
          http.put(POLICY_URL, () =>
            HttpResponse.json(
              { reason: 'The policy was changed since it was read.' },
              { status: 409 },
            ),
          ),
          ...getOAuthClientExchangePolicyHandlers({
            backendOrigin: MOCK_REPO_ORIGIN,
          }),
        ],
      },
    },
  },
}
