import ReviewerDashboard from '@/components/dataaccess/ReviewerDashboard'
import UserAccessRequestHistoryPlace from '@/components/dataaccess/UserAccessRequestHistory/UserAccessRequestHistoryPlace'
import GridPageRouter from '@/features/curator/GridPage/components/GridPageRouter'
import CuratorDashboardRouter from '@/features/curator/dashboard/CuratorDashboardRouter'
import MetadataTasksPageRouter from '@/features/entity/metadata-task/components/MetadataTasksPageRouter'
import '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { logRouterError } from '@/utils/functions/clientLog'
import { render, waitFor } from '@testing-library/react'
import { RouterProvider } from 'react-router'
import { RouterProvider as DOMRouterProvider } from 'react-router/dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('react-router', async importOriginal => ({
  ...(await importOriginal<typeof import('react-router')>()),
  RouterProvider: vi.fn(() => null),
}))

vi.mock('react-router/dom', async importOriginal => ({
  ...(await importOriginal<typeof import('react-router/dom')>()),
  RouterProvider: vi.fn(() => null),
}))

vi.mock('@/utils/functions/clientLog', async importOriginal => ({
  ...(await importOriginal<typeof import('@/utils/functions/clientLog')>()),
  logRouterError: vi.fn(),
}))

describe('router error logging', () => {
  const routers = [
    {
      name: 'metadata tasks',
      renderRouter: (useMemoryRouter: boolean) => (
        <MetadataTasksPageRouter
          projectId="syn123"
          routerBaseName="/"
          useMemoryRouter={useMemoryRouter}
        />
      ),
    },
    {
      name: 'grid page',
      renderRouter: (useMemoryRouter: boolean) => (
        <GridPageRouter routerBaseName="/" useMemoryRouter={useMemoryRouter} />
      ),
    },
    {
      name: 'curator dashboard',
      renderRouter: (useMemoryRouter: boolean) => (
        <CuratorDashboardRouter
          routerBaseName="/"
          useMemoryRouter={useMemoryRouter}
        />
      ),
    },
    {
      name: 'user access request history',
      renderRouter: (useMemoryRouter: boolean) => (
        <UserAccessRequestHistoryPlace
          routerBaseName="/"
          useMemoryRouter={useMemoryRouter}
        />
      ),
    },
    {
      name: 'reviewer dashboard',
      renderRouter: (useMemoryRouter: boolean) => (
        <ReviewerDashboard
          routerBaseName="/"
          useMemoryRouter={useMemoryRouter}
        />
      ),
    },
  ]

  beforeEach(() => {
    vi.clearAllMocks()
    window.history.replaceState(null, '', '/')
  })

  it.each(
    routers.flatMap(router =>
      [true, false].map(useMemoryRouter => ({
        ...router,
        useMemoryRouter,
        provider: useMemoryRouter ? 'memory' : 'browser',
      })),
    ),
  )(
    'passes the error logging handler to the $name $provider router',
    async ({ renderRouter, useMemoryRouter }) => {
      render(renderRouter(useMemoryRouter), { wrapper: createWrapper() })

      const provider = vi.mocked(
        useMemoryRouter ? RouterProvider : DOMRouterProvider,
      )
      await waitFor(() => {
        expect(provider).toHaveBeenCalled()
      })

      const props = provider.mock.lastCall?.[0]
      expect(props?.onError).toBe(logRouterError)
      props?.router.dispose()
    },
  )
})
