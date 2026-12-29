import {
  ENTITY_AREAS,
  getSynapsePlacePath,
  parseSynapsePlaceToken,
  SynapsePlace,
} from './SynapsePlaceToken'

describe('parseSynapsePlaceToken', () => {
  it('reads the entity ID alone', () => {
    expect(parseSynapsePlaceToken('syn123')).toEqual({
      entityId: 'syn123',
      isDraft: false,
      versionNumber: undefined,
      area: undefined,
    })
  })

  it('reads a version from dot notation or a version segment', () => {
    expect(parseSynapsePlaceToken('syn123.4')).toMatchObject({
      entityId: 'syn123',
      versionNumber: 4,
    })
    expect(parseSynapsePlaceToken('syn123/version/4/files')).toMatchObject({
      entityId: 'syn123',
      versionNumber: 4,
      area: 'files',
    })
    expect(parseSynapsePlaceToken('syn123/VERSION/5')).toMatchObject({
      versionNumber: 5,
      area: undefined,
    })
  })

  it('reads a draft request', () => {
    expect(parseSynapsePlaceToken('syn123.draft/datasets/')).toEqual({
      entityId: 'syn123',
      isDraft: true,
      versionNumber: undefined,
      area: 'datasets',
    })
  })

  it('reads the area case-insensitively, and the area token after it', () => {
    expect(parseSynapsePlaceToken('syn123/Wiki/456')).toMatchObject({
      area: 'wiki',
      areaToken: '456',
    })
    expect(
      parseSynapsePlaceToken('syn123/discussion/threadId=1&replyId=2'),
    ).toMatchObject({ area: 'discussion', areaToken: 'threadId=1&replyId=2' })
    expect(parseSynapsePlaceToken('syn123/metadata/tasks/7')).toMatchObject({
      area: 'metadata',
      areaToken: 'tasks/7',
    })
  })

  it.each(ENTITY_AREAS)('reads the %s area', area => {
    expect(parseSynapsePlaceToken(`syn123/${area.toUpperCase()}`).area).toBe(
      area,
    )
  })

  it('drops empty segments at the end, as Java split did', () => {
    expect(parseSynapsePlaceToken('syn123/files/').areaToken).toBeUndefined()
    expect(parseSynapsePlaceToken('syn123/wiki/456//').areaToken).toBe('456')
  })

  it('ignores trailing commas and periods copied from prose (SWC-6646)', () => {
    expect(parseSynapsePlaceToken('syn123.')).toMatchObject({
      entityId: 'syn123',
      versionNumber: undefined,
    })
    expect(parseSynapsePlaceToken('syn123/wiki/456,.')).toMatchObject({
      areaToken: '456',
    })
  })

  it('ignores an invalid version or area', () => {
    expect(parseSynapsePlaceToken('syn123.x/files')).toMatchObject({
      versionNumber: undefined,
      isDraft: false,
      area: 'files',
    })
    expect(parseSynapsePlaceToken('syn123.3/version/x/files')).toMatchObject({
      versionNumber: 3,
      area: 'files',
    })
    expect(parseSynapsePlaceToken('syn123/unknown/456')).toMatchObject({
      area: undefined,
      areaToken: '456',
    })
  })
})

describe('getSynapsePlacePath', () => {
  it('builds the path of an entity, a version and an area', () => {
    expect(getSynapsePlacePath({ entityId: 'syn1' })).toBe('/Synapse:syn1')
    expect(getSynapsePlacePath({ entityId: 'syn1', versionNumber: 2 })).toBe(
      '/Synapse:syn1.2',
    )
    expect(
      getSynapsePlacePath({
        entityId: 'syn1',
        versionNumber: 2,
        area: 'tables',
      }),
    ).toBe('/Synapse:syn1.2/tables/')
  })

  it('builds the path of a draft and of an area token', () => {
    expect(getSynapsePlacePath({ entityId: 'syn1', isDraft: true })).toBe(
      '/Synapse:syn1.draft',
    )
    expect(
      getSynapsePlacePath({
        entityId: 'syn1',
        versionNumber: 2,
        isDraft: true,
      }),
    ).toBe('/Synapse:syn1.2')
    expect(
      getSynapsePlacePath({ entityId: 'syn1', area: 'wiki', areaToken: '45' }),
    ).toBe('/Synapse:syn1/wiki/45')
    expect(getSynapsePlacePath({ entityId: 'syn1', areaToken: '45' })).toBe(
      '/Synapse:syn1',
    )
  })

  const roundTripPlaces: SynapsePlace[] = ENTITY_AREAS.flatMap(area => [
    { entityId: 'syn1', isDraft: false, area },
    { entityId: 'syn1', isDraft: false, versionNumber: 3, area },
    { entityId: 'syn1', isDraft: true, area, areaToken: '45' },
    { entityId: 'syn1', isDraft: false, area, areaToken: 'tasks/7' },
    {
      entityId: 'syn1',
      isDraft: false,
      versionNumber: 2,
      area,
      areaToken: 'threadId=1&replyId=2',
    },
  ])

  it.each(roundTripPlaces)('is the inverse of parsing for %o', place => {
    const token = getSynapsePlacePath(place).replace('/Synapse:', '')
    expect(parseSynapsePlaceToken(token)).toEqual({
      versionNumber: undefined,
      ...place,
    })
  })
})
