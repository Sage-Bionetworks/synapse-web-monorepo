import { ReadyEntityPageTarget } from '@/components/entity/page/areas/EntityAreaProps'
import { TableArea } from '@/components/entity/page/entityPageAreas'
import { isVersionableEntity } from '@/utils/functions/EntityTypeUtils'
import { Query, QueryResultBundle } from '@sage-bionetworks/synapse-types'
import { useCallback, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import {
  decodeTableQueryHash,
  encodeTableQueryHash,
  getDefaultTableQuery,
  getQueryTargetPath,
  isSameTableQuery,
} from './tableQueryHash'

/** The query a table's tab shows, which its URL's hash names, and the results of the last query that succeeded */
export type TableEntityQueryState = {
  /** The query the results start from: the one the hash names, or the default query */
  initQuery: Query
  /** Incremented each time Back or Forward restores the hash's query; the query's UI is keyed by it to start over */
  restoreCount: number
  /** The query last asked for, which may still be running */
  currentQuery: Query
  /** The results of the last query that succeeded */
  resultBundle?: QueryResultBundle
  /** True until the results of `currentQuery` arrive */
  isQuerying: boolean
  /** Pass to the query's UI: called with the JSON of each query asked for */
  onQueryChange: (queryJson: string) => void
  /** Pass to the query's UI: called with the JSON of each query's results and of the query that produced them */
  onQueryResultBundleChange: (
    resultBundleJson: string,
    queryJson: string,
  ) => void
}

type QueryResult = {
  query: Query
  bundle: QueryResultBundle
  restoreCount: number
}

type RestoredQuery = {
  /** The hash the query was last read from or written to */
  hash: string
  initQuery: Query
  restoreCount: number
}

/**
 * The query of a table's Tables or Datasets tab, kept in the URL's hash as SynapseWebClient does (SWC-6854): each query
 * that succeeds adds a history entry naming it, unless it is the one the hash already names, and Back or Forward shows
 * the query of the hash they go to. The default query's entry has no hash. A query of another entity or version opens
 * its page (SWC-4942).
 */
export function useTableEntityQuery(
  target: ReadyEntityPageTarget,
  area: TableArea,
): TableEntityQueryState {
  const location = useLocation()
  const navigate = useNavigate()
  const { bundle, versionNumber, isCurrentVersion } = target
  const entityId = bundle.entity.id!
  const defaultQuery = useMemo(
    () => getDefaultTableQuery(entityId, versionNumber),
    [entityId, versionNumber],
  )

  const [restored, setRestored] = useState<RestoredQuery>(() => ({
    hash: location.hash,
    initQuery: decodeTableQueryHash(location.hash) ?? defaultQuery,
    restoreCount: 0,
  }))
  const [writtenHash, setWrittenHash] = useState<string>()
  if (location.hash !== restored.hash) {
    // The hash this hook just wrote names the query already shown; any other came from Back, Forward or a link. Once
    // shown, a written hash is like any other, so going Forward to it again shows its query.
    const isWrittenHash = location.hash === writtenHash
    setWrittenHash(undefined)
    setRestored(previous =>
      isWrittenHash
        ? { ...previous, hash: location.hash }
        : {
            hash: location.hash,
            initQuery: decodeTableQueryHash(location.hash) ?? defaultQuery,
            restoreCount: previous.restoreCount + 1,
          },
    )
  }
  const { initQuery, restoreCount } = restored

  const [requested, setRequested] = useState<{
    restoreCount: number
    query: Query
  }>()
  const [result, setResult] = useState<QueryResult>()
  const currentQuery =
    requested?.restoreCount === restoreCount ? requested.query : initQuery
  const currentResult =
    result?.restoreCount === restoreCount ? result : undefined

  const onQueryChange = useCallback(
    (queryJson: string) => {
      // QueryWrapper's reducer reports query changes during its render, so the state update waits for a microtask
      // (SWC-8210)
      queueMicrotask(() =>
        setRequested({ restoreCount, query: JSON.parse(queryJson) as Query }),
      )
    },
    [restoreCount],
  )

  // Read when results arrive, so that the callback keeps its identity as the hash and path change
  const locationRef = useRef(location)
  locationRef.current = location
  const currentVersionNumber =
    isCurrentVersion && isVersionableEntity(bundle.entity)
      ? bundle.entity.versionNumber
      : undefined
  const onQueryResultBundleChange = useCallback(
    (resultBundleJson: string, queryJson: string) => {
      const resultBundle = JSON.parse(resultBundleJson) as QueryResultBundle
      const query = JSON.parse(queryJson) as Query
      setResult({ restoreCount, query, bundle: resultBundle })
      const { pathname, search, hash: shownHash } = locationRef.current
      const hash = encodeTableQueryHash(query)
      const targetPath = getQueryTargetPath(
        resultBundle.queryResult?.queryResults.tableId,
        {
          entityId,
          versionNumber,
          currentVersionNumber,
          entityType: bundle.entityType,
          area,
        },
      )
      if (targetPath != null) {
        void navigate(targetPath + hash)
        return
      }
      // Writing the query already shown would add an entry that drops the Forward history. Queries are compared, not
      // tokens: SynapseWebClient writes its JSON differently, and a browser may escape a token.
      const shownQuery = decodeTableQueryHash(shownHash) ?? defaultQuery
      if (!isSameTableQuery(query, shownQuery)) {
        const newHash = isSameTableQuery(query, defaultQuery) ? '' : hash
        setWrittenHash(newHash)
        void navigate({ pathname, search, hash: newHash })
      }
    },
    [
      restoreCount,
      entityId,
      versionNumber,
      currentVersionNumber,
      bundle.entityType,
      area,
      defaultQuery,
      navigate,
    ],
  )

  return {
    initQuery,
    restoreCount,
    currentQuery,
    resultBundle: currentResult?.bundle,
    isQuerying:
      currentResult == null ||
      !isSameTableQuery(currentResult.query, currentQuery),
    onQueryChange,
    onQueryResultBundleChange,
  }
}
