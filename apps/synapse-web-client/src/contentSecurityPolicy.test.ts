import { NRGR_SYNAPSE_GLUE_ENDPOINT } from 'synapse-react-client/utils/SynapseConstants'
import { getSynapseWebClientContentSecurityPolicy } from 'vite-config/synapseWebClientContentSecurityPolicy'

// vite-config cannot import synapse-react-client, so the app, which uses both, checks that they agree
describe("the web client's Content Security Policy", () => {
  it('lets the Data Access Token page connect to the NRGR glue service', () => {
    const { allowedSources } = getSynapseWebClientContentSecurityPolicy({
      VITE_SYNAPSE_REPO_ENDPOINT: 'https://repo-prod.prod.sagebase.org',
      VITE_SYNAPSE_PORTAL_ENDPOINT: 'https://www.synapse.org/',
    })
    const connectSources = allowedSources
      .filter(({ directives }) => directives.includes('connect-src'))
      .map(({ source }) => source)
    expect(connectSources).toContain(new URL(NRGR_SYNAPSE_GLUE_ENDPOINT).origin)
  })
})
