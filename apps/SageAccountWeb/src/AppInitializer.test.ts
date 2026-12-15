import {
  SYNAPSE_BACKEND_DEV_URL,
  SYNAPSE_BACKEND_STAGING_URL,
} from 'synapse-react-client/utils/SynapseConstants'
import { getHostEndpointOverride } from './AppInitializer'

describe('getHostEndpointOverride', () => {
  it.each(['staging.accounts.synapse.org', 'staging-signin.synapse.org'])(
    'uses the staging stack on %s',
    hostname => {
      expect(getHostEndpointOverride(hostname)).toEqual({
        REPO: SYNAPSE_BACKEND_STAGING_URL,
        PORTAL: 'https://staging.synapse.org/',
      })
    },
  )

  it.each(['dev.accounts.synapse.org', 'dev-signin.synapse.org'])(
    'uses the dev stack on %s',
    hostname => {
      expect(getHostEndpointOverride(hostname)).toEqual({
        REPO: SYNAPSE_BACKEND_DEV_URL,
        PORTAL: 'https://dev.synapse.org/',
      })
    },
  )

  it.each([
    'accounts.synapse.org',
    'localhost',
    '127.0.0.1',
    'accounts-requestlist.previews.dev.synapse.org',
    'accounts-stagingfix.previews.dev.synapse.org',
  ])('keeps the build endpoints on %s', hostname => {
    expect(getHostEndpointOverride(hostname)).toBeUndefined()
  })
})
