import { createMemoryRouter, RouteObject } from 'react-router'

/** A memory router for tests that mounts `routes` at `basePath`, as a host app's router does. */
export function createTestRouter(
  routes: RouteObject[],
  options: { basePath?: string; initialPath?: string } = {},
) {
  const { basePath = '/', initialPath = basePath } = options
  return createMemoryRouter(
    basePath === '/' ? routes : [{ path: basePath, children: routes }],
    { initialEntries: [initialPath] },
  )
}
