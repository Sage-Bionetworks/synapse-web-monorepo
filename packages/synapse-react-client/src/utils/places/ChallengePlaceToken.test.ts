import { describe, expect, it } from 'vitest'
import {
  ChallengeAreaLocation,
  getChallengeAreaPath,
  parseChallengeToken,
} from './ChallengePlaceToken'
import { parseSynapsePlaceToken } from './SynapsePlaceToken'

describe('parseChallengeToken', () => {
  it.each([
    undefined,
    '',
    'default',
    'garbage',
    'evaluationId=',
    'evaluationId',
    'other=1',
    'evaluationId=1=2',
    'evaluationId=abc',
    'evaluationId=9a',
    'evaluationId=9/acl',
    'evaluationId=..%2F9',
  ])('names the Challenge tab for %j', token => {
    expect(parseChallengeToken(token)).toEqual({ view: 'challenge' })
  })

  it.each<[string, ChallengeAreaLocation]>([
    ['newEvaluation', { view: 'createEvaluation' }],
    ['evaluationId=9', { view: 'editEvaluation', evaluationId: '9' }],
    ['other=1&evaluationId=9', { view: 'editEvaluation', evaluationId: '9' }],
  ])('parses %j', (token, expected) => {
    expect(parseChallengeToken(token)).toEqual(expected)
  })
})

describe('getChallengeAreaPath', () => {
  it.each<[ChallengeAreaLocation | undefined, string]>([
    [undefined, '/Synapse:syn1/challenge/'],
    [{ view: 'challenge' }, '/Synapse:syn1/challenge/'],
    [{ view: 'createEvaluation' }, '/Synapse:syn1/challenge/newEvaluation'],
    [
      { view: 'editEvaluation', evaluationId: '9' },
      '/Synapse:syn1/challenge/evaluationId=9',
    ],
  ])('names %j', (location, expected) => {
    expect(getChallengeAreaPath('syn1', location)).toBe(expected)
  })

  it.each<ChallengeAreaLocation>([
    { view: 'challenge' },
    { view: 'createEvaluation' },
    { view: 'editEvaluation', evaluationId: '9' },
  ])('round-trips %j through the Synapse place token', location => {
    const token = getChallengeAreaPath('syn1', location).replace(
      '/Synapse:',
      '',
    )
    expect(
      parseChallengeToken(parseSynapsePlaceToken(token).areaToken),
    ).toEqual(location)
  })
})
