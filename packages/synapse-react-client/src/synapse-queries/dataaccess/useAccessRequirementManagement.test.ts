import { mockManagedACTAccessRequirement } from '@/mocks/accessRequirement/mockAccessRequirements'
import { server } from '@/mocks/msw/server'
import { MOCK_TEAM_ID } from '@/mocks/team/mockTeam'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { RestrictableObjectType } from '@sage-bionetworks/synapse-client'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import {
  SUBJECT_ACCESS_REQUIREMENTS_PAGE_SIZE,
  useGetGeneratedAccessRequirement,
  useGetSubjectAccessRequirements,
} from './useAccessRequirementManagement'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const AR_ID = String(mockManagedACTAccessRequirement.id)

describe('useGetSubjectAccessRequirements', () => {
  it("requests an entity's pages until a short one and returns every AR", async () => {
    const requestedPages: (string | null)[][] = []
    const allAccessRequirements = Array.from(
      { length: SUBJECT_ACCESS_REQUIREMENTS_PAGE_SIZE + 5 },
      (_, index) => ({ ...mockManagedACTAccessRequirement, id: index + 1 }),
    )
    server.use(
      http.get(
        `${REPO}/repo/v1/entity/:id/accessRequirement`,
        ({ request }) => {
          const searchParams = new URL(request.url).searchParams
          const offset = Number(searchParams.get('offset'))
          const limit = Number(searchParams.get('limit'))
          requestedPages.push([
            searchParams.get('offset'),
            searchParams.get('limit'),
          ])
          return HttpResponse.json({
            results: allAccessRequirements.slice(offset, offset + limit),
          })
        },
      ),
    )
    const { result } = renderHook(
      () =>
        useGetSubjectAccessRequirements({
          id: 'syn123',
          type: RestrictableObjectType.ENTITY,
        }),
      { wrapper: createWrapper() },
    )

    await waitFor(() =>
      expect(result.current.data).toHaveLength(allAccessRequirements.length),
    )
    expect(requestedPages).toEqual([
      ['0', String(SUBJECT_ACCESS_REQUIREMENTS_PAGE_SIZE)],
      [
        String(SUBJECT_ACCESS_REQUIREMENTS_PAGE_SIZE),
        String(SUBJECT_ACCESS_REQUIREMENTS_PAGE_SIZE),
      ],
    ])
  })

  it("requests a team's ARs from the team service", async () => {
    const requestedTeamIds: unknown[] = []
    server.use(
      http.get(
        `${REPO}/repo/v1/team/:teamId/accessRequirement`,
        ({ params }) => {
          requestedTeamIds.push(params.teamId)
        },
      ),
    )
    const { result } = renderHook(
      () =>
        useGetSubjectAccessRequirements({
          id: String(MOCK_TEAM_ID),
          type: RestrictableObjectType.TEAM,
        }),
      { wrapper: createWrapper() },
    )

    await waitFor(() => expect(result.current.data).toHaveLength(1))
    expect(requestedTeamIds).toEqual([String(MOCK_TEAM_ID)])
  })
})

describe('useGetGeneratedAccessRequirement', () => {
  it('fetches the AR by ID', async () => {
    const { result } = renderHook(
      () => useGetGeneratedAccessRequirement(AR_ID),
      { wrapper: createWrapper() },
    )

    await waitFor(() =>
      expect(result.current.data?.concreteType).toBe(
        mockManagedACTAccessRequirement.concreteType,
      ),
    )
  })
})
