import { QueryClient } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router'
import { MOCK_APPLICATION_SESSION_CONTEXT } from 'synapse-react-client/mocks/applicationSessionContext/MockApplicationSessionContext'
import { getWikiHistoryHandler } from 'synapse-react-client/mocks/msw/handlers/wikiHandlers'
import { server } from 'synapse-react-client/mocks/msw/server'
import { MOCK_CONTEXT_VALUE } from 'synapse-react-client/mocks/MockSynapseContext'
import { mockEntityRootWikiPage } from 'synapse-react-client/mocks/mockWiki'
import { createMockWikiHistorySnapshots } from 'synapse-react-client/mocks/mockWikiHistory'
import FullContextProvider, {
  defaultQueryClientConfig,
} from 'synapse-react-client/utils/context/FullContextProvider'
import {
  BackendDestinationEnum,
  getEndpoint,
} from 'synapse-react-client/utils/functions/getEndpoint'
import { CHALLENGES_WIKI_OWNER_ID } from 'synapse-react-client/utils/places/WikiPlaceToken'
import ChallengesPage from './ChallengesPage'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

describe('ChallengesPage', () => {
  it("shows the Challenges project's root wiki, whose old versions no one restores here", async () => {
    server.use(
      getWikiHistoryHandler(REPO, createMockWikiHistorySnapshots(2)),
      http.get(
        `${REPO}/repo/v1/entity/${CHALLENGES_WIKI_OWNER_ID}/wikikey`,
        () =>
          HttpResponse.json({
            ownerObjectId: CHALLENGES_WIKI_OWNER_ID,
            ownerObjectType: 'ENTITY',
            wikiPageId: mockEntityRootWikiPage.id,
          }),
      ),
    )
    render(
      <FullContextProvider
        synapseContext={MOCK_CONTEXT_VALUE}
        queryClient={new QueryClient(defaultQueryClientConfig)}
        applicationSessionContext={MOCK_APPLICATION_SESSION_CONTEXT}
      >
        <MemoryRouter>
          <ChallengesPage />
        </MemoryRouter>
      </FullContextProvider>,
    )

    expect(
      await screen.findByText(mockEntityRootWikiPage.markdown),
    ).toBeVisible()
    await userEvent.click(
      screen.getByRole('button', { name: 'Wiki Revision History' }),
    )
    const history = await screen.findByRole('table')
    expect(
      within(history).getByRole('columnheader', { name: 'Version' }),
    ).toBeVisible()
    expect(
      within(history).queryByRole('columnheader', { name: 'Restore' }),
    ).not.toBeInTheDocument()
  })
})
