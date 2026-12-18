import {
  type QueryResultBundle,
  type SynapseClient,
  waitForAsyncResult,
} from '@sage-bionetworks/synapse-client'

const BUNDLE_MASK_QUERY_RESULTS = 0x1

/** What a table query's results hold: each row's values, in the order of the query's columns. */
export type TableQueryRows = {
  columnNames: string[]
  rows: (string | null | undefined)[][]
}

/**
 * Runs a SQL query on a table and waits for its results. A signal stops the query's requests, which rejects the
 * returned promise.
 */
export async function queryTableRows(
  client: SynapseClient,
  tableId: string,
  sql: string,
  options: { limit?: number; signal?: AbortSignal } = {},
): Promise<TableQueryRows> {
  const { limit, signal } = options
  const asyncJobId =
    await client.tableServicesClient.postRepoV1EntityIdTableQueryAsyncStart(
      {
        id: tableId,
        queryBundleRequest: {
          concreteType:
            'org.sagebionetworks.repo.model.table.QueryBundleRequest',
          entityId: tableId,
          partMask: BUNDLE_MASK_QUERY_RESULTS,
          query: { sql, limit },
        },
      },
      { signal },
    )
  const result = await waitForAsyncResult(() =>
    client.asynchronousJobServicesClient.getRepoV1AsynchronousJobJobId(
      { jobId: asyncJobId.token! },
      { signal },
    ),
  )
  const queryResults = (result.responseBody as QueryResultBundle | undefined)
    ?.queryResult?.queryResults
  return {
    columnNames: (queryResults?.headers ?? []).map(header => header.name ?? ''),
    rows: (queryResults?.rows ?? []).map(row => row.values ?? []),
  }
}
