import { runInNewContext } from 'node:vm'
import { getPathFromLegacyHashUrl } from './LegacyHashUrl'

describe('getPathFromLegacyHashUrl', () => {
  it('moves a #! place into the path', () => {
    expect(
      getPathFromLegacyHashUrl({ hash: '#!Synapse:syn123/wiki/456' }),
    ).toBe('/Synapse:syn123/wiki/456')
    expect(getPathFromLegacyHashUrl({ hash: '#!Profile:v/projects' })).toBe(
      '/Profile:v/projects',
    )
  })

  it("moves a table query from the place token to the page's hash (SWC-6854)", () => {
    expect(
      getPathFromLegacyHashUrl({
        hash: '#!Synapse:syn123/tables/query/eyJzcWwi',
      }),
    ).toBe('/Synapse:syn123/tables/#query/eyJzcWwi')
  })

  it('moves table queries only for entity places, as SynapseWebClient did', () => {
    expect(getPathFromLegacyHashUrl({ hash: '#!Wiki:x/tables/query/y' })).toBe(
      '/Wiki:x/tables/query/y',
    )
  })

  it('leaves other hashes to the page', () => {
    expect(getPathFromLegacyHashUrl({ hash: '#query/eyJzcWwi' })).toBeNull()
    expect(getPathFromLegacyHashUrl({ hash: '' })).toBeNull()
  })

  it('keeps the redirect on this site', () => {
    expect(getPathFromLegacyHashUrl({ hash: '#!//example.com/x' })).toBe(
      '/example.com/x',
    )
    expect(getPathFromLegacyHashUrl({ hash: '#!\\/example.com' })).toBe(
      '/example.com',
    )
  })

  it.each(['#!\t//example.com', '#!/\n/example.com', '#!\r\\\t/example.com'])(
    'keeps the redirect on this site when tabs or line breaks split the slashes of %j',
    hash => {
      expect(getPathFromLegacyHashUrl({ hash })).toBe('/example.com')
    },
  )

  it('runs from its own source in an empty context, as an inline script does', () => {
    expect(
      runInNewContext(`(${getPathFromLegacyHashUrl.toString()})(location)`, {
        location: { hash: '#!Team:3456' },
      }),
    ).toBe('/Team:3456')
  })
})
