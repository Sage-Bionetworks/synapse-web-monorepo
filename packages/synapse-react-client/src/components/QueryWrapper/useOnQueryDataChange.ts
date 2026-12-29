import { useDeepCompareEffectNoCheck } from 'use-deep-compare-effect'
import { useQuery } from '@tanstack/react-query'
import {
  QueryBundleRequest,
  QueryResultBundle,
} from '@sage-bionetworks/synapse-types'
import { BUNDLE_MASK_QUERY_RESULTS } from '@/utils/SynapseConstants'
import { useTableQueryUseQueryOptions } from './TableQueryUseQueryOptions'
import { useEffect, useRef, useState } from 'react'

type UseOnQueryDataChangeOptions = {
  queryBundleRequest: QueryBundleRequest
  /** Called with the results and the request that produced them */
  onChange: (data: QueryResultBundle, request: QueryBundleRequest) => void
  /** When false, the query data is not requested, and `onChange` is not called. Defaults to true. */
  isEnabled?: boolean
}

type RequestResults = {
  request: QueryBundleRequest
  bundle: QueryResultBundle
}

/**
 * Calls the onChange callback with the current QueryResultBundle when the data for the passed query changes, and when
 * a new request returns the same data
 * @param options
 */
export default function useOnQueryDataChange(
  options: UseOnQueryDataChangeOptions,
) {
  const { queryBundleRequest, onChange, isEnabled = true } = options
  const { rowDataQueryOptions, queryMetadataQueryOptions } =
    useTableQueryUseQueryOptions(queryBundleRequest, undefined, isEnabled)

  const { data: rowData, isLoading: rowDataIsLoading } = useQuery({
    ...rowDataQueryOptions,
    select: asyncJobResponse => asyncJobResponse.responseBody,
  })
  const { data: queryMetadata, isLoading: queryMetadataIsLoading } = useQuery(
    queryMetadataQueryOptions,
  )

  // The request is read when its data arrives, not tracked as a dependency: callers pass a new copy on every render
  const queryBundleRequestRef = useRef(queryBundleRequest)
  queryBundleRequestRef.current = queryBundleRequest

  // SWC requires the entire QueryResultBundle to enable editing table data, so merge the data back into one object before
  // passing it to the onChange callback. A request without rows produces a metadata-only bundle.
  const isRowDataRequested =
    (queryBundleRequest.partMask & BUNDLE_MASK_QUERY_RESULTS) !== 0
  const [results, setResults] = useState<RequestResults>()
  useEffect(() => {
    if (
      isEnabled &&
      (rowData || !isRowDataRequested) &&
      queryMetadata &&
      !rowDataIsLoading &&
      !queryMetadataIsLoading
    ) {
      setResults({
        request: queryBundleRequestRef.current,
        bundle: {
          ...queryMetadata,
          ...rowData,
        },
      })
    }
  }, [
    isEnabled,
    isRowDataRequested,
    queryMetadata,
    queryMetadataIsLoading,
    rowData,
    rowDataIsLoading,
  ])

  // Use a ref so we always call the latest onChange without including it in the
  // effect dependency array. Including a frequently-recreated callback in deps
  // causes the effect to re-fire on every render, creating an infinite loop when
  // the parent updates state inside the callback.
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  // results is sometimes undefined, which useDeepCompareEffect doesn't like, so use useDeepCompareEffectNoCheck instead.
  // Comparing the request too reports a new query whose results are the same as the last one's.
  useDeepCompareEffectNoCheck(() => {
    if (results) {
      onChangeRef.current(results.bundle, results.request)
    }
  }, [results])
}
