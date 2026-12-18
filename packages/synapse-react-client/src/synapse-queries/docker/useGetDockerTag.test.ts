import { mockDockerCommits } from '@/mocks/docker/mockDockerCommits'
import '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { renderHook, waitFor } from '@testing-library/react'
import { useGetDockerTags } from './useGetDockerTag'

const REPOSITORY_ID = 'syn60'

describe('useGetDockerTags', () => {
  it.each([
    [false, ['latest', 'v2']],
    [true, ['v1', 'v2']],
  ])(
    'with ascending %s, returns the page of tags in that order',
    async (ascending, expectedTags) => {
      const { result } = renderHook(
        () =>
          useGetDockerTags({ entityId: REPOSITORY_ID, limit: 2, ascending }),
        { wrapper: createWrapper() },
      )
      await waitFor(() => expect(result.current.isSuccess).toBe(true))
      expect(result.current.data?.results?.map(({ tag }) => tag)).toEqual(
        expectedTags,
      )
    },
  )

  it('returns the page at the offset', async () => {
    const { result } = renderHook(
      () => useGetDockerTags({ entityId: REPOSITORY_ID, offset: 2, limit: 2 }),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.results).toEqual([mockDockerCommits[2]])
  })
})
