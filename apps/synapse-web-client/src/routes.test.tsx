import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { createRoutesStub } from 'react-router'
import { NOT_FOUND_TITLE } from 'synapse-react-client/components/error/ErrorPage'
import { MOCK_SYNAPSE_VERSION } from 'synapse-react-client/mocks/msw/handlers/versionHandlers'
import { server } from 'synapse-react-client/mocks/msw/server'
import { createSynapseWrapper } from './testing/createSynapseWrapper'
import {
  BackendDestinationEnum,
  getEndpoint,
} from 'synapse-react-client/utils/functions/getEndpoint'
import AppShell from './layouts/AppShell'
import NotFoundPage, { loader } from './pages/NotFoundPage'

const AppRoutes = createRoutesStub([
  {
    Component: AppShell,
    children: [{ path: '*', Component: NotFoundPage, loader }],
  },
])

describe('synapse-web-client routes', () => {
  // The drawer's signed-in contents are synapse-react-client's to test; the host's job is the frame around the page
  it('shows the not-found page for an unknown path, inside the shell with the nav drawer and footer', async () => {
    // The mock user bundle is an access requirement reviewer, so the drawer counts the submissions to review
    server.use(
      http.post(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1/dataAccessSubmission/search`,
        () => HttpResponse.json({ results: [] }),
      ),
    )
    render(<AppRoutes initialEntries={['/no/such/place']} />, {
      wrapper: createSynapseWrapper({
        accessToken: undefined,
        isAuthenticated: false,
      }),
    })

    expect(await screen.findByText(NOT_FOUND_TITLE)).toBeVisible()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
    expect(
      await screen.findByText(`repo: ${MOCK_SYNAPSE_VERSION.version}`),
    ).toBeInTheDocument()
  })

  it('answers an unknown path with HTTP 404', () => {
    expect(loader().init?.status).toBe(404)
  })
})
