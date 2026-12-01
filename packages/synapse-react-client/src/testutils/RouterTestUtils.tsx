import { UnsavedChangesBlocker } from '@/utils/navigation/UnsavedChangesBlocker'
import { createMemoryRouter, Outlet, RouteObject } from 'react-router'

/**
 * A memory router for tests that mounts `routes` at `basePath`, with the unsaved-changes blocker a host app's router
 * has.
 */
export function createTestRouter(
  routes: RouteObject[],
  options: { basePath?: string; initialPath?: string } = {},
) {
  const { basePath = '/', initialPath = basePath } = options
  return createMemoryRouter(
    [
      {
        path: '/',
        element: (
          <>
            <UnsavedChangesBlocker />
            <Outlet />
          </>
        ),
        children:
          basePath === '/' ? routes : [{ path: basePath, children: routes }],
      },
    ],
    { initialEntries: [initialPath] },
  )
}
