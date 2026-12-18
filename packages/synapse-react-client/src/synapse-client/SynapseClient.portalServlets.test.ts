import { server } from '@/mocks/msw/server'
import { FileHandleAssociateType } from '@sage-bionetworks/synapse-types'
import { STACK_MAP } from '@/utils/functions/getEndpoint'
import { http, HttpResponse, type JsonBodyType } from 'msw'
import {
  getAccessTokenFromCookie,
  getFeatureFlags,
  getPortalFileHandleServletUrl,
  setAccessTokenCookie,
} from './SynapseClient'
import * as SynapseClientUtils from './SynapseClientUtils'

// The portal endpoints SynapseWebClient and the portals set: another stack's origin, or the current origin's root on
// synapse.org hosts. Both end with `/`.
const STAGING_PORTAL = STACK_MAP.staging.PORTAL
const SAME_ORIGIN_PORTAL = '/'

function usePortal(portal: string) {
  globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = {
    ...STACK_MAP.production,
    PORTAL: portal,
  }
}

/** The URLs of the requests to `pathPattern`, answered with `body` */
function recordRequests(pathPattern: RegExp, body: JsonBodyType) {
  const urls: string[] = []
  server.use(
    http.all(pathPattern, ({ request }) => {
      urls.push(`${request.method} ${request.url}`)
      return HttpResponse.json(body)
    }),
  )
  return urls
}

describe('portal servlet URLs', () => {
  beforeEach(() => {
    vi.spyOn(SynapseClientUtils, 'isOutsideSynapseOrg').mockReturnValue(false)
  })
  afterEach(() => {
    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = undefined
    vi.restoreAllMocks()
  })

  describe.each([
    [STAGING_PORTAL, 'https://staging.synapse.org/'],
    [SAME_ORIGIN_PORTAL, `${window.location.origin}/`],
  ])('with the portal endpoint %s', (portal, portalUrl) => {
    beforeEach(() => {
      usePortal(portal)
    })

    it('gets the feature flags from Portal/featureflags', async () => {
      const urls = recordRequests(/\/featureflags$/, {})

      await getFeatureFlags()

      expect(urls).toEqual([`GET ${portalUrl}Portal/featureflags`])
    })

    it('validates the session cookie at Portal/sessioncookie', async () => {
      const urls = recordRequests(/\/sessioncookie$/, 'token')

      await getAccessTokenFromCookie()

      expect(urls).toEqual([
        `GET ${portalUrl}Portal/sessioncookie?validate=true`,
      ])
    })

    it('sets the session cookie at Portal/sessioncookie', async () => {
      const urls = recordRequests(/\/sessioncookie$/, {})

      await setAccessTokenCookie('token')

      expect(urls).toEqual([`POST ${portalUrl}Portal/sessioncookie`])
    })

    it('links file handles to Portal/filehandleassociation', () => {
      expect(
        getPortalFileHandleServletUrl(
          '1',
          '2',
          FileHandleAssociateType.WikiAttachment,
        ),
      ).toBe(
        `${portal}Portal/filehandleassociation?fileHandleId=1&associatedObjectId=2&associatedObjectType=WikiAttachment`,
      )
    })
  })
})
