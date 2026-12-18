import { ErrorBanner } from '@/components/error/ErrorBanner'
import PlacePageLayout from '@/components/layout/PlacePageLayout'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import {
  useGetAccessRequirementPermissions,
  useGetGeneratedAccessRequirement,
  useGetSubmissionForThread,
} from '@/synapse-queries/dataaccess/useAccessRequirementManagement'
import { useDocumentMetadata } from '@/utils/context/DocumentMetadataContext'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { getDataAccessManagementSubmissionPath } from '@/components/dataaccess/ReviewerDashboardPaths'
import { AccessRequirementPlace } from '@/utils/places/AccessRequirementPlaceToken'
import { Navigate } from 'react-router'
import AccessRequirementCard from './AccessRequirementCard'
import { INVALID_AR_ID_TEXT } from './governanceTexts'

export const ACCESS_REQUIREMENT_TITLE = 'Access Requirement'

export type AccessRequirementPageProps = {
  place: AccessRequirementPlace
}

/**
 * One access requirement at an `AccessRequirement:` place. A link to a submission's discussion thread (from a
 * notification email) takes a reviewer of the requirement to the submission instead.
 */
export default function AccessRequirementPage({
  place,
}: AccessRequirementPageProps) {
  const { accessRequirementId = '', subject, threadId = '' } = place
  const { isAuthenticated } = useSynapseContext()
  const isThreadLink = Boolean(accessRequirementId && threadId)
  const { data: permissions, error: permissionsError } =
    useGetAccessRequirementPermissions(accessRequirementId, {
      enabled: isThreadLink && isAuthenticated,
    })
  const canReviewSubmissions = Boolean(permissions?.canReviewSubmissions)
  const { data: threadSubmission, error: threadSubmissionError } =
    useGetSubmissionForThread(threadId, {
      enabled: isThreadLink && canReviewSubmissions,
    })
  const { data: accessRequirement, error: accessRequirementError } =
    useGetGeneratedAccessRequirement(accessRequirementId, {
      enabled: Boolean(accessRequirementId),
    })
  // Reviewers wait for their submission; anyone else sees the requirement
  const isWaitingForRedirect =
    isThreadLink &&
    isAuthenticated &&
    (permissions === undefined || (canReviewSubmissions && !threadSubmission))
  const title = accessRequirement?.name
    ? `${ACCESS_REQUIREMENT_TITLE}: ${accessRequirement.name}`
    : ACCESS_REQUIREMENT_TITLE
  useDocumentMetadata({ title })

  if (!accessRequirementId) {
    return <ErrorBanner error={INVALID_AR_ID_TEXT} />
  }
  const error =
    permissionsError ?? threadSubmissionError ?? accessRequirementError
  if (error) {
    return <ErrorBanner error={error} />
  }
  if (threadSubmission?.id) {
    return (
      <Navigate
        to={getDataAccessManagementSubmissionPath(threadSubmission.id)}
        replace
      />
    )
  }
  if (isWaitingForRedirect || !accessRequirement) {
    return <SynapseSpinner />
  }
  return (
    <PlacePageLayout header={{ title }}>
      <AccessRequirementCard
        accessRequirement={accessRequirement}
        subject={subject}
      />
    </PlacePageLayout>
  )
}
