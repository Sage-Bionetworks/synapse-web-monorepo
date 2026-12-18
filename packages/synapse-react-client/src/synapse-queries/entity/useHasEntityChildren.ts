import { EntityType } from '@sage-bionetworks/synapse-client'
import { useMemo } from 'react'
import { useGetEntityChildren } from './useGetEntityChildren'

/**
 * Whether the container has at least one child of the given types. `hasChildren` is undefined
 * while loading, when disabled, and when the request fails.
 */
export function useHasEntityChildren(
  parentId: string,
  includeTypes: readonly EntityType[],
  options?: { enabled?: boolean },
) {
  const request = useMemo(
    () => ({ parentId, includeTypes: [...includeTypes] }),
    [parentId, includeTypes],
  )
  const { data, isLoading, error } = useGetEntityChildren(request, {
    enabled: options?.enabled,
  })
  return { hasChildren: data && data.page.length > 0, isLoading, error }
}
