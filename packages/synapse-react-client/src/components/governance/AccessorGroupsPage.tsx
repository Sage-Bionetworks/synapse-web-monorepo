import { ErrorBanner } from '@/components/error/ErrorBanner'
import PlacePageLayout from '@/components/layout/PlacePageLayout'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { useListAccessorGroupsInfinite } from '@/synapse-queries/dataaccess/useActReview'
import { useDocumentMetadata } from '@/utils/context/DocumentMetadataContext'
import {
  ACT_DATA_ACCESS_SUBMISSION_DASHBOARD_PATH,
  AccessorGroupFilters,
} from '@/utils/places/ActPlaceToken'
import {
  Box,
  Button,
  Chip,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@mui/material'
import { ReactNode, useMemo } from 'react'
import { Link as RouterLink } from 'react-router'
import AccessorGroupRow from './AccessorGroupRow'
import { ACT_DASHBOARD_LINK_TEXT, LOAD_MORE_TEXT } from './governanceTexts'

export type AccessorGroupsPageProps = { filters: AccessorGroupFilters }

export const REVIEW_CURRENT_ACCESS_TITLE = 'Review Current Access'

/**
 * The ACT's review of current access at an `ACTAccessApprovals:` place: accessor groups filtered by the access
 * requirement, submitter, accessor and expiration of its URL, with revoke.
 */
export default function AccessorGroupsPage({
  filters,
}: AccessorGroupsPageProps) {
  useDocumentMetadata({ title: REVIEW_CURRENT_ACCESS_TITLE })
  const request = useMemo(
    () => ({
      accessRequirementId: filters.accessRequirementId,
      submitterId: filters.submitterId,
      accessorId: filters.accessorId,
      expireBefore:
        filters.expiresBefore === undefined
          ? undefined
          : new Date(filters.expiresBefore).toISOString(),
    }),
    [filters],
  )
  const groupsQuery = useListAccessorGroupsInfinite(request)
  const {
    data,
    error,
    isLoading,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = groupsQuery
  const groups = useMemo(
    () => data?.pages.flatMap(page => page.results ?? []) ?? [],
    [data],
  )

  const renderPage = (content: ReactNode) => (
    <PlacePageLayout
      header={{
        title: (
          <Stack
            direction="row"
            sx={{ alignItems: 'center', gap: 2, flexWrap: 'wrap' }}
          >
            {REVIEW_CURRENT_ACCESS_TITLE}
            <Chip
              component={RouterLink}
              to={ACT_DATA_ACCESS_SUBMISSION_DASHBOARD_PATH}
              label={ACT_DASHBOARD_LINK_TEXT}
              clickable
            />
          </Stack>
        ),
      }}
    >
      {content}
    </PlacePageLayout>
  )

  // A user who may not review access (Synapse's 403) gets no list
  if (error && !data) {
    return renderPage(<ErrorBanner error={error} />)
  }

  return renderPage(
    <Stack sx={{ gap: 2 }}>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell />
            <TableCell>Submitted By</TableCell>
            <TableCell>Accessors</TableCell>
            <TableCell>Expires On</TableCell>
            <TableCell>Email</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {groups.map(group => (
            <AccessorGroupRow
              key={`${group.accessRequirementId}-${group.submitterId}`}
              accessorGroup={group}
            />
          ))}
        </TableBody>
      </Table>
      {isLoading && <SynapseSpinner />}
      {error && <ErrorBanner error={error} />}
      {hasNextPage && (
        <Box>
          <Button
            variant="outlined"
            loading={isFetchingNextPage}
            onClick={() => void fetchNextPage()}
          >
            {LOAD_MORE_TEXT}
          </Button>
        </Box>
      )}
    </Stack>,
  )
}
