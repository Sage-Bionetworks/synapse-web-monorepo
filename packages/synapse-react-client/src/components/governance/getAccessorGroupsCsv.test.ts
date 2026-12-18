import { formatDate } from '@/utils/functions/DateFormatter'
import dayjs from 'dayjs'
import { describe, expect, it } from 'vitest'
import {
  ACCESSOR_GROUPS_CSV_FIELDS,
  getAccessorGroupExpiresOnText,
  getAccessorGroupPrincipalIds,
  getAccessorGroupsCsv,
} from './getAccessorGroupsCsv'

const EXPIRED_ON = '2027-03-04T05:06:07.000Z'
const HEADER = ACCESSOR_GROUPS_CSV_FIELDS.join(',')

describe('getAccessorGroupsCsv', () => {
  it('writes the header and one row per group with Synapse emails', () => {
    const csv = getAccessorGroupsCsv(
      [
        {
          accessRequirementId: '9',
          submitterId: '1',
          accessorIds: ['1', '2'],
          expiredOn: EXPIRED_ON,
        },
      ],
      new Map([
        ['1', 'alice'],
        ['2', 'bob'],
      ]),
    )
    expect(csv).toBe(
      `Submitter,Accessors,Expires On\nalice@synapse.org,alice@synapse.org bob@synapse.org,${formatDate(dayjs(EXPIRED_ON))}\n`,
    )
  })

  it('writes the principal ID when a user name is missing', () => {
    const csv = getAccessorGroupsCsv(
      [{ submitterId: '1', accessorIds: ['3'] }],
      new Map([['1', 'alice']]),
    )
    expect(csv.split('\n')[1]).toBe('alice@synapse.org,3,')
  })

  it('quotes fields with commas or quotes', () => {
    const csv = getAccessorGroupsCsv(
      [{ submitterId: '1', accessorIds: [] }],
      new Map([['1', 'a,"b']]),
    )
    expect(csv.split('\n')[1]).toBe('"a,""b@synapse.org",,')
  })

  it('writes only the header when there are no groups', () => {
    expect(getAccessorGroupsCsv([], new Map())).toBe(`${HEADER}\n`)
  })
})

describe('getAccessorGroupPrincipalIds', () => {
  it('collects each submitter and accessor once and skips missing IDs', () => {
    expect(
      getAccessorGroupPrincipalIds([
        { submitterId: '1', accessorIds: ['1', '2'] },
        { accessorIds: ['3', '2'] },
        {},
      ]),
    ).toEqual(['1', '2', '3'])
  })
})

describe('getAccessorGroupExpiresOnText', () => {
  it('is empty for a group that never expires', () => {
    expect(getAccessorGroupExpiresOnText(undefined)).toBe('')
    expect(getAccessorGroupExpiresOnText(new Date(0).toISOString())).toBe('')
  })
})
