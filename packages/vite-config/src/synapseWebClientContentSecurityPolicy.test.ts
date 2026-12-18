import { describe, expect, it } from 'vitest'
import { serializeContentSecurityPolicy } from './contentSecurityPolicy.js'
import { getSynapseWebClientContentSecurityPolicy } from './synapseWebClientContentSecurityPolicy.js'
import { parseContentSecurityPolicy as parse } from './testUtils/parseContentSecurityPolicy.js'

// The stacks synapse-web-client serves by host
const STACKS = {
  production: {
    repo: 'https://repo-prod.prod.sagebase.org',
    portal: 'https://www.synapse.org',
    fileDownloads: 'https://data.prod.sagebase.org',
  },
  staging: {
    repo: 'https://repo-staging.prod.sagebase.org',
    portal: 'https://staging.synapse.org',
    fileDownloads: 'https://data.prod.sagebase.org',
  },
  tst: {
    repo: 'https://repo-tst.prod.sagebase.org',
    portal: 'https://tst.synapse.org',
    fileDownloads: 'https://data.prod.sagebase.org',
  },
  development: {
    repo: 'https://repo-dev.dev.sagebase.org',
    portal: 'https://dev.synapse.org',
    fileDownloads: 'https://data.dev.sagebase.org',
  },
}

const stacks = Object.entries(STACKS).map(([stack, endpoints]) => ({
  stack,
  ...endpoints,
}))

function getPolicy(endpoints: { repo: string; portal: string }) {
  const { allowedSources, reportUrl } =
    getSynapseWebClientContentSecurityPolicy(endpoints)
  return {
    policy: parse(serializeContentSecurityPolicy(allowedSources)),
    reportUrl,
  }
}

describe('getSynapseWebClientContentSecurityPolicy', () => {
  it.each(stacks)(
    'allows no eval, inline, or wildcard scripts on $stack',
    endpoints => {
      const { policy } = getPolicy(endpoints)
      expect(policy.get('script-src')).toContain("'self'")
      for (const source of policy.get('script-src')!) {
        expect(source).not.toMatch(/^'unsafe-|^(https?:|\*|data:|blob:)$|\*/)
      }
      expect(policy.get('default-src')).toEqual(["'none'"])
      expect(policy.get('object-src')).toEqual(["'none'"])
    },
  )

  it.each(stacks)(
    "connects to the $stack stack's repository, web client, and file downloads, and reports to its web client",
    ({ repo, portal, fileDownloads }) => {
      const { policy, reportUrl } = getPolicy({ repo, portal })
      expect(policy.get('connect-src')).toEqual(
        expect.arrayContaining([repo, portal, fileDownloads]),
      )
      expect(reportUrl).toBe(`${portal}/Portal/csp-report`)
    },
  )

  it('connects to no other Synapse stack from a production build', () => {
    const connectSrc = getPolicy(STACKS.production).policy.get('connect-src')!
    expect(connectSrc.join(' ')).not.toMatch(/staging|tst\.|dev\.|localhost/)
  })

  it.each([
    { stack: 'production', nbconvert: 'https://api-prod.synapse.org' },
    { stack: 'staging', nbconvert: 'https://api-prod.synapse.org' },
    { stack: 'tst', nbconvert: 'https://api-prod.synapse.org' },
    { stack: 'development', nbconvert: 'https://api-dev.synapse.org' },
  ] as const)(
    "converts notebook previews with the $stack stack's nbconvert service only",
    ({ stack, nbconvert }) => {
      const nbconvertSources = getPolicy(STACKS[stack])
        .policy.get('connect-src')!
        .filter(source => source.startsWith('https://api-'))
      expect(nbconvertSources).toEqual([nbconvert])
    },
  )

  it('converts notebook previews with the dev nbconvert service for a local repository', () => {
    expect(
      getPolicy({
        repo: 'https://localhost:8888',
        portal: STACKS.development.portal,
      }).policy.get('connect-src'),
    ).toContain('https://api-dev.synapse.org')
  })

  it('allows no Bootstrap stylesheet, which the web client does not load', () => {
    const { policy } = getPolicy(STACKS.production)
    expect(policy.get('style-src')).not.toContain(
      'https://maxcdn.bootstrapcdn.com',
    )
    expect(policy.get('font-src')).not.toContain(
      'https://maxcdn.bootstrapcdn.com',
    )
  })

  it('allows the scripts the Tag Manager container loads on synapse.org', () => {
    expect(getPolicy(STACKS.production).policy.get('script-src')).toEqual(
      expect.arrayContaining([
        'https://www.googletagmanager.com',
        'https://www.google.com',
        'https://www.googleadservices.com',
        'https://t.contentsquare.net',
        'https://script.hj.contentsquare.net',
      ]),
    )
  })

  it("loads the Google Maps API for a team's member map and the Map: place's user map", () => {
    const { policy } = getPolicy(STACKS.production)
    expect(policy.get('script-src')).toContain('https://maps.googleapis.com')
    expect(policy.get('connect-src')).toContain('https://maps.googleapis.com')
  })

  it("fetches the Trust Center's governance documents", () => {
    expect(getPolicy(STACKS.production).policy.get('connect-src')).toContain(
      'https://cdn.jsdelivr.net',
    )
  })

  it.each(stacks)(
    'submits data access approval tokens to the NRGR glue service on $stack, but connects to no other API Gateway over HTTPS',
    endpoints => {
      const apiGateways = getPolicy(endpoints)
        .policy.get('connect-src')!
        .filter(
          source =>
            source.startsWith('https://') && source.includes('execute-api'),
        )
      expect(apiGateways).toEqual([
        'https://3vka2lc467.execute-api.us-east-1.amazonaws.com',
      ])
    },
  )

  it.each(stacks)(
    "opens the Grid's websocket on $stack, but no other socket",
    endpoints => {
      const sockets = getPolicy(endpoints)
        .policy.get('connect-src')!
        .filter(source => source.startsWith('wss:'))
      expect(sockets).toEqual(['wss://*.execute-api.us-east-1.amazonaws.com'])
    },
  )

  it.each(stacks)(
    "downloads the Grid's CSV export from the presigned S3 URL the $stack stack gives",
    endpoints => {
      // The production stack's export (GET /file/v1/fileHandle/{id}/url) answers with a path-style bucket URL
      expect(getPolicy(endpoints).policy.get('connect-src')).toContain(
        'https://s3.amazonaws.com',
      )
    },
  )

  it('fetches file previews from external S3 and Google Cloud storage locations', () => {
    expect(getPolicy(STACKS.production).policy.get('connect-src')).toEqual(
      expect.arrayContaining([
        'https://*.s3.amazonaws.com',
        'https://storage.googleapis.com',
      ]),
    )
  })

  it.each([
    {
      feature: "the entity sidebar's mentions (Europe PMC)",
      origin: 'https://www.ebi.ac.uk',
    },
    {
      feature: "the entity sidebar's citations (DataCite)",
      origin: 'https://api.datacite.org',
    },
    {
      feature: "Cite Project's formatted citation",
      origin: 'https://citation.doi.org',
    },
    {
      feature: "the Share action's short link",
      origin: 'https://api.short.io',
    },
  ])('connects to the external API for $feature', ({ origin }) => {
    expect(getPolicy(STACKS.production).policy.get('connect-src')).toContain(
      origin,
    )
  })

  it('frames PDF previews from object URLs', () => {
    expect(getPolicy(STACKS.production).policy.get('frame-src')).toContain(
      'blob:',
    )
  })

  it('shows wiki images, video, and audio from any HTTPS host, but not over plain HTTP', () => {
    const { policy } = getPolicy(STACKS.production)
    for (const directive of ['img-src', 'media-src']) {
      expect(policy.get(directive)).toContain('https:')
      expect(policy.get(directive)).not.toEqual(
        expect.arrayContaining([expect.stringMatching(/^(http:|\*)/)]),
      )
    }
  })

  it("frames the wiki video widget's YouTube and Vimeo players", () => {
    expect(getPolicy(STACKS.production).policy.get('frame-src')).toEqual(
      expect.arrayContaining([
        'https://www.youtube.com',
        'https://player.vimeo.com',
      ]),
    )
  })

  it("frames the sites the wiki's External Website widget allows, but not any site or bucket", () => {
    const frameSrc = getPolicy(STACKS.production).policy.get('frame-src')!
    expect(frameSrc).toEqual(
      expect.arrayContaining([
        'https://*.synapse.org',
        'https://*.sagebase.org',
        'https://s3.amazonaws.com/static.synapse.org/',
        'https://docs.google.com',
        'https://calendar.google.com',
        'https://sage-bionetworks.shinyapps.io',
        'https://sagebio.shinyapps.io',
        'https://olssol.shinyapps.io',
        'https://publish.smartsheet.com',
        'https://airtable.com',
      ]),
    )
    for (const source of frameSrc) {
      expect(source).not.toMatch(/^(https?:|\*|data:)$|^http:/)
    }
    expect(frameSrc).not.toContain('https://s3.amazonaws.com')
  })
})
