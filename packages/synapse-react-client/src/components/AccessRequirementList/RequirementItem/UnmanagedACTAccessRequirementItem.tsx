import {
  useGetAccessRequirementStatus,
  useGetAccessRequirementWikiPageKey,
} from '@/synapse-queries'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  getAccessRequirementPath,
  isAccessRequirementSubjectType,
} from '@/utils/places/AccessRequirementPlaceToken'
import { getPortalPlaceUrl } from '@/utils/places/PlaceUrl'
import { Box, ButtonProps, Link, Typography } from '@mui/material'
import {
  ACTAccessRequirement,
  RestrictableObjectType,
} from '@sage-bionetworks/synapse-types'
import { useState } from 'react'
import MarkdownSynapse from '../../Markdown/MarkdownSynapse'
import { getRequirementItemStatus } from '../AccessApprovalCheckMark'
import RequirementItem from './RequirementItem'

export type UnmanagedACTAccessRequirementItemProps = {
  subjectId?: string
  subjectType?: RestrictableObjectType
  accessRequirement: ACTAccessRequirement
  /** Hides the item, e.g. closing the dialog it is in; without it the item offers no "I do not accept" */
  onHide?: () => void
  /** Where "Request access" goes; by default, this access requirement's page on the portal */
  requestAccessUrl?: string
  /** When false, the item has no request actions (an ACT requirement that takes no requests) */
  canRequestAccess?: boolean
}

/**
 * Renders a {@link RequirementItem} for the deprecated {@link ACTAccessRequirement}.
 *
 * For {@link ManagedACTAccessRequirement}s and {@link JsonSchemaAccessRequirement}s, see {@link RequestableAccessRequirementItem}
 *
 * For {@link SelfSignAccessRequirement} and {@link TermsOfUseAccessRequirement}, see {@link SelfSignAccessRequirementItem}
 */
export default function UnmanagedACTAccessRequirementItem(
  props: UnmanagedACTAccessRequirementItemProps,
) {
  const {
    accessRequirement,
    subjectId,
    subjectType,
    onHide,
    requestAccessUrl,
    canRequestAccess = true,
  } = props
  const { isAuthenticated } = useSynapseContext()

  const { data: accessRequirementStatus, isLoading: isLoadingStatus } =
    useGetAccessRequirementStatus(String(accessRequirement.id))

  const { data: wikiPage } = useGetAccessRequirementWikiPageKey(
    accessRequirement.id.toString(),
    // ACT ARs may have the contact info embedded in the AR or may have an associated Wiki.
  )

  const isApproved = accessRequirementStatus?.isApproved

  const [showACTContactInfoInstructions, setShowACTContactInfoInstructions] =
    useState<boolean>(false)

  const isOnSynapseOrg =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'www.synapse.org' ||
      window.location.hostname === 'staging.synapse.org')
  const acceptButtonText =
    isOnSynapseOrg || requestAccessUrl
      ? 'Request access'
      : 'Request access via Synapse.org'

  const gotoSynapseAccessRequirementPage = () => {
    const subject =
      subjectId && isAccessRequirementSubjectType(subjectType)
        ? { id: subjectId, type: subjectType }
        : undefined
    window.open(
      requestAccessUrl ??
        getPortalPlaceUrl(
          getAccessRequirementPath(accessRequirement.id, subject),
        ),
      '_blank',
      'noopener,noreferrer',
    )
  }
  const onAcceptClicked = () => {
    gotoSynapseAccessRequirementPage()
    // PORTALS-1483: and close the dialog.
    onHide?.()
  }

  const actContactInfo = accessRequirement.actContactInfo

  let actions: ButtonProps[] | undefined = undefined

  if (isAuthenticated && !isApproved && canRequestAccess) {
    actions = [
      {
        variant: 'outlined',
        onClick: onAcceptClicked,
        children: acceptButtonText,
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

  let renderedTerms = <></>
  if (actContactInfo) {
    renderedTerms = <MarkdownSynapse markdown={actContactInfo} />
  } else if (wikiPage) {
    renderedTerms = (
      <MarkdownSynapse
        wikiId={wikiPage?.wikiPageId}
        ownerId={wikiPage?.ownerObjectId}
        objectType={wikiPage?.ownerObjectType}
      />
    )
  }
  return (
    <RequirementItem
      data-testid={'UnmanagedACTAccessRequirementItem'}
      status={getRequirementItemStatus(isLoadingStatus, isApproved)}
      actions={actions}
    >
      {isApproved ? (
        <>
          <Typography variant={'body1'}>
            Your data access request has been approved.{' '}
            <Link
              role={'button'}
              onClick={() =>
                setShowACTContactInfoInstructions(
                  !showACTContactInfoInstructions,
                )
              }
            >
              {showACTContactInfoInstructions
                ? 'Hide Instructions'
                : 'View Instructions'}
            </Link>
          </Typography>
          {showACTContactInfoInstructions && (
            <Box sx={{ my: 1 }}>{renderedTerms}</Box>
          )}
        </>
      ) : (
        renderedTerms
      )}
    </RequirementItem>
  )
}
