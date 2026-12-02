import { getFeatureFlagsOverride } from '@/mocks/msw/handlers/featureFlagHandlers'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import { server } from '@/mocks/msw/server'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { USER_BUNDLE } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { UserBundle } from '@sage-bionetworks/synapse-types'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createTestRouter } from '@/testutils/RouterTestUtils'
import { RouterProvider } from 'react-router'
import { reviewerDashboardRoutes } from './ReviewerDashboard'

const AR_DASHBOARD_TEST_ID = 'AccessRequirementDashboardTestId'
const SUBMISSION_DASHBOARD_TEST_ID = 'SubmissionDashboardTestId'
const HISTORY_DASHBOARD_TEST_ID = 'HistoryDashboardTestId'
const FORM_TEMPLATE_TABLE_TEST_ID = 'FormTemplateTableTestId'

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

// By default, ensure the user has permission to see all tabs before trying to render them
function renderComponent(
  isACTMember: boolean = true,
  isARReviewer: boolean = true,
  isFormTemplatesEnabled: boolean = true,
) {
  server.use(
    getFeatureFlagsOverride({
      portalOrigin: getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT),
      overrides: {
        [FeatureFlagEnum.ACT_DASHBOARD_FORM_TEMPLATES]: isFormTemplatesEnabled,
      },
    }),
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
    <RouterProvider router={createTestRouter(reviewerDashboardRoutes)} />,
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

    await screen.findByRole('tablist')
    const tabs = screen.getAllByRole('tab')
    expect(tabs).toHaveLength(5)

    screen.getByRole('tab', { name: 'Access Requirements' })
    screen.getByRole('tab', { name: 'eDUC Templates' })
    screen.getByRole('tab', { name: 'Form Templates' })
    screen.getByRole('tab', { name: 'Submissions' })
    screen.getByRole('tab', { name: 'User Access History' })
  })

  it('ACT cannot see the Form Templates tab when the feature flag is disabled', async () => {
    renderComponent(true, true, false)

    await screen.findByRole('tab', { name: 'Access Requirements' })
    expect(
      screen.queryByRole('tab', { name: 'Form Templates' }),
    ).not.toBeInTheDocument()
  })

  it('Non-ACT reviewer cannot see the Form Templates tab even when the feature flag is enabled', async () => {
    renderComponent(false, true, true)

    await screen.findByRole('tab', { name: 'Submissions' })
    expect(
      screen.queryByRole('tab', { name: 'Form Templates' }),
    ).not.toBeInTheDocument()
  })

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
