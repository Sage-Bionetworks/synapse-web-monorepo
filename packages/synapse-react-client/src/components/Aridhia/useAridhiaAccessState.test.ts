import { RequestListItem } from '@sage-bionetworks/aridhia-client/generated/models'
import { describe, expect, it } from 'vitest'
import { RestrictionUiType } from '../HasAccess/AccessIcon'
import { getAridhiaFairPortalDatasetUrl } from './aridhiaFairPortalUrls'
import {
  AridhiaAccessStateInput,
  getAridhiaAccessState,
} from './useAridhiaAccessState'

const DATASET_CODE = 'src_als1001'
const FAIR_PORTAL_URL = 'https://fair.example.org'

function request(status: RequestListItem['status']): RequestListItem {
  return {
    code: `request-${status}`,
    status,
    datasets: [{ code: DATASET_CODE }],
  } as RequestListItem
}

function input(
  overrides: Partial<Omit<AridhiaAccessStateInput, 'requestsQuery'>> & {
    requestsQuery?: Partial<AridhiaAccessStateInput['requestsQuery']>
  } = {},
): AridhiaAccessStateInput {
  const { requestsQuery, ...rest } = overrides
  return {
    isAuthenticated: true,
    isDarFormEnabled: true,
    datasetCode: DATASET_CODE,
    fairPortalUrl: FAIR_PORTAL_URL,
    ...rest,
    requestsQuery: {
      isLoading: false,
      isEligibilityFailure: false,
      items: [],
      ...requestsQuery,
    },
  }
}

describe('getAridhiaAccessState', () => {
  it('is signedOut when not signed in to Synapse, even while requests load', () => {
    expect(
      getAridhiaAccessState(
        input({ isAuthenticated: false, requestsQuery: { isLoading: true } }),
      ),
    ).toEqual({ kind: 'signedOut' })
  })

  it('is loading while the requests query loads', () => {
    expect(
      getAridhiaAccessState(input({ requestsQuery: { isLoading: true } })),
    ).toEqual({ kind: 'loading' })
  })

  it('is accountNotLinked when the requests query fails eligibility', () => {
    expect(
      getAridhiaAccessState(
        input({ requestsQuery: { isEligibilityFailure: true } }),
      ),
    ).toEqual({ kind: 'accountNotLinked' })
  })

  it('is request when there is no request and the in-app form is enabled', () => {
    expect(getAridhiaAccessState(input())).toEqual({
      kind: 'request',
      restrictionUiType: RestrictionUiType.AccessBlockedByRestriction,
    })
  })

  it('links out to the dataset on RDCA-DAP when there is no request and the in-app form is disabled', () => {
    expect(getAridhiaAccessState(input({ isDarFormEnabled: false }))).toEqual({
      kind: 'linkOut',
      restrictionUiType: RestrictionUiType.AccessBlockedByRestriction,
      status: undefined,
      href: getAridhiaFairPortalDatasetUrl(FAIR_PORTAL_URL, DATASET_CODE),
    })
  })

  it('links out with no destination when the FAIR portal URL is unknown', () => {
    expect(
      getAridhiaAccessState(
        input({ isDarFormEnabled: false, fairPortalUrl: undefined }),
      ),
    ).toMatchObject({ kind: 'linkOut', href: undefined })
  })

  it('links out when a request is approved and the in-app form is disabled', () => {
    expect(
      getAridhiaAccessState(
        input({
          isDarFormEnabled: false,
          requestsQuery: { items: [request('approved')] },
        }),
      ),
    ).toMatchObject({
      kind: 'linkOut',
      status: 'approved',
      restrictionUiType: RestrictionUiType.AccessibleOnRDCADAP,
    })
  })

  it.each([true, false])(
    'lists requests that are not approved, offering another request only when the in-app form is enabled (%s)',
    isDarFormEnabled => {
      const requests = [request('pending')]
      expect(
        getAridhiaAccessState(
          input({ isDarFormEnabled, requestsQuery: { items: requests } }),
        ),
      ).toEqual({
        kind: 'requests',
        restrictionUiType:
          RestrictionUiType.AccessBlockedByRestrictionWithPendingRDCADAPRequest,
        status: 'pending',
        requests,
        canRequestAgain: isDarFormEnabled,
      })
    },
  )

  it('ignores requests for other datasets', () => {
    const otherDataset = {
      ...request('approved'),
      datasets: [{ code: 'another_dataset' }],
    }
    expect(
      getAridhiaAccessState(
        input({ requestsQuery: { items: [otherDataset] } }),
      ),
    ).toMatchObject({ kind: 'request' })
  })
})
