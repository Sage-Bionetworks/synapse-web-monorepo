import { getUserGroupHeadersQuery } from '@/synapse-queries/user/useUserGroupHeader'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  AccessorGroupRequest,
  AccessorGroupResponse,
  SynapseClientError,
} from '@sage-bionetworks/synapse-client'
import {
  CancelledError,
  hashKey,
  InfiniteData,
  useMutation,
  useQueryClient,
  UseInfiniteQueryResult,
} from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import {
  getAccessorGroupPrincipalIds,
  getAccessorGroupsCsv,
} from './getAccessorGroupsCsv'

export type AccessorGroupsQuery = Pick<
  UseInfiniteQueryResult<
    InfiniteData<AccessorGroupResponse>,
    SynapseClientError
  >,
  'data' | 'dataUpdatedAt' | 'fetchNextPage'
>

type CsvExport = { url: string; dataUpdatedAt: number; requestHash: string }

/**
 * Exports every accessor group of the query for `request` (loading the pages it hasn't loaded yet) as a CSV
 * object URL. The URL is dropped, and revoked, once the groups it was built from change (a revoke, or a new
 * `request`), on `clear`, and on unmount. A new `request`, `clear` and unmount also cancel a running export,
 * which then loads no more pages and makes no URL.
 */
export function useAccessorGroupsCsvExport(
  request: AccessorGroupRequest,
  groupsQuery: AccessorGroupsQuery,
) {
  const synapseContext = useSynapseContext()
  const queryClient = useQueryClient()
  // The request is compared by value: its object may be rebuilt for the same filters
  const requestHash = hashKey([request])
  const requestHashRef = useRef(requestHash)
  // An export belongs to the generation it started in; `clear` and unmount start a new one
  const exportGenerationRef = useRef(0)
  const { mutate, data, isPending, error, reset } = useMutation<
    CsvExport,
    Error
  >({
    mutationFn: async () => {
      const generation = exportGenerationRef.current
      const exportedRequestHash = requestHashRef.current
      const throwIfCancelled = () => {
        if (
          exportGenerationRef.current !== generation ||
          requestHashRef.current !== exportedRequestHash
        ) {
          throw new CancelledError()
        }
      }
      let pages = groupsQuery.data?.pages ?? []
      let { dataUpdatedAt } = groupsQuery
      while (pages.at(-1)?.nextPageToken) {
        // Each page's request needs the previous page's token. A refetch in flight (e.g. after a revoke) is joined:
        // cancelling it would append the next page to the stale pages, whose offsets no longer match the list
        // oxlint-disable-next-line no-await-in-loop
        const next = await groupsQuery.fetchNextPage({
          throwOnError: true,
          cancelRefetch: false,
        })
        // After a new request, the query's next page would be the new list's
        throwIfCancelled()
        pages = next.data?.pages ?? []
        dataUpdatedAt = next.dataUpdatedAt
      }
      const groups = pages.flatMap(page => page.results ?? [])
      const principalIds = getAccessorGroupPrincipalIds(groups)
      const headers =
        principalIds.length === 0
          ? []
          : await queryClient.query(
              getUserGroupHeadersQuery(principalIds, {
                ...synapseContext,
                queryClient,
              }),
            )
      const userNames = new Map(
        headers.map(header => [header.ownerId, header.userName]),
      )
      // No one would revoke the URL of a cancelled export
      throwIfCancelled()
      const csv = getAccessorGroupsCsv(groups, userNames)
      return {
        url: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })),
        dataUpdatedAt,
        requestHash: exportedRequestHash,
      }
    },
  })

  const url = data?.url
  useEffect(() => {
    if (!url) {
      return undefined
    }
    return () => URL.revokeObjectURL(url)
  }, [url])

  // A running export of the previous request is cancelled; its rejection belongs to no one
  useEffect(() => {
    if (requestHashRef.current !== requestHash) {
      requestHashRef.current = requestHash
      reset()
    }
  }, [requestHash, reset])

  const isStale =
    data !== undefined &&
    (data.requestHash !== requestHash ||
      data.dataUpdatedAt !== groupsQuery.dataUpdatedAt)
  useEffect(() => {
    if (isStale) {
      reset()
    }
  }, [isStale, reset])

  useEffect(
    () => () => {
      exportGenerationRef.current += 1
    },
    [],
  )

  return {
    csvUrl: isStale ? undefined : url,
    exportCsv: () => mutate(),
    isExporting: isPending,
    error,
    clear: () => {
      exportGenerationRef.current += 1
      reset()
    },
  }
}
