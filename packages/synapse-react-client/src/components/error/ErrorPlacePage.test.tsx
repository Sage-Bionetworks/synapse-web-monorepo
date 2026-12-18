import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import ErrorPlacePage, {
  ERROR_PLACE_BACK_TEXT,
  ERROR_PLACE_TITLE,
} from './ErrorPlacePage'

const MESSAGE = 'Page not found'
const BACK_HREF = '/Profile:v/projects'

function renderPage() {
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: <ErrorPlacePage message={MESSAGE} backHref={BACK_HREF} />,
      },
    ],
    { initialEntries: ['/Error:Page+not+found'] },
  )
  render(<RouterProvider router={router} />, { wrapper: createWrapper() })
}

describe('ErrorPlacePage', () => {
  it('shows the message under the Error heading', () => {
    renderPage()
    expect(
      screen.getByRole('heading', { level: 1, name: ERROR_PLACE_TITLE }),
    ).toBeInTheDocument()
    expect(screen.getByText(MESSAGE)).toBeInTheDocument()
  })

  it('links Back to the given place', () => {
    renderPage()
    expect(
      screen.getByRole('link', { name: ERROR_PLACE_BACK_TEXT }),
    ).toHaveAttribute('href', BACK_HREF)
  })
})
