import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { PortalSearchTabs } from './PortalSearchTabs'

describe('PortalSearchTabs', () => {
  it('centers the tabs in their row', async () => {
    const router = createMemoryRouter(
      [
        {
          path: '*',
          element: (
            <PortalSearchTabs
              tabConfig={[
                { path: '/Search/Studies', title: 'Studies' },
                { path: '/Search/Files', title: 'Files' },
              ]}
            />
          ),
        },
      ],
      { initialEntries: ['/Search/Studies'] },
    )
    render(<RouterProvider router={router} />)

    const tabList = await screen.findByRole('tablist')
    expect(tabList).toHaveStyle({ alignItems: 'center' })
  })
})
