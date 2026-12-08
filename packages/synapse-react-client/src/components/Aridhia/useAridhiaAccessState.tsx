import { RequestListItem } from '@sage-bionetworks/aridhia-client/generated/models'
import { useGetAridhiaRequests } from '@/aridhia-queries'
import { useGetFeatureFlag } from '@/synapse-queries'
import { useSynapseContext } from '@/utils'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import { RestrictionUiType } from '../HasAccess/AccessIcon'
import {
  findRequestsForDataset,
  getAridhiaRequestsStatus,
  getRestrictionUiTypeFromAridhiaRequests,
  RequestStatus,
} from './aridhiaAccessStatusUtils'
import { getAridhiaFairPortalDatasetUrl } from './aridhiaFairPortalUrls'

/**
 * The user's access to an RDCA-DAP dataset, and what the access control offers in response.
 * `status` summarizes the user's requests for the dataset (see `getAridhiaRequestsStatus`), and
 * `restrictionUiType` is that summary as an access icon.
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
      status?: RequestStatus
      href?: string
    }
  /** The user holds requests for this dataset: the control opens the status popover. */
  | {
      kind: 'requests'
      restrictionUiType: RestrictionUiType
      status?: RequestStatus
      requests: RequestListItem[]
      /** Whether the popover offers another request (more tables, or after a denial). */
      canRequestAgain: boolean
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

export type AridhiaAccessStateInput = {
  isAuthenticated: boolean
  isDarFormEnabled: boolean
  requestsQuery: {
    isLoading: boolean
    isEligibilityFailure: boolean
    items?: readonly RequestListItem[]
  }
  datasetCode: string
  fairPortalUrl?: string
}

/**
 * Derives the user's access to an RDCA-DAP dataset from their Synapse session, the result of
 * their RDCA-DAP requests query, and whether the in-app request form is enabled.
 */
export function getAridhiaAccessState(
  input: AridhiaAccessStateInput,
): AridhiaAccessState {
  const {
    isAuthenticated,
    isDarFormEnabled,
    requestsQuery,
    datasetCode,
    fairPortalUrl,
  } = input

  if (!isAuthenticated) {
    return { kind: 'signedOut' }
  }
  if (requestsQuery.isLoading) {
    return { kind: 'loading' }
  }
  if (requestsQuery.isEligibilityFailure) {
    // The token exchange (or any other request) failed because this user has no linked
    // RDCA-DAP account yet — the DAR wizard is unreachable until that's resolved.
    return { kind: 'accountNotLinked' }
  }

  const requests = findRequestsForDataset(
    requestsQuery.items ?? [],
    datasetCode,
  )
  const restrictionUiType = getRestrictionUiTypeFromAridhiaRequests(requests)
  const status = getAridhiaRequestsStatus(requests)

  if (!isDarFormEnabled && (requests.length === 0 || status === 'approved')) {
    // Without the in-app request form, RDCA-DAP is where the user accesses or requests the
    // data — link straight out to it.
    return {
      kind: 'linkOut',
      restrictionUiType,
      status,
      href: fairPortalUrl
        ? getAridhiaFairPortalDatasetUrl(fairPortalUrl, datasetCode)
        : undefined,
    }
  }
  if (requests.length > 0) {
    return {
      kind: 'requests',
      restrictionUiType,
      status,
      requests,
      canRequestAgain: isDarFormEnabled,
    }
  }
  return { kind: 'request', restrictionUiType }
}

/**
 * The user's access to an RDCA-DAP dataset, from their Synapse session, their RDCA-DAP requests,
 * and whether the in-app request form is enabled.
 */
export function useAridhiaAccessState(
  datasetCode: string,
  fairPortalUrl?: string,
): AridhiaAccessState {
  const { isAuthenticated } = useSynapseContext()
  const isDarFormEnabled = useGetFeatureFlag(
    FeatureFlagEnum.AMPALS_RDCA_DAP_FORM_ENABLED,
  )
  const { data, isLoading, isError, error } = useGetAridhiaRequests()

  return getAridhiaAccessState({
    isAuthenticated,
    isDarFormEnabled,
    requestsQuery: {
      isLoading,
      isEligibilityFailure: isError && error.isEligibilityFailure,
      items: data?.items,
    },
    datasetCode,
    fairPortalUrl,
  })
}
