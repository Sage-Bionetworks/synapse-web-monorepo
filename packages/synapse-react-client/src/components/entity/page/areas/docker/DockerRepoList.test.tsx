import { getProjectListChildPath } from '@/components/entity/page/entityPageAreas'
import {
  getEntityByIdHandlers,
  MockEntityById,
} from '@/mocks/msw/handlers/entityBundleByIdHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { formatDate } from '@/utils/functions/DateFormatter'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  DOCKER_REPOSITORY_CONCRETE_TYPE_VALUE,
  DockerRepository,
  EntityChildrenRequest,
  EntityHeader,
} from '@sage-bionetworks/synapse-types'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import dayjs from 'dayjs'
import DockerRepoList, {
  DOCKER_EMPTY_TEXT,
  LAST_UPDATED_PREFIX,
  LOAD_MORE_TEXT,
} from './DockerRepoList'

const REPO_ORIGIN = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const PROJECT_ID = 'syn100'
const MODIFIED_ON = '2026-01-02T00:00:00.000Z'

function header(id: string): EntityHeader {
  return {
    id,
    // A repository's header names it by its ID
    name: id,
    type: DOCKER_REPOSITORY_CONCRETE_TYPE_VALUE,
    versionNumber: 1,
    versionLabel: '1',
    benefactorId: 100,
    createdOn: '2026-01-01T00:00:00.000Z',
    modifiedOn: MODIFIED_ON,
    createdBy: '1',
    modifiedBy: '1',
    isLatestVersion: true,
  }
}

function repository(id: string): MockEntityById {
  return {
    bundle: {
      entity: {
        id,
        name: id,
        repositoryName: `docker.synapse.org/${id}/image`,
        concreteType: DOCKER_REPOSITORY_CONCRETE_TYPE_VALUE,
      } as DockerRepository,
    },
  }
}

function mockChildren(pages: EntityHeader[][]) {
  const requests: EntityChildrenRequest[] = []
  server.use(
    http.post(`${REPO_ORIGIN}/repo/v1/entity/children`, async ({ request }) => {
      const body = (await request.json()) as EntityChildrenRequest
      requests.push(body)
      const index = Number(body.nextPageToken ?? 0)
      return HttpResponse.json({
        page: pages[index] ?? [],
        nextPageToken: index + 1 < pages.length ? String(index + 1) : undefined,
      })
    }),
    ...getEntityByIdHandlers(REPO_ORIGIN, {
      syn1: repository('syn1'),
      syn2: repository('syn2'),
    }),
  )
  return requests
}

function renderList() {
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: <DockerRepoList projectId={PROJECT_ID} />,
      },
    ],
    { initialEntries: [`/Synapse:${PROJECT_ID}/docker/`] },
  )
  render(<RouterProvider router={router} />, { wrapper: createWrapper() })
  return router
}

describe('DockerRepoList', () => {
  it('lists the newest repositories first by repository name, linking to each', async () => {
    const requests = mockChildren([[header('syn1')]])
    const router = renderList()

    const link = await screen.findByRole('link', {
      name: 'docker.synapse.org/syn1/image',
    })
    expect(link).toHaveAttribute(
      'href',
      getProjectListChildPath('syn1', 'docker'),
    )
    // The header's modifiedOn, not its createdOn
    expect(
      screen.getByText(
        `${LAST_UPDATED_PREFIX}${formatDate(dayjs(MODIFIED_ON))}`,
      ),
    ).toBeVisible()
    expect(requests[0]).toMatchObject({
      parentId: PROJECT_ID,
      includeTypes: ['dockerrepo'],
      sortBy: 'CREATED_ON',
      sortDirection: 'DESC',
    })

    await userEvent.click(link)
    expect(router.state.location.pathname).toBe(
      getProjectListChildPath('syn1', 'docker'),
    )
  })

  it('loads more repositories', async () => {
    mockChildren([[header('syn1')], [header('syn2')]])
    renderList()

    await userEvent.click(
      await screen.findByRole('button', { name: LOAD_MORE_TEXT }),
    )

    expect(
      await screen.findByRole('link', {
        name: 'docker.synapse.org/syn2/image',
      }),
    ).toBeVisible()
    expect(
      screen.queryByRole('button', { name: LOAD_MORE_TEXT }),
    ).not.toBeInTheDocument()
  })

  it("names a repository whose entity can't be loaded by its header", async () => {
    // No mock entity has this ID, so its fetch fails
    mockChildren([[header('syn3')]])
    renderList()

    expect(await screen.findByRole('link', { name: 'syn3' })).toHaveAttribute(
      'href',
      getProjectListChildPath('syn3', 'docker'),
    )
  })

  it("says why the project's repositories could not be loaded", async () => {
    const reason = 'The repositories could not be listed'
    server.use(
      http.post(`${REPO_ORIGIN}/repo/v1/entity/children`, () =>
        HttpResponse.json({ reason }, { status: 500 }),
      ),
    )
    renderList()

    expect(await screen.findByText(reason)).toBeVisible()
    expect(screen.queryByText(DOCKER_EMPTY_TEXT)).not.toBeInTheDocument()
  })

  it('says when the project has no repositories', async () => {
    mockChildren([[]])
    renderList()

    expect(await screen.findByText(DOCKER_EMPTY_TEXT)).toBeVisible()
  })
})
