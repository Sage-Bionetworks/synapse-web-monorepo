import { ErrorBanner } from '@/components/error/ErrorBanner'
import PlacePageLayout from '@/components/layout/PlacePageLayout'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { useListVerificationSubmissionsInfinite } from '@/synapse-queries/verificationSubmission/useVerificationSubmission'
import { useDocumentMetadata } from '@/utils/context/DocumentMetadataContext'
import { useFetchNextPageWhenInView } from '@/utils/hooks/useFetchNextPageWhenInView'
import { ProfileValidationFilters } from '@/utils/places/ActPlaceToken'
import {
  Box,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material'
import ProfileValidationSubmissionRow, {
  HIDDEN_ON_XS_SX,
} from './ProfileValidationSubmissionRow'

export type ProfileValidationSubmissionsPageProps = {
  filters: ProfileValidationFilters
}

export const PROFILE_VALIDATION_SUBMISSIONS_TITLE =
  'Profile Validation Submissions'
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

/**
 * The ACT's list of profile validation submissions at the `ACT:` place, filtered by the state and submitter in
 * its URL.
 */
export default function ProfileValidationSubmissionsPage({
  filters,
}: ProfileValidationSubmissionsPageProps) {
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

  return (
    <PlacePageLayout header={{ title: PROFILE_VALIDATION_SUBMISSIONS_TITLE }}>
      <Stack sx={{ gap: 3 }}>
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
