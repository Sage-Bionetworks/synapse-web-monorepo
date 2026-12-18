import { QueryClient } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import { SHOW_ALL_THREADS_TEXT } from 'synapse-react-client/components/Forum/DiscussionForum'
import { MOCK_APPLICATION_SESSION_CONTEXT } from 'synapse-react-client/mocks/applicationSessionContext/MockApplicationSessionContext'
import {
  MOCK_FORUM_ID,
  mockDiscussionThreadBundle,
} from 'synapse-react-client/mocks/discussion/mock_discussion'
import { server } from 'synapse-react-client/mocks/msw/server'
import { MOCK_CONTEXT_VALUE } from 'synapse-react-client/mocks/MockSynapseContext'
import FullContextProvider, {
  defaultQueryClientConfig,
} from 'synapse-react-client/utils/context/FullContextProvider'
import {
  BackendDestinationEnum,
  getEndpoint,
} from 'synapse-react-client/utils/functions/getEndpoint'
import { SYNAPSE_FORUM_PROJECT_ID } from 'synapse-react-client/utils/places/DiscussionPlaceToken'
import { parsePlaceUrl } from 'synapse-react-client/utils/places/PlaceUrl'
import SynapseForumPage, { SYNAPSE_FORUM_TITLE } from './SynapseForumPage'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

function SynapseForumRoute() {
  const { pathname } = useLocation()
  return <SynapseForumPage token={parsePlaceUrl(pathname)!.token} />
}

function renderPage(path: string) {
  const router = createMemoryRouter(
    [{ path: '*', element: <SynapseForumRoute /> }],
    { initialEntries: [path] },
  )
  render(
    <FullContextProvider
      synapseContext={MOCK_CONTEXT_VALUE}
      queryClient={new QueryClient(defaultQueryClientConfig)}
      applicationSessionContext={MOCK_APPLICATION_SESSION_CONTEXT}
    >
      <RouterProvider router={router} />
    </FullContextProvider>,
  )
  return router
}

async function expectThreadView() {
  expect(
    await screen.findByRole('link', { name: SHOW_ALL_THREADS_TEXT }),
  ).toBeVisible()
  expect(
    await screen.findByText(mockDiscussionThreadBundle.title),
  ).toBeVisible()
  expect(screen.queryByRole('columnheader', { name: 'Topic' })).toBeNull()
}

describe('SynapseForumPage', () => {
  beforeEach(() => {
    server.use(
      http.get(`${REPO}/repo/v1/project/:id/forum`, ({ params }) =>
        params.id === SYNAPSE_FORUM_PROJECT_ID
          ? HttpResponse.json({
              id: MOCK_FORUM_ID,
              projectId: SYNAPSE_FORUM_PROJECT_ID,
            })
          : HttpResponse.json({ reason: 'Not found' }, { status: 404 }),
      ),
    )
  })

  it("lists the help forum's threads under its header and opens the one chosen", async () => {
    const router = renderPage('/SynapseForum:default')

    expect(
      screen.getByRole('heading', { name: SYNAPSE_FORUM_TITLE }),
    ).toBeVisible()
    await userEvent.click(
      await screen.findByText(mockDiscussionThreadBundle.title),
    )

    expect(router.state.location.pathname).toBe(
      `/SynapseForum:threadId=${mockDiscussionThreadBundle.id}`,
    )
    await expectThreadView()
  })

  it('shows the thread its token names under the header', async () => {
    renderPage(`/SynapseForum:threadId=${mockDiscussionThreadBundle.id}`)

    expect(
      screen.getByRole('heading', { name: SYNAPSE_FORUM_TITLE }),
    ).toBeVisible()
    await expectThreadView()
  })

  it('replaces a legacy ?replyid link with the reply in the token', async () => {
    const router = renderPage(
      `/SynapseForum:threadId=${mockDiscussionThreadBundle.id}?replyid=9`,
    )

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        `/SynapseForum:threadId=${mockDiscussionThreadBundle.id}&replyId=9`,
      ),
    )
    expect(router.state.location.search).toBe('')
    expect(router.state.historyAction).toBe('REPLACE')
  })
})
