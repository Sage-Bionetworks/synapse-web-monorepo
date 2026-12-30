import {
  useCreateAccessApproval,
  useGetAccessRequirementStatus,
  useGetAccessRequirementWikiPageKey,
  useGetCurrentUserBundle,
  useGetCurrentUserProfile,
} from '@/synapse-queries'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { isTermsOfUseAccessRequirement } from '@/utils/types/IsType'
import { Alert, Box, ButtonProps, Link, Typography } from '@mui/material'
import {
  ApprovalState,
  CreateAccessApprovalRequest,
  SelfSignAccessRequirement,
  TermsOfUseAccessRequirement,
} from '@sage-bionetworks/synapse-types'
import { useState } from 'react'
import MarkdownSynapse from '../../Markdown/MarkdownSynapse'
import { getRequirementItemStatus } from '../AccessApprovalCheckMark'
import RequirementItem from './RequirementItem'

export type SelfSignAccessRequirementItemProps = {
  accessRequirement: SelfSignAccessRequirement | TermsOfUseAccessRequirement
  /** Hides the item, e.g. closing the dialog it is in; without it the item offers no "I do not accept" */
  onHide?: () => void
}

/**
 * Renders a {@link RequirementItem} for an self-sign Access Requirement, including {@link SelfSignAccessRequirement} or
 * {@link TermsOfUseAccessRequirement}.
 *
 * For {@link ManagedACTAccessRequirement}s, see {@link RequestDataAccess}
 */
export default function SelfSignAccessRequirementItem(
  props: SelfSignAccessRequirementItemProps,
) {
  const { accessRequirement, onHide } = props
  const { isAuthenticated } = useSynapseContext()
  const isTermsOfUse = isTermsOfUseAccessRequirement(accessRequirement)

  const { data: user } = useGetCurrentUserProfile({ enabled: isAuthenticated })
  const { data: userBundle } = useGetCurrentUserBundle(undefined, {
    enabled: isAuthenticated,
  })

  const certificationRequirementNotMet =
    isAuthenticated &&
    userBundle &&
    !isTermsOfUse &&
    accessRequirement.isCertifiedUserRequired &&
    !userBundle.isCertified
  const verificationRequirementNotMet =
    isAuthenticated &&
    userBundle &&
    !isTermsOfUse &&
    accessRequirement.isValidatedProfileRequired &&
    !userBundle.isVerified

  const { data: accessRequirementStatus, isLoading: isLoadingStatus } =
    useGetAccessRequirementStatus(String(accessRequirement.id))

  const isApproved = accessRequirementStatus?.isApproved

  const { data: wikiPage } = useGetAccessRequirementWikiPageKey(
    accessRequirement.id.toString(),
    // TermsOfUse ARs may have the terms embedded in the AR or an associated Wiki.
  )

  const [showTerms, setShowTerms] = useState<boolean>(false)

  const {
    mutate: createAccessApproval,
    isPending: createAccessApprovalIsPending,
    error,
  } = useCreateAccessApproval({
    onError: err => {
      console.error('Error creating access approval: ', err)
    },
  })

  const onAcceptClicked = () => {
    const accessApprovalRequest: CreateAccessApprovalRequest = {
      requirementId: accessRequirement?.id,
      submitterId: user?.ownerId!,
      accessorId: user?.ownerId!,
      state: ApprovalState.APPROVED,
    }

    createAccessApproval(accessApprovalRequest)
  }

  let renderedTerms = <></>
  if (isTermsOfUse && accessRequirement.termsOfUse) {
    renderedTerms = <MarkdownSynapse markdown={accessRequirement.termsOfUse} />
  } else if (wikiPage) {
    renderedTerms = (
      <MarkdownSynapse
        wikiId={wikiPage?.wikiPageId}
        ownerId={wikiPage?.ownerObjectId}
        objectType={wikiPage?.ownerObjectType}
      />
    )
  }
  let actions: ButtonProps[] | undefined = undefined

  if (isAuthenticated && !isApproved) {
    let acceptButtonText = 'I Accept Terms of Use'
    let acceptButtonDisabled = false
    if (certificationRequirementNotMet || verificationRequirementNotMet) {
      acceptButtonDisabled = true
      acceptButtonText = `You must ${
        certificationRequirementNotMet ? 'be certified' : ''
      }${
        certificationRequirementNotMet && verificationRequirementNotMet
          ? ' and '
          : ''
      }${
        verificationRequirementNotMet ? 'have a validated user profile' : ''
      } to accept`
    }

    actions = [
      {
        variant: 'outlined',
        onClick: onAcceptClicked,
        children: acceptButtonText,
        disabled: createAccessApprovalIsPending || acceptButtonDisabled,
      },
    ]
    if (onHide) {
      actions.push({
        variant: 'text',
        onClick: onHide,
        children: 'I do not accept',
      })
    }
  }

  return (
    <RequirementItem
      data-testid="SelfSignAccessRequirementItem"
      status={getRequirementItemStatus(isLoadingStatus, isApproved)}
      actions={actions}
    >
      {isApproved ? (
        <>
          <Typography variant={'body1'}>
            You have accepted the terms of use.{' '}
            <Link role="button" onClick={() => setShowTerms(!showTerms)}>
              {showTerms ? 'Hide Terms' : 'View Terms'}
            </Link>
          </Typography>
          {showTerms && <Box sx={{ my: 1 }}>{renderedTerms}</Box>}
        </>
      ) : (
        renderedTerms
      )}
      {error && <Alert severity="error">{error.reason}</Alert>}
    </RequirementItem>
  )
}
