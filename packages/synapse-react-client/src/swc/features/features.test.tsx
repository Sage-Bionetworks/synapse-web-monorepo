import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { act, render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { ComponentType } from 'react'
import CuratorDashboard from './CuratorDashboard'
import MetadataTasksPage from './MetadataTasksPage'
import ReviewerDashboard from './ReviewerDashboard'
import UserAccessRequestHistoryPlace from './UserAccessRequestHistoryPlace'

// GwtRouter is a declarative router, where react-router's data-router APIs (useBlocker, ScrollRestoration, useMatches,
// loaders) throw. Rendering each feature SWC mounts catches a feature that starts using one.
const features: [string, ComponentType<{ projectId: string }>, string][] = [
  ['CuratorDashboard', CuratorDashboard, '/CuratorDashboard:0'],
  ['MetadataTasksPage', MetadataTasksPage, '/Synapse:syn123/metadata'],
  ['ReviewerDashboard', ReviewerDashboard, '/DataAccessManagement:default'],
  [
    'UserAccessRequestHistoryPlace',
    UserAccessRequestHistoryPlace,
    '/RequestHistory:default',
  ],
]

describe.each(features)('%s in GwtRouter', (_name, Feature, path) => {
  it('renders without a router error', async () => {
    // Only the first render matters here, not the data the feature loads.
    server.use(http.all('*', () => HttpResponse.json({}, { status: 404 })))
    window.history.replaceState(null, '', path)
    const consoleError = vi.spyOn(console, 'error')
    render(<Feature projectId="syn123" />, { wrapper: createWrapper() })
    await act(async () => {})

    expect(screen.queryByText('Something went wrong')).not.toBeInTheDocument()
    expect(consoleError).not.toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.stringContaining('data router'),
      }),
    )
  })
})
