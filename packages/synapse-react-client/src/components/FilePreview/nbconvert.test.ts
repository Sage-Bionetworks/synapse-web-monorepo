import { getNbConvertSource } from 'vite-config/contentSecurityPolicy'
import {
  DEFAULT_NBCONVERT_STACK,
  getNbConvertEndpoint,
  getNbConvertUrl,
  getStackFromRepoEndpoint,
} from './nbconvert'

const DEPLOYED_REPO_ENDPOINTS = [
  ['https://repo-prod.prod.sagebase.org', 'prod'],
  ['https://repo-staging.prod.sagebase.org', 'prod'],
  ['https://repo-dev.dev.sagebase.org', 'dev'],
  ['https://repo-prod.prod.sagebase.org/', 'prod'],
  ['https://repo-tst.tst.sagebase.org/repo/v1', 'tst'],
]

const OTHER_REPO_ENDPOINTS = [
  'https://localhost:8888',
  'https://mock-repo.sagebase.org',
  'https://repo-prod.prod.example.org',
  'https://api.repo-prod.prod.sagebase.org',
]

describe('getStackFromRepoEndpoint', () => {
  it.each(DEPLOYED_REPO_ENDPOINTS)(
    'reads the stack of %s',
    (repoEndpoint, stack) => {
      expect(getStackFromRepoEndpoint(repoEndpoint)).toBe(stack)
    },
  )

  it.each([...OTHER_REPO_ENDPOINTS, 'not a url'])(
    'uses the default stack for %s',
    repoEndpoint => {
      expect(getStackFromRepoEndpoint(repoEndpoint)).toBe(
        DEFAULT_NBCONVERT_STACK,
      )
    },
  )

  // The Content Security Policies derive the nbconvert origin they allow from the repository endpoint on their own
  it.each([
    ...DEPLOYED_REPO_ENDPOINTS.map(([repoEndpoint]) => repoEndpoint),
    ...OTHER_REPO_ENDPOINTS,
  ])(
    "calls the nbconvert origin that vite-config's Content Security Policies allow for %s",
    repoEndpoint => {
      const endpoint = getNbConvertEndpoint(
        getStackFromRepoEndpoint(repoEndpoint),
      )
      expect(new URL(endpoint).origin).toBe(
        getNbConvertSource(repoEndpoint).source,
      )
    },
  )
})

describe('getNbConvertUrl', () => {
  it("asks the stack's nbconvert service to convert the encoded presigned URL", () => {
    const presignedUrl =
      'https://data.prod.sagebase.org/notebook.ipynb?X-Amz-Signature=a+b&X-Amz-Expires=30'
    expect(
      getNbConvertUrl('https://repo-prod.prod.sagebase.org', presignedUrl),
    ).toBe(
      `https://api-prod.synapse.org/nbconvert?file=${encodeURIComponent(presignedUrl)}`,
    )
  })
})
