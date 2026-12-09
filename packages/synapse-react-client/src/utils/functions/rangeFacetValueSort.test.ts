import { VALUE_NOT_SET } from '@/utils/SynapseConstants'
import { sortRangeFacetValues } from './rangeFacetValueSort'

const identity = (value: string) => value

describe('sortRangeFacetValues', () => {
  it('sorts bounded and open-ended ranges numerically, keeping VALUE_NOT_SET last', () => {
    const values = [
      '56-60',
      VALUE_NOT_SET,
      '90+',
      '6-10',
      '0-5',
      '11-15',
      '86-89',
    ]
    expect(sortRangeFacetValues(values, identity)).toEqual([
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
      sortRangeFacetValues(['0-10', '0.5-1.5', '0+', '0-5'], identity),
    ).toEqual(['0-5', '0-10', '0+', '0.5-1.5'])
  })

  it('does not mutate the input', () => {
    const values = ['6-10', '0-5']
    sortRangeFacetValues(values, identity)
    expect(values).toEqual(['6-10', '0-5'])
  })

  it.each([
    [['0-5', '6-10', 'unknown']],
    [['0-5', '-6-10']],
    [['2020-01-01', '2021-01-01']],
    [[VALUE_NOT_SET]],
    [[]],
  ])('returns undefined unless every value is a numeric range: %j', values => {
    expect(sortRangeFacetValues(values, identity)).toBeUndefined()
  })
})
