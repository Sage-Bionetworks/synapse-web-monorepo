import DateTimePicker from '@/components/DateTimePicker/DateTimePicker'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import PlacePageLayout from '@/components/layout/PlacePageLayout'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import UserSearchBox from '@/components/UserSearchBox/UserSearchBox'
import { useListAccessorGroupsInfinite } from '@/synapse-queries/dataaccess/useActReview'
import { useDocumentMetadata } from '@/utils/context/DocumentMetadataContext'
import {
  ACT_DATA_ACCESS_SUBMISSION_DASHBOARD_PATH,
  AccessorGroupFilters,
  getActAccessApprovalsPath,
} from '@/utils/places/ActPlaceToken'
import Clear from '@mui/icons-material/Clear'
import {
  Box,
  Button,
  Chip,
  Grid,
  IconButton,
  Link,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { TYPE_FILTER } from '@sage-bionetworks/synapse-types'
import { ReactNode, useMemo, useState } from 'react'
import dayjs from 'dayjs'
import { Link as RouterLink, useNavigate } from 'react-router'
import AccessorGroupRow from './AccessorGroupRow'
import AccessRequirementCardById from './AccessRequirementCardById'
import {
  ACCESSOR_FILTER_LABEL,
  ACT_DASHBOARD_LINK_TEXT,
  HIDE_AR_TEXT,
  LOAD_MORE_TEXT,
  SHOW_AR_TEXT,
  USER_FILTER_PLACEHOLDER,
} from './governanceTexts'
import { useAccessorGroupsCsvExport } from './useAccessorGroupsCsvExport'

export type AccessorGroupsPageProps = { filters: AccessorGroupFilters }

export const REVIEW_CURRENT_ACCESS_TITLE = 'Review Current Access'
export const EXPAND_SEARCH_TEXT = 'Expand search to all Access Requirements'
export const SUBMITTER_FILTER_LABEL = 'Submitter Filter'
export const EXPIRES_FILTER_LABEL = 'Expires...'
export const EXPIRES_BEFORE_LABEL = 'before'
export const CLEAR_EXPIRES_BEFORE_LABEL = 'Clear expiration filter'
export const EXPORT_CSV_TEXT = 'Export CSV'
export const DOWNLOAD_CSV_TEXT = 'Download CSV'
export const ACCESSOR_GROUPS_CSV_FILE_NAME = 'accessors.csv'
const SUBMITTER_FILTER_INPUT_ID = 'submitter-filter'
const ACCESSOR_FILTER_INPUT_ID = 'accessor-filter'

function AccessRequirementFilter({
  accessRequirementId,
  onExpandSearch,
}: {
  accessRequirementId: string
  onExpandSearch: () => void
}) {
  const [isVisible, setIsVisible] = useState(false)
  return (
    <Stack sx={{ gap: 1 }}>
      <Stack direction="row" sx={{ gap: 1 }}>
        <Button variant="outlined" onClick={() => setIsVisible(v => !v)}>
          {isVisible ? HIDE_AR_TEXT : SHOW_AR_TEXT}
        </Button>
        <Button variant="outlined" onClick={onExpandSearch}>
          {EXPAND_SEARCH_TEXT}
        </Button>
      </Stack>
      {isVisible && (
        <AccessRequirementCardById accessRequirementId={accessRequirementId} />
      )}
    </Stack>
  )
}

/**
 * The ACT's review of current access at an `ACTAccessApprovals:` place: accessor groups filtered by access requirement,
 * submitter, accessor and expiration, with revoke, notifications and CSV export.
 */
export default function AccessorGroupsPage({
  filters,
}: AccessorGroupsPageProps) {
  const navigate = useNavigate()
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
  const csvExport = useAccessorGroupsCsvExport(request, groupsQuery)

  const setFilters = (changes: Partial<AccessorGroupFilters>) => {
    csvExport.clear()
    void navigate(getActAccessApprovalsPath({ ...filters, ...changes }), {
      replace: true,
    })
  }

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

  // A user who may not review access (Synapse's 403) gets nothing to filter or export
  if (error && !data) {
    return renderPage(<ErrorBanner error={error} />)
  }

  return renderPage(
    <Stack sx={{ gap: 2 }}>
      {filters.accessRequirementId && (
        <AccessRequirementFilter
          accessRequirementId={filters.accessRequirementId}
          onExpandSearch={() => setFilters({ accessRequirementId: undefined })}
        />
      )}
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Typography component="label" htmlFor={SUBMITTER_FILTER_INPUT_ID}>
            {SUBMITTER_FILTER_LABEL}
          </Typography>
          <UserSearchBox
            inputId={SUBMITTER_FILTER_INPUT_ID}
            placeholder={USER_FILTER_PLACEHOLDER}
            typeFilter={TYPE_FILTER.USERS_ONLY}
            value={filters.submitterId ?? null}
            onChange={id => setFilters({ submitterId: id ?? undefined })}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Typography component="label" htmlFor={ACCESSOR_FILTER_INPUT_ID}>
            {ACCESSOR_FILTER_LABEL}
          </Typography>
          <UserSearchBox
            inputId={ACCESSOR_FILTER_INPUT_ID}
            placeholder={USER_FILTER_PLACEHOLDER}
            typeFilter={TYPE_FILTER.USERS_ONLY}
            value={filters.accessorId ?? null}
            onChange={id => setFilters({ accessorId: id ?? undefined })}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Typography>{EXPIRES_FILTER_LABEL}</Typography>
          <Stack direction="row" sx={{ alignItems: 'center' }}>
            <DateTimePicker
              label={EXPIRES_BEFORE_LABEL}
              value={
                filters.expiresBefore === undefined
                  ? null
                  : dayjs(filters.expiresBefore)
              }
              onAccept={value =>
                setFilters({ expiresBefore: value?.valueOf() ?? undefined })
              }
            />
            {filters.expiresBefore !== undefined && (
              <IconButton
                aria-label={CLEAR_EXPIRES_BEFORE_LABEL}
                onClick={() => setFilters({ expiresBefore: undefined })}
              >
                <Clear />
              </IconButton>
            )}
          </Stack>
        </Grid>
      </Grid>
      {csvExport.error && <ErrorBanner error={csvExport.error} />}
      <Box>
        {csvExport.csvUrl ? (
          <Button
            component={Link}
            href={csvExport.csvUrl}
            download={ACCESSOR_GROUPS_CSV_FILE_NAME}
            variant="outlined"
          >
            {DOWNLOAD_CSV_TEXT}
          </Button>
        ) : (
          <Button
            variant="outlined"
            loading={csvExport.isExporting}
            disabled={!data}
            onClick={csvExport.exportCsv}
          >
            {EXPORT_CSV_TEXT}
          </Button>
        )}
      </Box>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell />
            <TableCell>Submitted By</TableCell>
            <TableCell>Accessors</TableCell>
            <TableCell>Expires On</TableCell>
            <TableCell>Email</TableCell>
            <TableCell align="center">Menu</TableCell>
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
      {/* A failed export page is the export's error, shown with Export CSV */}
      {error && error !== csvExport.error && <ErrorBanner error={error} />}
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
