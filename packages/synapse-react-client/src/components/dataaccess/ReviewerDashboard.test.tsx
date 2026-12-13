import { getTaskRunPath } from '@/features/entity/metadata-task/runs/taskRunPaths'
import { TASK_RUN_QUEUE_PATH } from '@/features/entity/metadata-task/runs/TaskRunQueue'
import { getFeatureFlagsOverride } from '@/mocks/msw/handlers/featureFlagHandlers'
import { server } from '@/mocks/msw/server'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { USER_BUNDLE } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import { UserBundle } from '@sage-bionetworks/synapse-types'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import {
  GOVERNANCE_GATES_LINK_LABEL,
  RAPID_GOVERNANCE_GATES_URL,
  reviewerDashboardRoutes,
} from './ReviewerDashboard'
import {
  getTaskExecutorExchangePolicyPath,
  getTaskExecutorPath,
  NEW_TASK_EXECUTOR_PATH,
  TASK_EXECUTORS_PATH,
} from './TaskExecutorTable'

const AR_DASHBOARD_TEST_ID = 'AccessRequirementDashboardTestId'
const SUBMISSION_DASHBOARD_TEST_ID = 'SubmissionDashboardTestId'
const HISTORY_DASHBOARD_TEST_ID = 'HistoryDashboardTestId'
const FORM_TEMPLATE_TABLE_TEST_ID = 'FormTemplateTableTestId'
const TASK_EXECUTOR_TABLE_TEST_ID = 'TaskExecutorTableTestId'
const TASK_RUN_QUEUE_TEST_ID = 'TaskRunQueueTestId'
const TASK_RUN_DETAIL_TEST_ID = 'TaskRunDetailTestId'
const EXCHANGE_POLICY_TEST_ID = 'ExchangePolicyTestId'

// The dashboard's route table is built when its module loads, so its pages are replaced with vi.mock, not spies.
vi.mock(import('./AccessRequirementDashboard'), async importOriginal => ({
  ...(await importOriginal()),
  AccessRequirementDashboard: () => <div data-testid={AR_DASHBOARD_TEST_ID} />,
}))
vi.mock(import('./AccessSubmissionDashboard'), async importOriginal => ({
  ...(await importOriginal()),
  DataAccessSubmissionDashboard: () => (
    <div data-testid={SUBMISSION_DASHBOARD_TEST_ID} />
  ),
}))
vi.mock(import('./AccessHistoryDashboard'), async importOriginal => ({
  ...(await importOriginal()),
  UserHistoryDashboard: () => <div data-testid={HISTORY_DASHBOARD_TEST_ID} />,
}))
vi.mock(import('./FormTemplateTable'), async importOriginal => ({
  ...(await importOriginal()),
  FormTemplateTable: () => <div data-testid={FORM_TEMPLATE_TABLE_TEST_ID} />,
}))
vi.mock(import('./TaskExecutorTable'), async importOriginal => ({
  ...(await importOriginal()),
  TaskExecutorTable: () => <div data-testid={TASK_EXECUTOR_TABLE_TEST_ID} />,
}))
vi.mock(import('./TaskExecutorExchangePolicy'), async importOriginal => ({
  ...(await importOriginal()),
  TaskExecutorExchangePolicyRoute: () => (
    <div data-testid={EXCHANGE_POLICY_TEST_ID} />
  ),
}))
vi.mock(
  import('@/features/entity/metadata-task/runs/TaskRunQueue'),
  async importOriginal => ({
    ...(await importOriginal()),
    TaskRunQueue: () => <div data-testid={TASK_RUN_QUEUE_TEST_ID} />,
  }),
)
vi.mock(
  import('@/features/entity/metadata-task/runs/TaskRunDetail'),
  async importOriginal => ({
    ...(await importOriginal()),
    default: () => <div data-testid={TASK_RUN_DETAIL_TEST_ID} />,
  }),
)

// By default, ensure the user has permission to see all tabs before trying to render them
function renderComponent(
  isACTMember: boolean = true,
  isARReviewer: boolean = true,
  { showTaskExecutors = true, initialPath = '/' } = {},
) {
  server.use(
    getFeatureFlagsOverride({
      portalOrigin: getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT),
      overrides: {
        [FeatureFlagEnum.CURATION_TASK_EXECUTORS]: showTaskExecutors,
      },
    }),
  )
  server.use(
    http.get(
      `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${USER_BUNDLE}`,
      () => {
        const response: UserBundle = {
          userId: MOCK_USER_ID.toString(),
          isACTMember: isACTMember,
          isARReviewer: isARReviewer,
        }
        return HttpResponse.json(response, { status: 200 })
      },
    ),
  )

  return render(
    <RouterProvider
      router={createMemoryRouter(reviewerDashboardRoutes, {
        initialEntries: [initialPath],
      })}
    />,
    {
      wrapper: createWrapper(),
    },
  )
}

describe('ReviewerDashboard tests', () => {
  describe('Tabs render the correct content', () => {
    it('Renders the AR Dashboard', async () => {
      renderComponent()

      const arTab = await screen.findByRole('tab', {
        name: 'Access Requirements',
      })

      await userEvent.click(arTab)

      await screen.findByTestId(AR_DASHBOARD_TEST_ID)
    })

    it('Renders the Form Templates list', async () => {
      renderComponent()

      await userEvent.click(
        await screen.findByRole('tab', { name: 'Form Templates' }),
      )

      await screen.findByTestId(FORM_TEMPLATE_TABLE_TEST_ID)
    })

    it('Renders the Task Executors list', async () => {
      renderComponent()

      await userEvent.click(
        await screen.findByRole('tab', { name: 'Task Executors' }),
      )

      await screen.findByTestId(TASK_EXECUTOR_TABLE_TEST_ID)
    })

    it('Renders the Task Runs list', async () => {
      renderComponent()

      await userEvent.click(
        await screen.findByRole('tab', { name: 'Task Runs' }),
      )

      await screen.findByTestId(TASK_RUN_QUEUE_TEST_ID)
    })

    it("Renders an OAuth client's exchange policy at its path", async () => {
      renderComponent(true, false, {
        initialPath: getTaskExecutorExchangePolicyPath('1001'),
      })

      await screen.findByTestId(EXCHANGE_POLICY_TEST_ID)
    })

    it('Renders a run opened from the Task Runs list', async () => {
      renderComponent(true, false, { initialPath: getTaskRunPath(1, 2) })

      await screen.findByTestId(TASK_RUN_DETAIL_TEST_ID)
    })

    it('Renders the Submission Dashboard', async () => {
      renderComponent()

      const submissionsTab = await screen.findByRole('tab', {
        name: 'Submissions',
      })

      await userEvent.click(submissionsTab)

      await screen.findByTestId(SUBMISSION_DASHBOARD_TEST_ID)
    })

    it('Renders the User Access History Dashboard', async () => {
      renderComponent()

      const tab = await screen.findByRole('tab', {
        name: 'User Access History',
      })

      await userEvent.click(tab)

      await screen.findByTestId(HISTORY_DASHBOARD_TEST_ID)
    })
  })

  it('Unauthorized user cannot see any tabs', async () => {
    renderComponent(false, false)

    await screen.findByRole('tablist')
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
  })

  it('ACT can see all tabs', async () => {
    renderComponent(true, false)

    await screen.findByRole('tab', { name: 'Task Executors' })
    const tabs = screen.getAllByRole('tab')
    expect(tabs).toHaveLength(7)

    screen.getByRole('tab', { name: 'Access Requirements' })
    screen.getByRole('tab', { name: 'eDUC Templates' })
    screen.getByRole('tab', { name: 'Form Templates' })
    screen.getByRole('tab', { name: 'Task Executors' })
    screen.getByRole('tab', { name: 'Task Runs' })
    screen.getByRole('tab', { name: 'Submissions' })
    screen.getByRole('tab', { name: 'User Access History' })
  })

  it("links ACT to the RAPID intake's governance gates", async () => {
    renderComponent(true, false)

    const link = await screen.findByRole('link', {
      name: GOVERNANCE_GATES_LINK_LABEL,
    })
    expect(link).toHaveAttribute('href', RAPID_GOVERNANCE_GATES_URL)
    expect(link).toHaveAttribute('target', '_blank')
  })

  it('Non-ACT reviewer cannot see the Form Templates, Task Executors or Task Runs tabs, or the governance gates', async () => {
    renderComponent(false, true)

    await screen.findByRole('tab', { name: 'Submissions' })
    for (const name of ['Form Templates', 'Task Executors', 'Task Runs']) {
      expect(screen.queryByRole('tab', { name })).not.toBeInTheDocument()
    }
    expect(
      screen.queryByRole('link', { name: GOVERNANCE_GATES_LINK_LABEL }),
    ).not.toBeInTheDocument()
  })

  it('ACT cannot see the Task Executors or Task Runs tabs, or the governance gates, while CURATION_TASK_EXECUTORS is off', async () => {
    renderComponent(true, false, { showTaskExecutors: false })

    await screen.findByRole('tab', { name: 'Form Templates' })
    for (const name of ['Task Executors', 'Task Runs']) {
      expect(screen.queryByRole('tab', { name })).not.toBeInTheDocument()
    }
    expect(
      screen.queryByRole('link', { name: GOVERNANCE_GATES_LINK_LABEL }),
    ).not.toBeInTheDocument()
  })

  it('ACT opens the Task Executors list at its path', async () => {
    renderComponent(true, false, { initialPath: TASK_EXECUTORS_PATH })

    await screen.findByTestId(TASK_EXECUTOR_TABLE_TEST_ID)
  })

  const blockedUsers = [
    ['a non-ACT reviewer', false, true],
    ['ACT while CURATION_TASK_EXECUTORS is off', true, false],
  ] as const
  const taskExecutorPaths = [
    TASK_EXECUTORS_PATH,
    NEW_TASK_EXECUTOR_PATH,
    getTaskExecutorPath('rapid-intake'),
    getTaskExecutorExchangePolicyPath('1001'),
    TASK_RUN_QUEUE_PATH,
    getTaskRunPath(1, 2),
  ]
  it.each(
    blockedUsers.flatMap(user =>
      taskExecutorPaths.map(path => [...user, path] as const),
    ),
  )(
    'shows %s no Task Executors or Task Runs page at %s',
    async (_, isACTMember, showTaskExecutors, initialPath) => {
      renderComponent(isACTMember, true, { showTaskExecutors, initialPath })

      await screen.findByRole('tab', { name: 'Submissions' })
      for (const testId of [
        TASK_EXECUTOR_TABLE_TEST_ID,
        TASK_RUN_QUEUE_TEST_ID,
        TASK_RUN_DETAIL_TEST_ID,
        EXCHANGE_POLICY_TEST_ID,
      ]) {
        expect(screen.queryByTestId(testId)).not.toBeInTheDocument()
      }
      expect(
        screen.queryByRole('heading', { name: /Task Executor/ }),
      ).not.toBeInTheDocument()
    },
  )

  it('AR Reviewer can see Submissions and User Access History tabs', async () => {
    renderComponent(false, true)

    await screen.findByRole('tablist')
    const tabs = screen.getAllByRole('tab')
    expect(tabs).toHaveLength(2)

    expect(
      screen.queryByRole('tab', { name: 'Access Requirements' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('tab', { name: 'Form Templates' }),
    ).not.toBeInTheDocument()
    screen.getByRole('tab', { name: 'Submissions' })
    screen.getByRole('tab', { name: 'User Access History' })
  })

  it('Renders the OrientationBanner for non-ACT reviewers on the Submissions Dashboard', async () => {
    renderComponent(false, true)

    const submissionsTab = await screen.findByRole('tab', {
      name: 'Submissions',
    })

    await userEvent.click(submissionsTab)

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent(
      'Getting Started With Data Access Management',
    )
  })

  it('Does not render the OrientationBanner for ACT reviewers on the Submissions Dashboard', async () => {
    renderComponent(true, true)

    const submissionsTab = await screen.findByRole('tab', {
      name: 'Submissions',
    })

    await userEvent.click(submissionsTab)

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
