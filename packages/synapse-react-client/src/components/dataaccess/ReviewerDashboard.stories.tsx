import { getFeatureFlagsOverride } from '@/mocks/msw/handlers/featureFlagHandlers'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import { MOCK_PORTAL_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { useMemo } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { reviewerDashboardRoutes } from './ReviewerDashboard'
import {
  NEW_TASK_EXECUTOR_PATH,
  TASK_EXECUTORS_PATH,
} from './TaskExecutorTable'

function ReviewerDashboard(props: { initialPath: string }) {
  const { initialPath } = props
  const router = useMemo(
    () =>
      createMemoryRouter(reviewerDashboardRoutes, {
        initialEntries: [initialPath],
      }),
    [initialPath],
  )
  return <RouterProvider router={router} />
}

const meta = {
  title: 'Governance/ReviewerDashboard',
  component: ReviewerDashboard,
  args: { initialPath: '/' },
  parameters: {
    requireLogin: true,
  },
} satisfies Meta<typeof ReviewerDashboard>
export default meta
type Story = StoryObj<typeof meta>

export const Demo: Story = {}

// On the mock stack; another stack needs the flag set as the README's local mode describes
const taskExecutorsParameters = {
  msw: {
    handlers: {
      featureFlags: [
        getFeatureFlagsOverride({
          portalOrigin: MOCK_PORTAL_ORIGIN,
          overrides: { [FeatureFlagEnum.CURATION_TASK_EXECUTORS]: true },
        }),
      ],
    },
  },
}

/** The ACT executor registry, on the stack chosen in the toolbar (e.g. `&globals=stack:local`). */
export const TaskExecutors: Story = {
  args: { initialPath: TASK_EXECUTORS_PATH },
  parameters: taskExecutorsParameters,
}

export const RegisterTaskExecutor: Story = {
  args: { initialPath: NEW_TASK_EXECUTOR_PATH },
  parameters: taskExecutorsParameters,
}
