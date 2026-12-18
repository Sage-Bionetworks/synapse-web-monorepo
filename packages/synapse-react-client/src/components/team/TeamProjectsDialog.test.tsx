import { server } from '@/mocks/msw/server'
import { mockTeamData } from '@/mocks/team/mockTeam'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { PROJECTS } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { getSynapsePlacePath } from '@/utils/places/SynapsePlaceToken'
import { ProjectHeaderList } from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import TeamProjectsDialog, { getTeamProjectsTitle } from './TeamProjectsDialog'

const PROJECTS_URL = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${PROJECTS}`

const onClose = vi.fn()
const onRequest = vi.fn<(params: URLSearchParams) => void>()

const projects: ProjectHeaderList = {
  results: [
    {
      id: 'syn123',
      name: 'Team Project',
      lastActivity: '2024-01-02T00:00:00.000Z',
      modifiedBy: 1,
      modifiedOn: '2024-01-02T00:00:00.000Z',
    },
  ],
}

function renderDialog() {
  server.use(
    http.get(PROJECTS_URL, ({ request }) => {
      onRequest(new URL(request.url).searchParams)
      return HttpResponse.json(projects)
    }),
  )
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: (
          <TeamProjectsDialog team={mockTeamData} open onClose={onClose} />
        ),
      },
    ],
    { initialEntries: [`/Team:${mockTeamData.id}`] },
  )
  render(<RouterProvider router={router} />, { wrapper: createWrapper() })
  return { user: userEvent.setup(), router }
}

describe('TeamProjectsDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("lists the team's projects, most recently active first", async () => {
    renderDialog()

    expect(
      screen.getByRole('heading', {
        name: getTeamProjectsTitle(mockTeamData.name),
      }),
    ).toBeInTheDocument()
    expect(
      await screen.findByRole('link', { name: 'Team Project' }),
    ).toBeInTheDocument()
    const params = onRequest.mock.calls[0][0]
    expect(params.get('filter')).toBe('TEAM')
    expect(params.get('teamId')).toBe(mockTeamData.id)
    expect(params.get('sort')).toBe('LAST_ACTIVITY')
    expect(params.get('sortDirection')).toBe('DESC')
  })

  it('goes to a project and closes when its link is followed', async () => {
    const { user, router } = renderDialog()

    await user.click(await screen.findByRole('link', { name: 'Team Project' }))

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        getSynapsePlacePath({ entityId: 'syn123' }),
      ),
    )
    expect(onClose).toHaveBeenCalled()
  })

  it('closes on Close', async () => {
    const { user } = renderDialog()

    await user.click(screen.getByRole('button', { name: 'Close' }))

    expect(onClose).toHaveBeenCalled()
  })
})
