import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { ERROR_PLACE_BACK_TEXT } from 'synapse-react-client/components/error/ErrorPlacePage'
import { DEFAULT_PLACE_PATH } from 'synapse-react-client/utils/places/PlaceUrl'
import { LAST_PLACE_STORAGE_KEY } from '../lastPlace'
import ErrorPlacePlacePage from './ErrorPlacePage'

const MESSAGE = 'Something went wrong'
const LAST_PLACE_PATH = '/Synapse:syn123/files/?version=2'

function renderErrorPlace() {
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: <ErrorPlacePlacePage token={encodeURIComponent(MESSAGE)} />,
      },
    ],
    { initialEntries: [`/Error:${encodeURIComponent(MESSAGE)}`] },
  )
  render(<RouterProvider router={router} />)
}

describe('ErrorPlacePlacePage', () => {
  afterEach(() => {
    sessionStorage.clear()
  })

  it('shows the message from the token', () => {
    renderErrorPlace()

    expect(screen.getByText(MESSAGE)).toBeVisible()
  })

  it('goes Back to the home page when there is no last place', () => {
    renderErrorPlace()

    expect(
      screen.getByRole('link', { name: ERROR_PLACE_BACK_TEXT }),
    ).toHaveAttribute('href', DEFAULT_PLACE_PATH)
  })

  it('goes Back to the last place the user visited', () => {
    sessionStorage.setItem(LAST_PLACE_STORAGE_KEY, LAST_PLACE_PATH)

    renderErrorPlace()

    expect(
      screen.getByRole('link', { name: ERROR_PLACE_BACK_TEXT }),
    ).toHaveAttribute('href', LAST_PLACE_PATH)
  })
})
