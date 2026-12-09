import { VALUE_NOT_SET } from '@/utils/SynapseConstants'
import {
  ColumnModel,
  ColumnTypeEnum,
  FacetColumnResult,
  FacetColumnSortConfig,
  QueryResultBundle,
} from '@sage-bionetworks/synapse-types'
import {
  isNumericIntervalFacet,
  sortNumericIntervalFacetValues,
} from './numericIntervalValueSort'

const COLUMN_NAME = 'binnedAge'

function getBundle(
  values: string[],
  facetSortConfig?: FacetColumnSortConfig,
): QueryResultBundle {
  const columnModel: ColumnModel = {
    id: '1',
    name: COLUMN_NAME,
    columnType: ColumnTypeEnum.STRING,
    facetType: 'enumeration',
    facetSortConfig,
  }
  return {
    concreteType: 'org.sagebionetworks.repo.model.table.QueryResultBundle',
    columnModels: [columnModel],
    facets: [
      {
        concreteType:
          'org.sagebionetworks.repo.model.table.FacetColumnResultValues',
        columnName: COLUMN_NAME,
        facetType: 'enumeration',
        facetValues: values.map(value => ({
          value,
          count: 1,
          isSelected: false,
        })),
      },
    ],
  }
}

function getSortedValues(bundle: QueryResultBundle) {
  const facet = sortNumericIntervalFacetValues(bundle)?.facets?.[0]
  return facet?.concreteType ===
    'org.sagebionetworks.repo.model.table.FacetColumnResultValues'
    ? facet.facetValues.map(({ value }) => value)
    : undefined
}

describe('sortNumericIntervalFacetValues', () => {
  it('sorts bounded and open-ended intervals numerically, keeping VALUE_NOT_SET last', () => {
    const bundle = getBundle([
      '56-60',
      VALUE_NOT_SET,
      '90+',
      '6-10',
      '0-5',
      '11-15',
      '86-89',
    ])
    expect(getSortedValues(bundle)).toEqual([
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
    const bundle = getBundle(['0-10', '0.5-1.5', '0+', '0-5'])
    expect(getSortedValues(bundle)).toEqual(['0-5', '0-10', '0+', '0.5-1.5'])
  })

  it('sorts binned facet values', () => {
    const bundle: QueryResultBundle = {
      ...getBundle([]),
      facets: [
        {
          concreteType:
            'org.sagebionetworks.repo.model.table.FacetColumnResultBinnedValues',
          columnName: COLUMN_NAME,
          facetType: 'enumeration',
          binSize: 10,
          binnedValues: ['56-60', '6-10'].map(value => ({
            value,
            binMin: 0,
            isSelected: false,
          })),
        },
      ],
    }
    const facet = sortNumericIntervalFacetValues(bundle)?.facets?.[0]
    expect(facet).toMatchObject({
      binnedValues: [{ value: '6-10' }, { value: '56-60' }],
    })
  })

  it('sorts when the column sorts by ascending value', () => {
    const bundle = getBundle(['56-60', '6-10'], {
      property: 'VALUE',
      direction: 'ASC',
    })
    expect(getSortedValues(bundle)).toEqual(['6-10', '56-60'])
  })

  it.each<FacetColumnSortConfig>([
    { property: 'FREQUENCY', direction: 'DESC' },
    { property: 'FREQUENCY', direction: 'ASC' },
    { property: 'VALUE', direction: 'DESC' },
    // The server defaults to FREQUENCY and DESC
    { property: 'VALUE' },
    { direction: 'ASC' },
  ])('keeps the server order when the column sorts by %j', sortConfig => {
    const bundle = getBundle(['56-60', '6-10'], sortConfig)
    expect(getSortedValues(bundle)).toEqual(['56-60', '6-10'])
  })

  it('keeps the server order when the bundle has no column model for the facet', () => {
    const bundle = { ...getBundle(['56-60', '6-10']), columnModels: [] }
    expect(getSortedValues(bundle)).toEqual(['56-60', '6-10'])
  })

  it('does not mutate the input', () => {
    const bundle = getBundle(['6-10', '0-5'])
    sortNumericIntervalFacetValues(bundle)
    expect(bundle).toEqual(getBundle(['6-10', '0-5']))
  })

  it('leaves range facets unchanged', () => {
    const rangeFacet: FacetColumnResult = {
      concreteType:
        'org.sagebionetworks.repo.model.table.FacetColumnResultRange',
      columnName: COLUMN_NAME,
      facetType: 'range',
      columnMin: '0',
      columnMax: '10',
    }
    const bundle = { ...getBundle([]), facets: [rangeFacet] }
    expect(sortNumericIntervalFacetValues(bundle)?.facets).toEqual([rangeFacet])
  })
})

describe('isNumericIntervalFacet', () => {
  it('is true when every value other than VALUE_NOT_SET is a numeric interval', () => {
    expect(
      isNumericIntervalFacet(
        ['0-5', '90+', VALUE_NOT_SET].map(value => ({ value })),
      ),
    ).toBe(true)
  })

  it.each([
    [['0-5', '6-10', 'unknown']],
    [['0-5', '-6-10']],
    [['2020-01-01', '2021-01-01']],
    [[VALUE_NOT_SET]],
    [[]],
  ])('is false for %j', values => {
    expect(isNumericIntervalFacet(values.map(value => ({ value })))).toBe(false)
  })
})
