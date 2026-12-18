import AccessRequirementList from '@/components/AccessRequirementList/AccessRequirementList'
import { AccessRequirementListItem } from '@/components/AccessRequirementList/AccessRequirementListItem'
import UnmanagedACTAccessRequirementItem from '@/components/AccessRequirementList/RequirementItem/UnmanagedACTAccessRequirementItem'
import { useIsCurrentUserACTMember } from '@/synapse-queries/user/useUserBundle'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  AccessRequirementSubject,
  isAccessRequirementSubjectType,
} from '@/utils/places/AccessRequirementPlaceToken'
import { Alert, Paper, Stack, Typography } from '@mui/material'
import {
  AccessRequirement,
  instanceOfACTAccessRequirement,
} from '@sage-bionetworks/synapse-client'
import {
  AccessRequirement as LegacyAccessRequirement,
  ACTAccessRequirement as LegacyACTAccessRequirement,
  RestrictableObjectType as LegacyRestrictableObjectType,
} from '@sage-bionetworks/synapse-types'
import { useState } from 'react'
import AccessRequirementCardActions, {
  AccessRequirementCardAction,
} from './AccessRequirementCardActions'
import AccessRequirementSubjectsCovered from './AccessRequirementSubjectsCovered'

/** The ACT service desk, where legacy ACT access requirements take requests */
export const ACT_SERVICE_DESK_URL =
  'https://sagebionetworks.jira.com/servicedesk/customer/portal/8'

export const UNSUPPORTED_AR_TYPE_TEXT = 'unsupported access requirement type: '
export const AR_ID_LABEL = 'Access Requirement ID:'
export const CLICK_WRAP_AR_ID_LABEL = 'Click Wrap Access Requirement ID:'

type CardLayout = {
  idLabel: string
  /** The ACT actions, in the order they are shown */
  actions: AccessRequirementCardAction[]
}

const CLICK_WRAP_LAYOUT: CardLayout = {
  idLabel: CLICK_WRAP_AR_ID_LABEL,
  actions: ['reviewDataRequestors', 'edit'],
}
const REVIEWED_IN_SYNAPSE_LAYOUT: CardLayout = {
  idLabel: AR_ID_LABEL,
  actions: ['reviewRequests', 'reviewDataRequestors', 'edit', 'iduReport'],
}

// null for a type the card can't show
const CARD_LAYOUTS: Record<
  AccessRequirement['concreteType'],
  CardLayout | null
> = {
  'org.sagebionetworks.repo.model.ManagedACTAccessRequirement':
    REVIEWED_IN_SYNAPSE_LAYOUT,
  'org.sagebionetworks.repo.model.JsonSchemaAccessRequirement':
    REVIEWED_IN_SYNAPSE_LAYOUT,
  'org.sagebionetworks.repo.model.ACTAccessRequirement': {
    idLabel: AR_ID_LABEL,
    actions: ['migrate', 'reviewDataRequestors', 'edit'],
  },
  'org.sagebionetworks.repo.model.TermsOfUseAccessRequirement':
    CLICK_WRAP_LAYOUT,
  'org.sagebionetworks.repo.model.SelfSignAccessRequirement': CLICK_WRAP_LAYOUT,
  'org.sagebionetworks.repo.model.LockAccessRequirement': {
    idLabel: AR_ID_LABEL,
    actions: ['delete'],
  },
  'org.sagebionetworks.repo.model.PostMessageContentAccessRequirement': null,
}

/**
 * The ACT actions a card offers for an access requirement type, in order; null when the card can't show the type.
 * `hideReviewRequests` drops Review Requests, for a page that already shows the requirement's requests.
 */
export function getAccessRequirementCardActions(
  concreteType: AccessRequirement['concreteType'],
  { hideReviewRequests = false }: { hideReviewRequests?: boolean } = {},
): AccessRequirementCardAction[] | null {
  const actions = CARD_LAYOUTS[concreteType]?.actions
  if (!actions) {
    return null
  }
  return hideReviewRequests
    ? actions.filter(action => action !== 'reviewRequests')
    : actions
}

export type AccessRequirementCardProps = {
  accessRequirement: AccessRequirement
  /** The subject the user came from; GWT's ID/TYPE, else the AR's first subject (SWC-6700) */
  subject?: AccessRequirementSubject
  /** Hides Review Requests (ACTDataAccessSubmissions shows the card for its own AR) */
  hideReviewRequests?: boolean
}

function getFirstSubject(
  accessRequirement: AccessRequirement,
): AccessRequirementSubject | undefined {
  const [firstSubject] = accessRequirement.subjectIds ?? []
  const type = firstSubject?.type
  return firstSubject?.id && isAccessRequirementSubjectType(type)
    ? { id: firstSubject.id, type }
    : undefined
}

/**
 * One access requirement: what the viewer must do to meet it and, for the Access and Compliance Team, its ID, what it
 * covers and the actions that manage it.
 */
export default function AccessRequirementCard({
  accessRequirement,
  subject = getFirstSubject(accessRequirement),
  hideReviewRequests = false,
}: AccessRequirementCardProps) {
  const { isAuthenticated } = useSynapseContext()
  const { data: isACT = false } = useIsCurrentUserACTMember({
    enabled: isAuthenticated,
  })
  const [isRequesting, setIsRequesting] = useState(false)
  const layout = CARD_LAYOUTS[accessRequirement.concreteType]
  const actions = getAccessRequirementCardActions(
    accessRequirement.concreteType,
    { hideReviewRequests },
  )

  if (!layout || !actions) {
    return (
      <Alert severity="error">
        {UNSUPPORTED_AR_TYPE_TEXT}
        {accessRequirement.concreteType}
      </Alert>
    )
  }

  // The shared list components take the legacy types, which match the generated ones on the wire
  const legacyAccessRequirement =
    accessRequirement as unknown as LegacyAccessRequirement
  const subjectType = subject?.type as LegacyRestrictableObjectType | undefined

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack sx={{ gap: 2 }}>
        {isACT && (
          <Typography variant="body1">
            {layout.idLabel} {accessRequirement.id}
          </Typography>
        )}
        {instanceOfACTAccessRequirement(accessRequirement) ? (
          <UnmanagedACTAccessRequirementItem
            accessRequirement={
              legacyAccessRequirement as LegacyACTAccessRequirement
            }
            subjectId={subject?.id}
            subjectType={subjectType}
            requestAccessUrl={ACT_SERVICE_DESK_URL}
            canRequestAccess={Boolean(accessRequirement.openJiraIssue)}
          />
        ) : (
          <AccessRequirementListItem
            accessRequirement={legacyAccessRequirement}
            subjectId={subject?.id}
            subjectType={subjectType}
            onRequestAccess={() => setIsRequesting(true)}
          />
        )}
        {isACT && (
          <>
            <AccessRequirementSubjectsCovered
              accessRequirement={accessRequirement}
            />
            <AccessRequirementCardActions
              accessRequirement={accessRequirement}
              actions={actions}
            />
          </>
        )}
      </Stack>
      {isRequesting && (
        <AccessRequirementList
          renderAsModal
          accessRequirementFromProps={[legacyAccessRequirement]}
          subjectId={subject?.id}
          subjectType={subjectType}
          onHide={() => setIsRequesting(false)}
        />
      )}
    </Paper>
  )
}
