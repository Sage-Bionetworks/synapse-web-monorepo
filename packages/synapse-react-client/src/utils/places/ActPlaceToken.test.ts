import {
  SubmissionState,
  VerificationStateEnum,
} from '@sage-bionetworks/synapse-client'
import {
  ACT_DATA_ACCESS_SUBMISSION_DASHBOARD_PATH,
  getActAccessApprovalsPath,
  getActDataAccessSubmissionsPath,
  getActPath,
  parseActAccessApprovalsPlaceToken,
  parseActDataAccessSubmissionsPlaceToken,
  parseActPlaceToken,
} from './ActPlaceToken'
import { parsePlaceUrl } from './PlaceUrl'

function tokenOf(path: string): string {
  return parsePlaceUrl(path)!.token
}

describe('ACT place token', () => {
  it.each([
    [{}, '/ACT:default'],
    [{ state: VerificationStateEnum.SUBMITTED }, '/ACT:state=SUBMITTED'],
    [
      { state: VerificationStateEnum.APPROVED, submitterId: '42' },
      '/ACT:state=APPROVED&submitterID=42',
    ],
  ])('builds the path of %j and parses it back', (filters, path) => {
    expect(getActPath(filters)).toBe(path)
    expect(parseActPlaceToken(tokenOf(path))).toEqual(filters)
  })

  it('builds the default path without filters', () => {
    expect(getActPath()).toBe('/ACT:default')
  })

  it('reads the state ignoring case', () => {
    expect(parseActPlaceToken('state=suspended')).toEqual({
      state: VerificationStateEnum.SUSPENDED,
    })
  })

  it.each(['state=NOPE', 'submitterID=abc', 'state=&submitterID='])(
    'drops the invalid values of %j',
    token => {
      expect(parseActPlaceToken(token)).toEqual({})
    },
  )
})

describe('ACTDataAccessSubmissions place token', () => {
  it.each([
    [{ accessRequirementId: '5' }, '/ACTDataAccessSubmissions:AR_ID=5'],
    [
      {
        accessRequirementId: '5',
        accessorId: '42',
        state: SubmissionState.REJECTED,
      },
      '/ACTDataAccessSubmissions:AR_ID=5&ACCESSOR_USER_ID=42&STATE=REJECTED',
    ],
    [{}, '/ACTDataAccessSubmissions:default'],
  ])('builds the path of %j and parses it back', (filters, path) => {
    expect(getActDataAccessSubmissionsPath(filters)).toBe(path)
    expect(parseActDataAccessSubmissionsPlaceToken(tokenOf(path))).toEqual(
      filters,
    )
  })

  it('reads the state ignoring case and drops invalid values', () => {
    expect(
      parseActDataAccessSubmissionsPlaceToken(
        'STATE=approved&AR_ID=x&ACCESSOR_USER_ID=y',
      ),
    ).toEqual({ state: SubmissionState.APPROVED })
    expect(parseActDataAccessSubmissionsPlaceToken('STATE=NOPE')).toEqual({})
  })
})

describe('ACTAccessApprovals place token', () => {
  it.each([
    [{ accessRequirementId: '5' }, '/ACTAccessApprovals:AR_ID=5'],
    [
      {
        accessRequirementId: '5',
        submitterId: '1',
        accessorId: '2',
        expiresBefore: 1700000000000,
      },
      '/ACTAccessApprovals:AR_ID=5&SUBMITTER_USER_ID=1&ACCESSOR_USER_ID=2&EXPIRES_BEFORE=1700000000000',
    ],
    [{}, '/ACTAccessApprovals:default'],
  ])('builds the path of %j and parses it back', (filters, path) => {
    expect(getActAccessApprovalsPath(filters)).toBe(path)
    expect(parseActAccessApprovalsPlaceToken(tokenOf(path))).toEqual(filters)
  })

  it('drops invalid values', () => {
    expect(
      parseActAccessApprovalsPlaceToken(
        'AR_ID=abc&SUBMITTER_USER_ID=x&ACCESSOR_USER_ID=1.5&EXPIRES_BEFORE=soon',
      ),
    ).toEqual({})
  })
})

describe('ACT_DATA_ACCESS_SUBMISSION_DASHBOARD_PATH', () => {
  it('is the default dashboard place', () => {
    expect(ACT_DATA_ACCESS_SUBMISSION_DASHBOARD_PATH).toBe(
      '/ACTDataAccessSubmissionDashboard:default',
    )
  })
})
