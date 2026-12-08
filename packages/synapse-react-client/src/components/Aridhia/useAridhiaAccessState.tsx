import { ReactNode } from 'react'
import { RequestListItem } from '@sage-bionetworks/aridhia-client/generated/models'
import { useGetAridhiaRequests } from '@/aridhia-queries'
import { useGetFeatureFlag } from '@/synapse-queries'
import { useSynapseContext } from '@/utils'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import AccessIcon, { RestrictionUiType } from '../HasAccess/AccessIcon'
import {
  findRequestsForDataset,
  getAridhiaRequestsStatus,
  getRestrictionUiTypeFromAridhiaRequests,
} from './aridhiaAccessStatusUtils'
import { getAridhiaFairPortalDatasetUrl } from './aridhiaFairPortalUrls'

/**
 * The user's access to an RDCA-DAP dataset, and what the access control offers in response.
 */
export type AridhiaAccessState =
  /** Not signed in to Synapse: the control prompts sign-in. */
  | { kind: 'signedOut' }
  /** The user's requests are still loading. */
  | { kind: 'loading' }
  /** No linked RDCA-DAP account: the control opens the eligibility dialog. */
  | { kind: 'accountNotLinked' }
  /** RDCA-DAP itself is where the user accesses or requests the data. */
  | {
      kind: 'linkOut'
      restrictionUiType: RestrictionUiType
      href?: string
      hasApprovedRequest: boolean
    }
  /** The user holds requests for this dataset: the control opens the status popover. */
  | {
      kind: 'requests'
      restrictionUiType: RestrictionUiType
      requests: RequestListItem[]
    }
  /** No request yet, and the in-app request form is enabled: the control opens the wizard. */
  | { kind: 'request'; restrictionUiType: RestrictionUiType }

/** Handlers the access control's trigger calls to open its popover and dialogs. */
export type AridhiaAccessStatusTriggerActions = {
  openStatusPopover: (anchorEl: HTMLElement) => void
  openRequestWizard: () => void
  openEligibilityDialog: () => void
}

export type AridhiaAccessStatusTriggerProps = {
  state: AridhiaAccessState
  actions: AridhiaAccessStatusTriggerActions
  datasetName?: string
}

/**
 * Derives the user's access to an RDCA-DAP dataset from their Synapse session, their RDCA-DAP
 * requests, and whether the in-app request form is enabled.
 */
export function useAridhiaAccessState(
  datasetCode: string,
  fairPortalUrl?: string,
): AridhiaAccessState {
  const { isAuthenticated } = useSynapseContext()
  const isDarFormEnabled = useGetFeatureFlag(
    FeatureFlagEnum.AMPALS_RDCA_DAP_FORM_ENABLED,
  )
  const {
    data: requestsResponse,
    isLoading,
    isError,
    error,
  } = useGetAridhiaRequests()

  if (!isAuthenticated) {
    return { kind: 'signedOut' }
  }
  if (isLoading) {
    return { kind: 'loading' }
  }
  if (isError && error.isEligibilityFailure) {
    // The token exchange (or any other request) failed because this user has no linked
    // RDCA-DAP account yet — the DAR wizard is unreachable until that's resolved.
    return { kind: 'accountNotLinked' }
  }

  const requests = findRequestsForDataset(
    requestsResponse?.items ?? [],
    datasetCode,
  )
  const restrictionUiType = getRestrictionUiTypeFromAridhiaRequests(requests)
  const hasApprovedRequest = getAridhiaRequestsStatus(requests) === 'approved'

  if (!isDarFormEnabled && (requests.length === 0 || hasApprovedRequest)) {
    // Without the in-app request form, RDCA-DAP is where the user accesses or requests the
    // data — link straight out to it.
    return {
      kind: 'linkOut',
      restrictionUiType,
      hasApprovedRequest,
      href: fairPortalUrl
        ? getAridhiaFairPortalDatasetUrl(fairPortalUrl, datasetCode)
        : undefined,
    }
  }
  if (requests.length > 0) {
    return { kind: 'requests', restrictionUiType, requests }
  }
  // The same wizard also renders at the route-based, non-modal `AridhiaDarWizard` page for a
  // full-page entry point.
  return { kind: 'request', restrictionUiType }
}

/** The icon a state's restriction maps to, shared by the icon and button triggers. */
export function getAccessStateIcon(state: AridhiaAccessState): ReactNode {
  switch (state.kind) {
    case 'signedOut':
      return (
        <AccessIcon
          restrictionUiType={RestrictionUiType.AccessBlockedToAnonymous}
        />
      )
    case 'loading':
      return null
    case 'accountNotLinked':
      return (
        <AccessIcon
          restrictionUiType={
            RestrictionUiType.AccessBlockedByRDCADAPAccountNotLinked
          }
        />
      )
    default:
      return <AccessIcon restrictionUiType={state.restrictionUiType} />
  }
}
