import { Alert, Button, Skeleton, Typography } from '@mui/material'
import { SynapseClientError } from '@sage-bionetworks/synapse-client'
import { Table } from '@tanstack/react-table'
import StyledTanStackTable from './StyledTanStackTable'

export type InfiniteTanStackTableContentProps<T> = {
  /** A table whose rows are every loaded page's items. */
  table: Table<T>
  /** The infinite query that loads the pages. */
  query: {
    data: unknown
    isLoading: boolean
    error: SynapseClientError | null
    hasNextPage: boolean
    isFetchingNextPage: boolean
    fetchNextPage: () => Promise<unknown>
  }
  /** Shown when the query loaded no rows. */
  emptyMessage: string
  /** Heads the error the query failed with. */
  errorTitle: string
}

/**
 * The body of a table whose rows an infinite query loads: a placeholder while the first page loads,
 * the error when no page loaded, `emptyMessage` when there are no rows, and otherwise the rows with
 * a "Load more" button while there are more pages.
 */
export function InfiniteTanStackTableContent<T>(
  props: InfiniteTanStackTableContentProps<T>,
) {
  const { table, query, emptyMessage, errorTitle } = props
  const {
    data,
    isLoading,
    error,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = query

  const errorAlert = error && (
    <Alert severity={'error'}>
      <strong>{errorTitle}</strong>
      <br />
      {error.reason}
    </Alert>
  )

  if (isLoading) {
    return <Skeleton variant={'rectangular'} height={200} />
  }
  if (error && !data) {
    return errorAlert
  }
  if (table.getCoreRowModel().rows.length === 0) {
    return (
      <Typography variant={'body1'} sx={{ textAlign: 'center', my: 2 }}>
        {emptyMessage}
      </Typography>
    )
  }
  return (
    <>
      <StyledTanStackTable
        table={table}
        styledTableContainerProps={{ sx: { my: 2 } }}
      />
      {/* A failed "Load more" keeps the loaded rows; clicking "Load more" again retries */}
      {errorAlert}
      {hasNextPage && (
        <Button
          variant={'outlined'}
          disabled={isFetchingNextPage}
          onClick={() => void fetchNextPage()}
          sx={{ alignSelf: 'flex-start' }}
        >
          Load more
        </Button>
      )}
    </>
  )
}

export default InfiniteTanStackTableContent
