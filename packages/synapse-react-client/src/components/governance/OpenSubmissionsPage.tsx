import { ErrorBanner } from '@/components/error/ErrorBanner'
import AccessRequirementCard from '@/components/governance/AccessRequirementCard'
import {
  getWrongTypeText,
  LOAD_MORE_TEXT,
} from '@/components/governance/governanceTexts'
import PlacePageLayout from '@/components/layout/PlacePageLayout'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { useGetGeneratedAccessRequirement } from '@/synapse-queries/dataaccess/useAccessRequirementManagement'
import { useGetOpenSubmissionsInfinite } from '@/synapse-queries/dataaccess/useActReview'
import { useDocumentMetadata } from '@/utils/context/DocumentMetadataContext'
import { Box, Button, Chip, Stack, Typography } from '@mui/material'
import {
  OpenSubmission,
  instanceOfManagedACTAccessRequirement,
} from '@sage-bionetworks/synapse-client'
import { useInView } from 'react-intersection-observer'

export const OPEN_SUBMISSIONS_TITLE = 'Data Access Submission Dashboard'
export const NO_OPEN_SUBMISSIONS_TEXT =
  'There is no new Data Access Submissions.'

export function getRequestCountText(count: number): string {
  return `${count} requests`
}

function OpenSubmissionItem({
  openSubmission,
}: {
  openSubmission: OpenSubmission
}) {
  const accessRequirementId = openSubmission.accessRequirementId ?? ''
  // Each card loads its access requirement, and the card its own data, only once it scrolls into view
  const { ref, inView } = useInView({ triggerOnce: true })
  const { data: accessRequirement, error } = useGetGeneratedAccessRequirement(
    accessRequirementId,
    { enabled: inView },
  )
  return (
    <Stack ref={ref} sx={{ gap: 1 }}>
      <Box>
        <Chip
          color="secondary"
          label={getRequestCountText(
            openSubmission.numberOfSubmittedSubmission ?? 0,
          )}
        />
      </Box>
      {error && <ErrorBanner error={error} />}
      {!accessRequirement && !error && <SynapseSpinner />}
      {accessRequirement &&
        (instanceOfManagedACTAccessRequirement(accessRequirement) ? (
          <AccessRequirementCard accessRequirement={accessRequirement} />
        ) : (
          <ErrorBanner
            error={getWrongTypeText(accessRequirement.concreteType)}
          />
        ))}
    </Stack>
  )
}

/** The `ACTDataAccessSubmissionDashboard:` place: each access requirement with submissions waiting for review */
export default function OpenSubmissionsPage() {
  useDocumentMetadata({ title: OPEN_SUBMISSIONS_TITLE })
  const { data, error, isLoading, hasNextPage, fetchNextPage, isFetching } =
    useGetOpenSubmissionsInfinite()
  const openSubmissions =
    data?.pages.flatMap(page => page.openSubmissionList ?? []) ?? []

  return (
    <PlacePageLayout header={{ title: OPEN_SUBMISSIONS_TITLE }}>
      <Stack sx={{ gap: 3 }}>
        {error && <ErrorBanner error={error} />}
        {isLoading && <SynapseSpinner />}
        {data && openSubmissions.length === 0 && (
          <Typography variant="body1">{NO_OPEN_SUBMISSIONS_TEXT}</Typography>
        )}
        {openSubmissions.map(openSubmission => (
          <OpenSubmissionItem
            key={openSubmission.accessRequirementId}
            openSubmission={openSubmission}
          />
        ))}
        {hasNextPage && (
          <Box>
            <Button
              variant="outlined"
              disabled={isFetching}
              onClick={() => void fetchNextPage()}
            >
              {LOAD_MORE_TEXT}
            </Button>
          </Box>
        )}
      </Stack>
    </PlacePageLayout>
  )
}
