import { mockUserBundle } from '@/mocks/user/mock_user_profile'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { USER_BUNDLE } from '@/utils/APIConstants'
import { logRouterError } from '@/utils/functions/clientLog'
import { BackendDestinationEnum, getEndpoint } from '@/utils/functions'
import { act, render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { ReactElement } from 'react'
import { SynapseErrorType } from '@/components/error/ErrorPage'
import CreateProjectModal from './CreateProjectModal'
import CuratorDashboard from './CuratorDashboard'
import ErrorPage from './ErrorPage'
import GridPage from './GridPage'
import MetadataTasksPage from './MetadataTasksPage'
import ReviewerDashboard from './ReviewerDashboard'
import SynapseFooter from './SynapseFooter'
import SynapseHomepageV2 from './SynapseHomepageV2'
import SynapseNavDrawer from './SynapseNavDrawer'
import SynapsePlansPage from './SynapsePlansPage'
import SynapseSearchPage from './SynapseSearchPage'
import UserAccessRequestHistoryPlace from './UserAccessRequestHistoryPlace'

vi.mock('@/utils/functions/clientLog', async importOriginal => ({
  ...(await importOriginal<typeof import('@/utils/functions/clientLog')>()),
  logRouterError: vi.fn(),
}))

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

// Every component SWC renders that uses react-router, at a URL SWC shows it at. GwtRouter is a
// declarative router, where data-router APIs (useBlocker, ScrollRestoration, useMatches, loaders) throw, and
// react-router hooks throw outside any router.
const features: [string, () => ReactElement, string][] = [
  ['CuratorDashboard', () => <CuratorDashboard />, '/CuratorDashboard:0'],
  ['GridPage', () => <GridPage />, '/Grid:default?sessionId=abc'],
  [
    'MetadataTasksPage',
    () => <MetadataTasksPage projectId="syn123" />,
    '/Synapse:syn123/metadata',
  ],
  [
    'ReviewerDashboard',
    () => <ReviewerDashboard />,
    '/DataAccessManagement:default',
  ],
  [
    'ReviewerDashboard',
    () => <ReviewerDashboard />,
    '/DataAccessManagement:default/FormTemplates/new',
  ],
  ['SynapseSearchPage', () => <SynapseSearchPage />, '/SearchV2:default'],
  [
    'UserAccessRequestHistoryPlace',
    () => <UserAccessRequestHistoryPlace />,
    '/RequestHistory:default',
  ],
  // Components outside a feature, whose links go to other GWT places.
  [
    'CreateProjectModal',
    () => <CreateProjectModal isShowingModal onClose={() => {}} />,
    '/Profile:123/projects',
  ],
  [
    'ErrorPage',
    () => <ErrorPage type={SynapseErrorType.ACCESS_DENIED} />,
    '/Synapse:syn123',
  ],
  [
    'SynapseFooter',
    () => (
      <SynapseFooter
        portalVersion="1"
        srcVersion="2"
        repoVersion="3"
        onExperimentalFeaturesSaved={() => {}}
      />
    ),
    '/Home:x',
  ],
  ['SynapseHomepageV2', () => <SynapseHomepageV2 />, '/Home:x'],
  ['SynapseNavDrawer', () => <SynapseNavDrawer />, '/Home:x'],
  ['SynapsePlansPage', () => <SynapsePlansPage />, '/Plans:0'],
]

describe.each(features)('%s in GwtRouter', (_name, renderFeature, path) => {
  beforeEach(() => {
    vi.mocked(logRouterError).mockClear()
  })

  it(`renders at ${path} without a router error`, async () => {
    // Only the first render matters here, not the data the feature loads. An ACT member sees every dashboard page.
    server.use(
      http.get(`${REPO_ENDPOINT}${USER_BUNDLE}`, () =>
        HttpResponse.json({ ...mockUserBundle, isACTMember: true }),
      ),
      http.all('*', () => HttpResponse.json({}, { status: 404 })),
    )
    window.history.replaceState(null, '', path)
    const { baseElement } = render(renderFeature(), {
      wrapper: createWrapper(),
    })
    await act(async () => {})

    // A dialog renders outside the container, in another child of the body.
    const isRendered = Array.from(baseElement.children).some(child =>
      child.hasChildNodes(),
    )
    expect(isRendered).toBe(true)
    expect(screen.queryByText('Something went wrong')).not.toBeInTheDocument()
    expect(logRouterError).not.toHaveBeenCalled()
  })
})
