import { QueryClient } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import { NOT_FOUND_TITLE } from 'synapse-react-client/components/error/ErrorPage'
import { MOCK_APPLICATION_SESSION_CONTEXT } from 'synapse-react-client/mocks/applicationSessionContext/MockApplicationSessionContext'
import { MOCK_FILE_ENTITY_ID } from 'synapse-react-client/mocks/entity/mockFileEntity'
import { getEntityByIdHandlers } from 'synapse-react-client/mocks/msw/handlers/entityBundleByIdHandlers'
import { server } from 'synapse-react-client/mocks/msw/server'
import { MOCK_CONTEXT_VALUE } from 'synapse-react-client/mocks/MockSynapseContext'
import FullContextProvider, {
  defaultQueryClientConfig,
} from 'synapse-react-client/utils/context/FullContextProvider'
import {
  BackendDestinationEnum,
  getEndpoint,
} from 'synapse-react-client/utils/functions/getEndpoint'
import { parsePlaceUrl } from 'synapse-react-client/utils/places/PlaceUrl'
import SynapsePlacePage from './SynapsePlacePage'

const REPO_ORIGIN = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const REPO = `${REPO_ORIGIN}/repo/v1`
const PROJECT_ID = 'syn8190100'

function PlaceRoute() {
  const { pathname } = useLocation()
  return <SynapsePlacePage token={parsePlaceUrl(pathname)!.token} />
}

function renderPlace(path: string) {
  const router = createMemoryRouter([{ path: '*', Component: PlaceRoute }], {
    initialEntries: [path],
  })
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

/** A project whose Tasks and Actions tab shows */
function mockCuratedProject() {
  server.use(
    ...getEntityByIdHandlers(REPO_ORIGIN, {
      [PROJECT_ID]: {
        bundle: {
          entity: {
            id: PROJECT_ID,
            name: 'Curated project',
            concreteType: 'org.sagebionetworks.repo.model.Project',
          },
          entityType: 'project',
          path: {
            path: [
              {
                id: 'syn4489',
                name: 'root',
                type: 'org.sagebionetworks.repo.model.Folder',
              },
              {
                id: PROJECT_ID,
                name: 'Curated project',
                type: 'org.sagebionetworks.repo.model.Project',
              },
            ],
          },
          permissions: { canEdit: true },
        } as never,
      },
    }),
    // A project's Tasks and Actions tab shows once it has a task
    http.post(`${REPO}/curation/task/list`, () =>
      HttpResponse.json({ page: [{ taskId: 1 }] }),
    ),
  )
}

describe('SynapsePlacePage', () => {
  beforeEach(() => {
    server.use(
      http.post(`${REPO}/curation/task/list`, () =>
        HttpResponse.json({ page: [] }),
      ),
    )
  })

  it('shows a file in its Files tab, keeping its URL', async () => {
    const router = renderPlace(`/Synapse:${MOCK_FILE_ENTITY_ID}`)

    expect(
      await screen.findByRole('tab', { name: 'Files', selected: true }),
    ).toBeVisible()
    expect(router.state.location.pathname).toBe(
      `/Synapse:${MOCK_FILE_ENTITY_ID}`,
    )
  })

  it("mounts the project's curation task pages below its Tasks and Actions tab", async () => {
    mockCuratedProject()
    const router = renderPlace(`/Synapse:${PROJECT_ID}/metadata/create`)

    await waitFor(() =>
      expect(
        screen.queryByText('Select Category for New Task'),
      ).toBeInTheDocument(),
    )
    expect(router.state.location.pathname).toBe(
      `/Synapse:${PROJECT_ID}/metadata/create`,
    )
  })

  it("shows the project's task list at its Tasks and Actions tab's path, which ends without a slash", async () => {
    mockCuratedProject()
    const router = renderPlace(`/Synapse:${PROJECT_ID}/metadata`)

    expect(
      await screen.findByLabelText('View only tasks assigned to me'),
    ).toBeInTheDocument()
    expect(
      await screen.findByRole('tab', {
        name: 'Tasks and Actions',
        selected: true,
      }),
    ).toBeVisible()
    expect(router.state.location.pathname).toBe(
      `/Synapse:${PROJECT_ID}/metadata`,
    )
  })

  it('shows the not-found page for a token naming no entity', async () => {
    renderPlace('/Synapse:not-an-entity')

    expect(await screen.findByText(NOT_FOUND_TITLE)).toBeVisible()
  })
})
