import { render, screen } from '@testing-library/react'
import { createRoutesStub, Outlet } from 'react-router'
import { ErrorBoundary } from './PlacePage'

describe('PlacePage', () => {
  it("shows a view's error in the page, keeping the shell around it", () => {
    const App = createRoutesStub([
      {
        Component: () => (
          <>
            <p>The shell</p>
            <Outlet />
          </>
        ),
        children: [
          {
            path: '*',
            Component: () => {
              throw new Error('The view broke')
            },
            ErrorBoundary,
          },
        ],
      },
    ])
    render(<App initialEntries={['/Trash:0']} />)

    expect(screen.getByText('The view broke')).toBeVisible()
    expect(screen.getByText('The shell')).toBeVisible()
  })
})
