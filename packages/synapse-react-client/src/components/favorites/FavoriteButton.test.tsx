import mockFileEntityData from '@/mocks/entity/mockFileEntity'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { FAVORITES } from '@/utils/APIConstants'
import { SynapseContextType } from '@/utils/context/SynapseContext'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { DeferredPromise } from '@open-draft/deferred-promise'
import { EntityHeader, PaginatedResults } from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import FavoriteButton from './FavoriteButton'

function renderComponent(wrapperProps?: SynapseContextType) {
  return render(<FavoriteButton entityId={mockFileEntityData.id} />, {
    wrapper: createWrapper(wrapperProps),
  })
}

const onAddFavoriteCalled = vi.fn()
const onDeleteFavoriteCalled = vi.fn()

function useIsInFavorites() {
  server.use(
    http.get(
      `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${FAVORITES}`,

      () => {
        const response: PaginatedResults<EntityHeader> = {
          results: [mockFileEntityData.entityHeader],
        }

        return HttpResponse.json(response, { status: 200 })
      },
    ),
  )
}
function useIsNotInFavorites() {
  server.use(
    http.get(
      `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${FAVORITES}`,

      () => {
        const response: PaginatedResults<EntityHeader> = {
          results: [],
        }

        return HttpResponse.json(response, { status: 200 })
      },
    ),
  )
}

beforeEach(() => {
  server.use(
    http.post(
      `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${FAVORITES}/:id`,
      ({ params }) => {
        onAddFavoriteCalled(params.id)
        useIsInFavorites()
        return HttpResponse.json(mockFileEntityData.entityHeader, {
          status: 201,
        })
      },
    ),
    http.delete(
      `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${FAVORITES}/:id`,
      ({ params }) => {
        onDeleteFavoriteCalled(params.id)
        useIsNotInFavorites()
        return new Response('', { status: 200 })
      },
    ),
  )
})

describe('FavoriteButton tests', () => {
  it('Clicking the button adds/removes from favorites', async () => {
    useIsNotInFavorites()

    renderComponent()

    let button = await screen.findByRole('button', { name: 'Add to Favorites' })

    await userEvent.click(button)
    await waitFor(() => expect(onAddFavoriteCalled).toHaveBeenCalledTimes(1))

    button = await screen.findByRole('button', {
      name: 'Remove from Favorites',
    })

    await userEvent.click(button)
    await waitFor(() => expect(onDeleteFavoriteCalled).toHaveBeenCalledTimes(1))

    await screen.findByRole('button', { name: 'Add to Favorites' })
  })

  it('Disables the button with a useful tooltip for an unauthenticated user', async () => {
    renderComponent({
      ...MOCK_CONTEXT_VALUE,
      accessToken: 'anon-token',
      isAuthenticated: false,
    })

    const button = await screen.findByRole('button', {
      name: 'Sign in to add this to your favorites',
    })
    expect(button).toBeDisabled()
  })

  it('Disables the button while toggling the favorite', async () => {
    // Create a function that we'll use to delay the response from the mock server
    const deferResponse = new DeferredPromise<void>()
    server.use(
      http.post(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${FAVORITES}/:id`,
        async ({ params }) => {
          onAddFavoriteCalled(params.id)
          useIsInFavorites()
          await deferResponse
          return HttpResponse.json(mockFileEntityData.entityHeader, {
            status: 201,
          })
        },
      ),
    )

    // Start with the button not in favorites
    useIsNotInFavorites()

    renderComponent()

    // Click "Add to Favorites"
    const button = await screen.findByRole('button')
    await userEvent.click(button)

    // No response yet; the button should be disabled
    expect(button).toBeDisabled()

    // Allow the server to send the response
    deferResponse.resolve()

    // Once the client receives the response, the button should be enabled again
    await waitFor(() => expect(button).not.toBeDisabled())
  })
})
