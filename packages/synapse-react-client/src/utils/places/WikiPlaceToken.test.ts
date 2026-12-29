import { ObjectType } from '@sage-bionetworks/synapse-types'
import {
  findWikiAlias,
  getWikiPlacePath,
  parseWikiPlaceToken,
  WIKI_ALIASES,
} from './WikiPlaceToken'

describe('parseWikiPlaceToken', () => {
  it("names an owner's root page", () => {
    expect(parseWikiPlaceToken('syn123/ENTITY')).toEqual({
      ownerObjectType: ObjectType.ENTITY,
      ownerObjectId: 'syn123',
      wikiPageId: undefined,
    })
  })

  it.each([
    ['ENTITY', ObjectType.ENTITY],
    ['evaluation', ObjectType.EVALUATION],
    ['Access_Requirement', ObjectType.ACCESS_REQUIREMENT],
  ])('names a page of a wiki owned by a %s', (ownerType, ownerObjectType) => {
    expect(parseWikiPlaceToken(`9/${ownerType}/456`)).toEqual({
      ownerObjectType,
      ownerObjectId: '9',
      wikiPageId: '456',
    })
  })

  it('ignores a trailing slash, as Java split did', () => {
    expect(parseWikiPlaceToken('syn123/ENTITY/456/')?.wikiPageId).toBe('456')
  })

  it.each([
    ['an alias', 'DigitalHealth'],
    ['an owner without a type', 'syn123'],
    ['an owner type that has no wiki', 'syn123/TEAM/1'],
    ['too many parts', 'syn123/ENTITY/456/7'],
    ['no owner', '/ENTITY/456'],
    ['an owner type that is a key of every object', 'syn123/constructor'],
  ])('names no wiki for %s', (_, token) => {
    expect(parseWikiPlaceToken(token)).toBeNull()
  })
})

describe('getWikiPlacePath', () => {
  it('builds the path that parses back to the same wiki page', () => {
    const wikiPage = WIKI_ALIASES.Governance
    const path = getWikiPlacePath(wikiPage)

    expect(path).toBe('/Wiki:syn2502577/ENTITY/65109')
    expect(parseWikiPlaceToken(path.slice('/Wiki:'.length))).toEqual(wikiPage)
  })

  it("leaves out the page of an owner's root page", () => {
    expect(
      getWikiPlacePath({
        ownerObjectType: ObjectType.ENTITY,
        ownerObjectId: 'syn1',
      }),
    ).toBe('/Wiki:syn1/ENTITY')
  })
})

describe('findWikiAlias', () => {
  it('finds a configured alias exactly', () => {
    expect(findWikiAlias('DigitalHealth')).toEqual({
      ownerObjectType: ObjectType.ENTITY,
      ownerObjectId: 'syn3722562',
      wikiPageId: '499419',
    })
    expect(findWikiAlias('digitalhealth')).toBeNull()
  })

  it('finds nothing for a name that is not an alias', () => {
    expect(findWikiAlias('toString')).toBeNull()
  })
})
