import { getEntityPermissionsHandler } from '@/mocks/msw/handlers/entityHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import { SynapseContextType } from '@/utils/context/SynapseContext'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { ObjectType } from '@sage-bionetworks/synapse-types'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { useCanEditWiki, WikiOwner } from './useCanEditWiki'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const EVALUATION_ACCESS_URL = `${REPO}/repo/v1/evaluation/:evalId/access`

function renderUseCanEditWiki(
  owner: WikiOwner,
  context?: Partial<SynapseContextType>,
) {
  const { wrapperFn, queryClient } = createWrapperAndQueryClient(context)
  const { result } = renderHook(() => useCanEditWiki(owner), {
    wrapper: wrapperFn,
  })
  return { result, queryClient }
}

describe('useCanEditWiki', () => {
  it.each([true, false])(
    'is whether the user can edit an entity whose wiki it is (canEdit: %s)',
    async canEdit => {
      server.use(getEntityPermissionsHandler(REPO, { canEdit }))
      const { result, queryClient } = renderUseCanEditWiki({
        ownerObjectType: ObjectType.ENTITY,
        ownerObjectId: 'syn123',
      })

      await waitFor(() => expect(queryClient.isFetching()).toBe(0))
      expect(result.current).toBe(canEdit)
    },
  )

  it.each([true, false])(
    'is whether the user has UPDATE access to an evaluation whose wiki it is (access: %s)',
    async hasAccess => {
      const accessTypes: (string | null)[] = []
      server.use(
        http.get(EVALUATION_ACCESS_URL, ({ request }) => {
          accessTypes.push(new URL(request.url).searchParams.get('accessType'))
          // The service answers with a BooleanResult
          return HttpResponse.json({ result: hasAccess })
        }),
      )
      const { result, queryClient } = renderUseCanEditWiki({
        ownerObjectType: ObjectType.EVALUATION,
        ownerObjectId: '9614',
      })

      await waitFor(() => expect(queryClient.isFetching()).toBe(0))
      expect(accessTypes).toEqual(['UPDATE'])
      expect(result.current).toBe(hasAccess)
    },
  )

  // An enabled query starts fetching as the hook mounts
  it('is false for an access requirement, without asking the repository', () => {
    const { result, queryClient } = renderUseCanEditWiki({
      ownerObjectType: ObjectType.ACCESS_REQUIREMENT,
      ownerObjectId: '1',
    })

    expect(result.current).toBe(false)
    expect(queryClient.isFetching()).toBe(0)
  })

  it('is false for a user who is not signed in, without asking the repository', () => {
    server.use(getEntityPermissionsHandler(REPO, { canEdit: true }))
    const { result, queryClient } = renderUseCanEditWiki(
      { ownerObjectType: ObjectType.ENTITY, ownerObjectId: 'syn123' },
      { isAuthenticated: false },
    )

    expect(result.current).toBe(false)
    expect(queryClient.isFetching()).toBe(0)
  })

  it('is false when the access check fails', async () => {
    let wasAsked = false
    server.use(
      http.get(EVALUATION_ACCESS_URL, () => {
        wasAsked = true
        return HttpResponse.json({ reason: 'Unavailable' }, { status: 500 })
      }),
    )
    const { result, queryClient } = renderUseCanEditWiki({
      ownerObjectType: ObjectType.EVALUATION,
      ownerObjectId: '9614',
    })

    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(wasAsked).toBe(true)
    expect(result.current).toBe(false)
  })
})
