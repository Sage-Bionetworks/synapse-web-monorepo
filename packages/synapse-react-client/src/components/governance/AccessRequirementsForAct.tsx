import { CreateOrUpdateAccessRequirementWizard } from '@/components/CreateOrUpdateAccessRequirementWizard/CreateOrUpdateAccessRequirementWizard'
import { EntityLink } from '@/components/EntityLink'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import PlacePageLayout from '@/components/layout/PlacePageLayout'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import {
  useGetAccessApprovalInfo,
  useGetSubjectAccessRequirements,
  useInvalidateAccessRequirementQueries,
} from '@/synapse-queries/dataaccess/useAccessRequirementManagement'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  AccessRequirementSubject,
  getAccessRequirementPath,
} from '@/utils/places/AccessRequirementPlaceToken'
import Add from '@mui/icons-material/Add'
import { Box, Button, Stack, Typography } from '@mui/material'
import {
  AccessRequirement,
  BatchAccessApprovalInfoResponse,
  RestrictableObjectType,
} from '@sage-bionetworks/synapse-client'
import { RestrictableObjectType as LegacyRestrictableObjectType } from '@sage-bionetworks/synapse-types'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import AccessRequirementCard from './AccessRequirementCard'
import TeamPlaceLink from './TeamPlaceLink'

export const ALL_CONDITIONS_FOR_TEXT = 'All conditions for'
export const CREATE_AR_BUTTON_TEXT = 'Create New Access Requirement'
export const NO_ACCESS_REQUIREMENTS_TEXT = 'No access requirements found'

export type AccessRequirementsForActProps = {
  subject: AccessRequirementSubject
}

/** The access requirements the user has not met, then those they have; all are unmet when there is no approval info */
export function sortUnmetBeforeMet(
  accessRequirements: AccessRequirement[],
  approvalInfo: BatchAccessApprovalInfoResponse | undefined,
): AccessRequirement[] {
  const metIds = new Set(
    (approvalInfo?.results ?? [])
      .filter(info => info.hasAccessApproval)
      .map(info => info.accessRequirementId),
  )
  const isMet = (accessRequirement: AccessRequirement) =>
    metIds.has(String(accessRequirement.id))
  return [
    ...accessRequirements.filter(ar => !isMet(ar)),
    ...accessRequirements.filter(isMet),
  ]
}

/** What the Access and Compliance Team sees at `AccessRequirements:`: every requirement of the subject, to manage */
export default function AccessRequirementsForAct({
  subject,
}: AccessRequirementsForActProps) {
  const { isAuthenticated } = useSynapseContext()
  const invalidateAccessRequirementQueries =
    useInvalidateAccessRequirementQueries()
  const navigate = useNavigate()
  const [isCreating, setIsCreating] = useState(false)
  const {
    data: accessRequirements,
    isLoading: isLoadingAccessRequirements,
    error: accessRequirementsError,
  } = useGetSubjectAccessRequirements(subject)
  const accessRequirementIds = useMemo(
    () => (accessRequirements ?? []).map(ar => String(ar.id)),
    [accessRequirements],
  )
  const {
    data: approvalInfo,
    isLoading: isLoadingApprovalInfo,
    error: approvalInfoError,
  } = useGetAccessApprovalInfo(accessRequirementIds, {
    enabled: accessRequirementIds.length > 0,
  })
  const sortedAccessRequirements = useMemo(
    () => sortUnmetBeforeMet(accessRequirements ?? [], approvalInfo),
    [accessRequirements, approvalInfo],
  )
  const wizardSubject = useMemo(
    () => ({
      id: subject.id,
      type: subject.type as LegacyRestrictableObjectType,
    }),
    [subject],
  )
  const error = accessRequirementsError ?? approvalInfoError
  const isLoading =
    isLoadingAccessRequirements || (isAuthenticated && isLoadingApprovalInfo)

  let content
  if (error) {
    content = <ErrorBanner error={error} />
  } else if (isLoading || !accessRequirements) {
    content = <SynapseSpinner />
  } else if (sortedAccessRequirements.length === 0) {
    content = (
      <Typography variant="body1">{NO_ACCESS_REQUIREMENTS_TEXT}</Typography>
    )
  } else {
    content = (
      <Stack sx={{ gap: 2 }}>
        {sortedAccessRequirements.map(accessRequirement => (
          <AccessRequirementCard
            key={accessRequirement.id}
            accessRequirement={accessRequirement}
            subject={subject}
          />
        ))}
      </Stack>
    )
  }

  return (
    <PlacePageLayout
      header={{
        title: (
          <>
            {ALL_CONDITIONS_FOR_TEXT}{' '}
            {subject.type === RestrictableObjectType.TEAM ? (
              <TeamPlaceLink teamId={subject.id} />
            ) : (
              <EntityLink entity={subject.id} />
            )}
          </>
        ),
      }}
    >
      <Box sx={{ mb: 2 }}>
        <Button
          variant="contained"
          size="large"
          startIcon={<Add />}
          onClick={() => setIsCreating(true)}
        >
          {CREATE_AR_BUTTON_TEXT}
        </Button>
      </Box>
      {content}
      {isCreating && (
        <CreateOrUpdateAccessRequirementWizard
          open
          subject={wizardSubject}
          onCancel={() => {
            setIsCreating(false)
            // An AR saved before the wizard was cancelled belongs in the list
            void invalidateAccessRequirementQueries()
          }}
          onComplete={accessRequirementId => {
            setIsCreating(false)
            void invalidateAccessRequirementQueries()
            if (accessRequirementId) {
              void navigate(getAccessRequirementPath(accessRequirementId))
            }
          }}
        />
      )}
    </PlacePageLayout>
  )
}
