import { mockUserBundle } from '@/mocks/user/mock_user_profile'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { USER_BUNDLE } from '@/utils/APIConstants'
import { logRouterError } from '@/utils/functions/clientLog'
import { BackendDestinationEnum, getEndpoint } from '@/utils/functions'
import { act, render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { ComponentType } from 'react'
import CuratorDashboard from './CuratorDashboard'
import EntityPageActionMenu from './EntityPageActionMenu'
import GridPage from './GridPage'
import MetadataTasksPage from './MetadataTasksPage'
import ReviewerDashboard from './ReviewerDashboard'
import SynapseSearchPage from './SynapseSearchPage'
import UserAccessRequestHistoryPlace from './UserAccessRequestHistoryPlace'

vi.mock('@/utils/functions/clientLog', async importOriginal => ({
  ...(await importOriginal<typeof import('@/utils/functions/clientLog')>()),
  logRouterError: vi.fn(),
}))

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

// Every component SWC renders that reads the URL with react-router, at a URL SWC shows it at. GwtRouter is a
// declarative router, where data-router APIs (useBlocker, ScrollRestoration, useMatches, loaders) throw, and
// react-router hooks throw outside any router.
const features: [string, ComponentType<{ projectId: string }>, string][] = [
  ['CuratorDashboard', CuratorDashboard, '/CuratorDashboard:0'],
  [
    'EntityPageActionMenu',
    ({ projectId }) => (
      <EntityPageActionMenu
        entityId={projectId}
        area="files"
        host={{ getWikiPagePath: () => `/Synapse:${projectId}/wiki/` }}
      />
    ),
    '/Synapse:syn123/files/',
  ],
  ['GridPage', GridPage, '/Grid:default?sessionId=abc'],
  ['MetadataTasksPage', MetadataTasksPage, '/Synapse:syn123/metadata'],
  ['ReviewerDashboard', ReviewerDashboard, '/DataAccessManagement:default'],
  [
    'ReviewerDashboard',
    ReviewerDashboard,
    '/DataAccessManagement:default/FormTemplates/new',
  ],
  ['SynapseSearchPage', SynapseSearchPage, '/SearchV2:default'],
  [
    'UserAccessRequestHistoryPlace',
    UserAccessRequestHistoryPlace,
    '/RequestHistory:default',
  ],
]

describe.each(features)('%s in GwtRouter at %s', (_name, Feature, path) => {
  beforeEach(() => {
    vi.mocked(logRouterError).mockClear()
  })

  it('renders the page without a router error', async () => {
    // Only the first render matters here, not the data the feature loads. An ACT member sees every dashboard page.
    server.use(
      http.get(`${REPO_ENDPOINT}${USER_BUNDLE}`, () =>
        HttpResponse.json({ ...mockUserBundle, isACTMember: true }),
      ),
      http.all('*', () => HttpResponse.json({}, { status: 404 })),
    )
    window.history.replaceState(null, '', path)
    const { container } = render(<Feature projectId="syn123" />, {
      wrapper: createWrapper(),
    })
    await act(async () => {})

    expect(container).not.toBeEmptyDOMElement()
    expect(screen.queryByText('Something went wrong')).not.toBeInTheDocument()
    expect(logRouterError).not.toHaveBeenCalled()
  })
})
