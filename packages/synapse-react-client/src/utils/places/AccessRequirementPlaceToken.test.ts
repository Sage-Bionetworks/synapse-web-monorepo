import { RestrictableObjectType } from '@sage-bionetworks/synapse-client'
import {
  AccessRequirementSubject,
  getAccessRequirementPath,
  getAccessRequirementsPath,
  parseAccessRequirementPlaceToken,
  parseAccessRequirementsPlaceToken,
} from './AccessRequirementPlaceToken'
import { parsePlaceUrl } from './PlaceUrl'

const ENTITY_SUBJECT: AccessRequirementSubject = {
  id: 'syn9',
  type: RestrictableObjectType.ENTITY,
}
const TEAM_SUBJECT: AccessRequirementSubject = {
  id: '9001',
  type: RestrictableObjectType.TEAM,
}

function tokenOf(path: string): string {
  return parsePlaceUrl(path)!.token
}

describe('AccessRequirements place token', () => {
  it.each([
    [ENTITY_SUBJECT, '/AccessRequirements:ID=syn9&TYPE=ENTITY'],
    [TEAM_SUBJECT, '/AccessRequirements:ID=9001&TYPE=TEAM'],
  ])('builds the path of %j and parses it back', (subject, path) => {
    expect(getAccessRequirementsPath(subject)).toBe(path)
    expect(parseAccessRequirementsPlaceToken(tokenOf(path))).toEqual(subject)
  })

  it('reads ID and TYPE in any order, ignoring the case of TYPE', () => {
    expect(parseAccessRequirementsPlaceToken('TYPE=team&ID=9001')).toEqual(
      TEAM_SUBJECT,
    )
    expect(parseAccessRequirementsPlaceToken('ID=syn9&TYPE=Entity')).toEqual(
      ENTITY_SUBJECT,
    )
  })

  it.each([
    'default',
    '',
    'ID=syn9',
    'TYPE=ENTITY',
    'ID=syn9&TYPE=PROJECT',
    'ID=1&TYPE=EVALUATION',
    'ID=syn9x&TYPE=ENTITY',
    'ID=syn9&TYPE=TEAM',
    'ID=1%2F..%2F..%2Fversion%3F&TYPE=TEAM',
    'ID=syn1%2F..%2Fx&TYPE=ENTITY',
  ])('has no subject for %j', token => {
    expect(parseAccessRequirementsPlaceToken(token)).toBeNull()
  })

  it('accepts an entity ID with any case of its prefix', () => {
    expect(parseAccessRequirementsPlaceToken('ID=SYN9&TYPE=ENTITY')).toEqual({
      id: 'SYN9',
      type: RestrictableObjectType.ENTITY,
    })
  })

  it('names an entity given by its bare number by its Synapse ID', () => {
    expect(parseAccessRequirementsPlaceToken('ID=9001&TYPE=ENTITY')).toEqual({
      id: 'syn9001',
      type: RestrictableObjectType.ENTITY,
    })
  })
})

describe('AccessRequirement place token', () => {
  it.each([
    ['123', undefined, '/AccessRequirement:AR_ID=123'],
    [123, ENTITY_SUBJECT, '/AccessRequirement:AR_ID=123&TYPE=ENTITY&ID=syn9'],
    [123, TEAM_SUBJECT, '/AccessRequirement:AR_ID=123&TYPE=TEAM&ID=9001'],
  ])(
    'builds the path of AR %j for %j and parses it back',
    (id, subject, path) => {
      expect(getAccessRequirementPath(id, subject)).toBe(path)
      expect(parseAccessRequirementPlaceToken(tokenOf(path))).toEqual({
        accessRequirementId: String(id),
        ...(subject ? { subject } : {}),
      })
    },
  )

  it('reads the thread and a subject whose TYPE has any case', () => {
    expect(
      parseAccessRequirementPlaceToken('AR_ID=5&threadId=77&ID=9001&TYPE=team'),
    ).toEqual({
      accessRequirementId: '5',
      subject: TEAM_SUBJECT,
      threadId: '77',
    })
  })

  it.each([
    ['default', {}],
    ['AR_ID=abc', {}],
    ['AR_ID=5&TYPE=ENTITY', { accessRequirementId: '5' }],
    ['AR_ID=5&ID=syn9&TYPE=nope', { accessRequirementId: '5' }],
    ['AR_ID=5&threadId=x', { accessRequirementId: '5' }],
    ['AR_ID=5&ID=1&TYPE=EVALUATION', { accessRequirementId: '5' }],
    ['AR_ID=5&ID=1%2F..&TYPE=TEAM', { accessRequirementId: '5' }],
  ])('drops the invalid values of %j', (token, place) => {
    expect(parseAccessRequirementPlaceToken(token)).toEqual(place)
  })
})
