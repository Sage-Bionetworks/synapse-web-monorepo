import { ErrorBanner } from '@/components/error/ErrorBanner'
import PlacePageLayout from '@/components/layout/PlacePageLayout'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { UserBadge } from '@/components/UserCard/UserBadge'
import UserSearchBox from '@/components/UserSearchBox/UserSearchBox'
import { useListVerificationSubmissionsInfinite } from '@/synapse-queries/verificationSubmission/useVerificationSubmission'
import { useDocumentMetadata } from '@/utils/context/DocumentMetadataContext'
import { useFetchNextPageWhenInView } from '@/utils/hooks/useFetchNextPageWhenInView'
import {
  getActPath,
  ProfileValidationFilters,
} from '@/utils/places/ActPlaceToken'
import Close from '@mui/icons-material/Close'
import {
  Box,
  Button,
  Grid,
  IconButton,
  Menu,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { VerificationStateEnum } from '@sage-bionetworks/synapse-client'
import { TYPE_FILTER } from '@sage-bionetworks/synapse-types'
import { ReactNode, useState } from 'react'
import { useNavigate } from 'react-router'
import {
  STATE_FILTER_LABEL,
  STATE_FILTER_PLACEHOLDER,
  USER_FILTER_PLACEHOLDER,
} from './governanceTexts'
import ProfileValidationSubmissionRow, {
  HIDDEN_ON_XS_SX,
} from './ProfileValidationSubmissionRow'

export type ProfileValidationSubmissionsPageProps = {
  filters: ProfileValidationFilters
}

export const PROFILE_VALIDATION_SUBMISSIONS_TITLE =
  'Profile Validation Submissions'
export const USER_FILTER_TITLE = 'User Filter'
export const CLEAR_STATE_FILTER_LABEL = 'Clear state filter'
export const CLEAR_USER_FILTER_LABEL = 'Clear user filter'
export const PROFILE_VALIDATION_COLUMNS: {
  name: string
  hiddenOnXs?: true
}[] = [
  { name: 'State', hiddenOnXs: true },
  { name: 'User ID' },
  { name: 'First name', hiddenOnXs: true },
  { name: 'Last name', hiddenOnXs: true },
  { name: 'Organization', hiddenOnXs: true },
  { name: 'Location', hiddenOnXs: true },
  { name: 'ORCID', hiddenOnXs: true },
  { name: 'Email(s)' },
  { name: 'Evidence' },
  { name: 'Reason' },
  { name: 'Actions' },
]

type FilterPanelProps = {
  title: string
  clearLabel: string
  /** The filter's current value; the clear button shows only when there is one */
  current?: ReactNode
  onClear: () => void
  children: ReactNode
}

function FilterPanel({
  title,
  clearLabel,
  current,
  onClear,
  children,
}: FilterPanelProps) {
  return (
    <Paper variant="outlined" component="section" sx={{ p: 2, height: '100%' }}>
      <Stack
        direction="row"
        sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1 }}
      >
        <Typography variant="headline3" component="h3">
          {title}
        </Typography>
        {current && (
          <IconButton size="small" aria-label={clearLabel} onClick={onClear}>
            <Close fontSize="small" />
          </IconButton>
        )}
      </Stack>
      <Box sx={{ minHeight: 24, mb: 1 }}>{current}</Box>
      {children}
    </Paper>
  )
}

/**
 * The ACT's list of profile validation submissions at the `ACT:` place, filtered by state and submitter, where a
 * reviewer approves, rejects or suspends each one. Filter changes replace the place's URL.
 */
export default function ProfileValidationSubmissionsPage({
  filters,
}: ProfileValidationSubmissionsPageProps) {
  const navigate = useNavigate()
  const [stateMenuAnchor, setStateMenuAnchor] = useState<HTMLElement | null>(
    null,
  )
  useDocumentMetadata({ title: PROFILE_VALIDATION_SUBMISSIONS_TITLE })

  const {
    data,
    isLoading,
    error,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useListVerificationSubmissionsInfinite(filters)
  const loadMoreRef = useFetchNextPageWhenInView({
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  })
  const submissions = data?.pages.flatMap(page => page.results ?? []) ?? []

  const setFilters = (newFilters: ProfileValidationFilters) => {
    void navigate(getActPath(newFilters), { replace: true })
  }

  return (
    <PlacePageLayout header={{ title: PROFILE_VALIDATION_SUBMISSIONS_TITLE }}>
      <Stack sx={{ gap: 3 }}>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <FilterPanel
              title={STATE_FILTER_LABEL}
              clearLabel={CLEAR_STATE_FILTER_LABEL}
              current={filters.state}
              onClear={() => setFilters({ ...filters, state: undefined })}
            >
              <Button
                variant="outlined"
                aria-haspopup="menu"
                onClick={event => setStateMenuAnchor(event.currentTarget)}
              >
                {STATE_FILTER_PLACEHOLDER}
              </Button>
              <Menu
                anchorEl={stateMenuAnchor}
                open={Boolean(stateMenuAnchor)}
                onClose={() => setStateMenuAnchor(null)}
              >
                {Object.values(VerificationStateEnum).map(state => (
                  <MenuItem
                    key={state}
                    selected={state === filters.state}
                    onClick={() => {
                      setStateMenuAnchor(null)
                      setFilters({ ...filters, state })
                    }}
                  >
                    {state}
                  </MenuItem>
                ))}
              </Menu>
            </FilterPanel>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <FilterPanel
              title={USER_FILTER_TITLE}
              clearLabel={CLEAR_USER_FILTER_LABEL}
              current={
                filters.submitterId && (
                  <UserBadge userId={filters.submitterId} />
                )
              }
              onClear={() => setFilters({ ...filters, submitterId: undefined })}
            >
              <UserSearchBox
                value={null}
                typeFilter={TYPE_FILTER.USERS_ONLY}
                placeholder={USER_FILTER_PLACEHOLDER}
                onChange={principalId => {
                  if (principalId) {
                    setFilters({ ...filters, submitterId: principalId })
                  }
                }}
              />
            </FilterPanel>
          </Grid>
        </Grid>
        {isLoading ? (
          <SynapseSpinner />
        ) : (
          <>
            {data && (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      {PROFILE_VALIDATION_COLUMNS.map(
                        ({ name, hiddenOnXs }) => (
                          <TableCell
                            key={name}
                            sx={hiddenOnXs ? HIDDEN_ON_XS_SX : undefined}
                          >
                            {name}
                          </TableCell>
                        ),
                      )}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {submissions.map(submission => (
                      <ProfileValidationSubmissionRow
                        key={submission.id}
                        submission={submission}
                      />
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
            {error && <ErrorBanner error={error} />}
            {/* Without the error check, a failing next page would be requested again each time the previous request settles, for as long as the sentinel stays in view. */}
            {hasNextPage && !error && (
              <Box ref={loadMoreRef}>
                {isFetchingNextPage && <SynapseSpinner />}
              </Box>
            )}
          </>
        )}
      </Stack>
    </PlacePageLayout>
  )
}
