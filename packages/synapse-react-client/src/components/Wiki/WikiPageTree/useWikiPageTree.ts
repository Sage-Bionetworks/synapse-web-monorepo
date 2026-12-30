import {
  useGetWikiHeaderTree,
  useGetWikiOrderHint,
} from '@/synapse-queries/wiki/useWikiNavigation'
import { ObjectType } from '@sage-bionetworks/synapse-types'
import { useMemo } from 'react'
import {
  buildWikiTree,
  sortWikiHeadersByOrderHint,
  WikiTreeNode,
} from './wikiTree'

export type WikiPageTreeResult = {
  /** The wiki's root page with its subpages, in the order its editors chose; undefined while loading or on error */
  root?: WikiTreeNode
  isLoading: boolean
}

/**
 * The page tree of a project's or folder's wiki. The header tree and the order hint load in parallel; without an order
 * hint, the pages keep the repository's order.
 */
export function useWikiPageTree(
  entityId: string,
  { enabled = true }: { enabled?: boolean } = {},
): WikiPageTreeResult {
  const headerTreeQuery = useGetWikiHeaderTree(ObjectType.ENTITY, entityId, {
    enabled,
  })
  const orderHintQuery = useGetWikiOrderHint(entityId, { enabled })
  const headers = headerTreeQuery.data
  const idList = orderHintQuery.data?.idList
  const root = useMemo(
    () => headers && buildWikiTree(sortWikiHeadersByOrderHint(headers, idList)),
    [headers, idList],
  )
  return {
    root,
    isLoading: headerTreeQuery.isLoading || orderHintQuery.isLoading,
  }
}
