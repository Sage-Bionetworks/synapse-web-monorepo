import { QueryClient } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { MOCK_FILE_ENTITY_ID } from 'synapse-react-client/mocks/entity/mockFileEntity'
import { getEntityPermissionsHandler } from 'synapse-react-client/mocks/msw/handlers/entityHandlers'
import { getWikiHistoryHandler } from 'synapse-react-client/mocks/msw/handlers/wikiHandlers'
import { server } from 'synapse-react-client/mocks/msw/server'
import { mockEntityRootWikiPage } from 'synapse-react-client/mocks/mockWiki'
import { createMockWikiHistorySnapshots } from 'synapse-react-client/mocks/mockWikiHistory'
import { MOCK_APPLICATION_SESSION_CONTEXT } from 'synapse-react-client/mocks/applicationSessionContext/MockApplicationSessionContext'
import { MOCK_CONTEXT_VALUE } from 'synapse-react-client/mocks/MockSynapseContext'
import FullContextProvider, {
  defaultQueryClientConfig,
} from 'synapse-react-client/utils/context/FullContextProvider'
import {
  BackendDestinationEnum,
  getEndpoint,
} from 'synapse-react-client/utils/functions/getEndpoint'
import { parseWikiPlaceToken } from 'synapse-react-client/utils/places/WikiPlaceToken'
import WikiPlacePage, { WikiPlaceView } from './WikiPlacePage'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

function renderInApp(ui: ReactNode) {
  render(
    <FullContextProvider
      synapseContext={MOCK_CONTEXT_VALUE}
      queryClient={new QueryClient(defaultQueryClientConfig)}
      applicationSessionContext={MOCK_APPLICATION_SESSION_CONTEXT}
    >
      <MemoryRouter>{ui}</MemoryRouter>
    </FullContextProvider>,
  )
}

/** Whether the opened revision history offers to restore its older version. */
async function getRestoreButtons() {
  await userEvent.click(
    await screen.findByRole('button', { name: 'Wiki Revision History' }),
  )
  const table = await screen.findByRole('table')
  return within(table).queryAllByRole('button', { name: 'Restore' })
}

describe('WikiPlacePage', () => {
  beforeEach(() => {
    server.use(getWikiHistoryHandler(REPO, createMockWikiHistorySnapshots(2)))
  })

  it.each([true, false])(
    "lets the reader restore an entity wiki's versions when they can edit the entity (canEdit: %s)",
    async canEdit => {
      server.use(getEntityPermissionsHandler(REPO, { canEdit }))
      renderInApp(
        <WikiPlacePage
          token={`${MOCK_FILE_ENTITY_ID}/ENTITY/${mockEntityRootWikiPage.id}`}
        />,
      )

      expect(await getRestoreButtons()).toHaveLength(canEdit ? 1 : 0)
    },
  )

  it('asks for UPDATE access to an evaluation whose wiki it shows', async () => {
    const accessTypes: (string | null)[] = []
    server.use(
      http.get(`${REPO}/repo/v1/evaluation/:evalId/access`, ({ request }) => {
        accessTypes.push(new URL(request.url).searchParams.get('accessType'))
        return HttpResponse.json({ result: false })
      }),
    )
    renderInApp(<WikiPlacePage token="9614/EVALUATION" />)

    await waitFor(() => expect(accessTypes).toEqual(['UPDATE']))
  })

  it('shows why a token names no wiki', async () => {
    renderInApp(<WikiPlacePage token="not-a-wiki" />)

    expect(await screen.findByText('Not a wiki: not-a-wiki')).toBeVisible()
  })
})

describe('WikiPlaceView', () => {
  it('offers no restoration unless told the reader can edit, as help pages are', async () => {
    server.use(getWikiHistoryHandler(REPO, createMockWikiHistorySnapshots(2)))
    renderInApp(
      <WikiPlaceView
        wikiPage={parseWikiPlaceToken(
          `${MOCK_FILE_ENTITY_ID}/ENTITY/${mockEntityRootWikiPage.id}`,
        )}
        notFoundMessage="Help page not found"
      />,
    )

    expect(await getRestoreButtons()).toHaveLength(0)
  })
})
