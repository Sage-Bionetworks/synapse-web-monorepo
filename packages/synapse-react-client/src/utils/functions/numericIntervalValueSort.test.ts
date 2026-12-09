import { VALUE_NOT_SET } from '@/utils/SynapseConstants'
import { sortNumericIntervalValues } from './numericIntervalValueSort'

const identity = (value: string) => value

describe('sortNumericIntervalValues', () => {
  it('sorts bounded and open-ended intervals numerically, keeping VALUE_NOT_SET last', () => {
    const values = [
      '56-60',
      VALUE_NOT_SET,
      '90+',
      '6-10',
      '0-5',
      '11-15',
      '86-89',
    ]
    expect(sortNumericIntervalValues(values, identity)).toEqual([
      '0-5',
      '6-10',
      '11-15',
      '56-60',
      '86-89',
      '90+',
      VALUE_NOT_SET,
    ])
  })

  it('breaks ties on the lower bound with the upper bound', () => {
    expect(
      sortNumericIntervalValues(['0-10', '0.5-1.5', '0+', '0-5'], identity),
    ).toEqual(['0-5', '0-10', '0+', '0.5-1.5'])
  })

  it('does not mutate the input', () => {
    const values = ['6-10', '0-5']
    sortNumericIntervalValues(values, identity)
    expect(values).toEqual(['6-10', '0-5'])
  })

  it.each([
    [['0-5', '6-10', 'unknown']],
    [['0-5', '-6-10']],
    [['2020-01-01', '2021-01-01']],
    [[VALUE_NOT_SET]],
    [[]],
  ])(
    'returns undefined unless every value is a numeric interval: %j',
    values => {
      expect(sortNumericIntervalValues(values, identity)).toBeUndefined()
    },
  )
})
