import { ErrorBanner } from '@/components/error/ErrorBanner'
import { UserBadge } from '@/components/UserCard/UserBadge'
import { useGetUserGroupHeaders } from '@/synapse-queries/user/useUserGroupHeader'
import { useGetWikiHistoryInfinite } from '@/synapse-queries/wiki/useWikiNavigation'
import type { WikiPageReference } from '@/synapse-queries/wiki/WikiPageReference'
import { formatDate } from '@/utils/functions/DateFormatter'
import {
  Box,
  Button,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { keepPreviousData } from '@tanstack/react-query'
import dayjs from 'dayjs'
import { useMemo, useState } from 'react'
import { RestoreWikiVersion } from './RestoreWikiVersion'

export const WIKI_HISTORY_CURRENT_LABEL = '(Current Wiki)'

const LOADING_ROW_COUNT = 3

export type WikiHistoryProps = {
  wikiPage: WikiPageReference
  /** The version on display, highlighted in the table. */
  selectedVersion?: string
  /** Called with the version to preview. */
  onSelectVersion: (version: string) => void
  /** Whether the reader may edit the wiki, and so restore an old version. */
  canEdit?: boolean
  /** Called once an old version has been restored, which makes it the current version. */
  onRestored?: () => void
}

/**
 * The versions of a wiki page, newest first, each of which but the current one can be previewed, and for editors
 * restored.
 */
export function WikiHistory(props: WikiHistoryProps) {
  const {
    wikiPage,
    selectedVersion,
    onSelectVersion,
    canEdit = false,
    onRestored,
  } = props
  const [versionToRestore, setVersionToRestore] = useState<string>()
  const {
    data,
    isLoading,
    error,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useGetWikiHistoryInfinite(wikiPage)

  const snapshots = useMemo(
    () => data?.pages.flatMap(page => page.results ?? []) ?? [],
    [data],
  )
  const currentVersion = snapshots[0]?.version
  const modifiedByIds = useMemo(
    () => [...new Set(snapshots.flatMap(({ modifiedBy }) => modifiedBy ?? []))],
    [snapshots],
  )
  // One batch request warms the cache each badge reads from, instead of a request per row
  const userGroupHeadersQuery = useGetUserGroupHeaders(modifiedByIds, {
    enabled: modifiedByIds.length > 0,
    placeholderData: keepPreviousData,
  })
  const loadedUserIds = useMemo(
    () =>
      new Set(userGroupHeadersQuery.data?.map(header => header.ownerId) ?? []),
    [userGroupHeadersQuery.data],
  )
  // A badge waits for the batch; once it has settled, a user it didn't return is loaded by the badge itself
  const isUserReady = (userId?: string) =>
    !userId || loadedUserIds.has(userId) || !userGroupHeadersQuery.isFetching

  if (isLoading) {
    return (
      <Box aria-busy="true">
        {Array.from({ length: LOADING_ROW_COUNT }, (_, index) => (
          <Skeleton key={index} height={36} />
        ))}
      </Box>
    )
  }

  return (
    <Box>
      {data && snapshots.length === 0 && (
        <Typography variant="body2">This wiki page has no history.</Typography>
      )}
      {snapshots.length > 0 && (
        <Table size="small" aria-label="Wiki revision history">
          <TableHead>
            <TableRow>
              <TableCell>Version</TableCell>
              <TableCell>Modified By</TableCell>
              <TableCell>Modified On</TableCell>
              <TableCell>Preview</TableCell>
              {canEdit && <TableCell>Restore</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {snapshots.map(({ version, modifiedBy, modifiedOn }) => {
              const isSelected = version === selectedVersion
              return (
                <TableRow
                  key={version}
                  selected={isSelected}
                  aria-current={isSelected || undefined}
                >
                  <TableCell>{version}</TableCell>
                  <TableCell>
                    {isUserReady(modifiedBy) ? (
                      <UserBadge userId={modifiedBy} />
                    ) : (
                      <Skeleton width={100} />
                    )}
                  </TableCell>
                  <TableCell>
                    {modifiedOn && formatDate(dayjs(modifiedOn))}
                  </TableCell>
                  {version === currentVersion ? (
                    // The current version can be neither previewed nor restored
                    <TableCell colSpan={canEdit ? 2 : 1}>
                      {WIKI_HISTORY_CURRENT_LABEL}
                    </TableCell>
                  ) : (
                    <>
                      <TableCell>
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => version && onSelectVersion(version)}
                        >
                          Preview
                        </Button>
                      </TableCell>
                      {canEdit && (
                        <TableCell>
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={() => setVersionToRestore(version)}
                          >
                            Restore
                          </Button>
                        </TableCell>
                      )}
                    </>
                  )}
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}
      {canEdit && (
        <RestoreWikiVersion
          wikiPage={wikiPage}
          version={versionToRestore}
          onClose={() => setVersionToRestore(undefined)}
          onRestored={() => onRestored?.()}
        />
      )}
      {error && <ErrorBanner error={error} />}
      {hasNextPage && (
        <Button
          sx={{ mt: 1 }}
          variant="outlined"
          onClick={() => void fetchNextPage()}
          loading={isFetchingNextPage}
        >
          Load more history
        </Button>
      )}
    </Box>
  )
}

export default WikiHistory
