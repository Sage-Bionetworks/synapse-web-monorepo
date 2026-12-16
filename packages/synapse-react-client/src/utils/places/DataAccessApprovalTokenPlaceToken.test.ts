import { parseDataAccessApprovalTokenPlaceToken } from './DataAccessApprovalTokenPlaceToken'

describe('parseDataAccessApprovalTokenPlaceToken', () => {
  it.each([
    ['default', ''],
    ['DEFAULT', ''],
    ['a%7Cb', 'a|b'],
    ['%E0%A4%A', '%E0%A4%A'],
  ])('reads %j as %j', (token, value) => {
    expect(parseDataAccessApprovalTokenPlaceToken(token)).toBe(value)
  })
})
