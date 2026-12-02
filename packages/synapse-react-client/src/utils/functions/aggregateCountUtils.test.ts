import { FacetPostProcessingConfig } from '@sage-bionetworks/synapse-client'
import {
  formatPostProcessedCellCount,
  SUPPRESSED_COUNT_TEXT,
} from './aggregateCountUtils'
import { SUPPRESSED_FACET_VALUE_COUNT } from './enumerationFacet'

function rounding(roundTo: number): FacetPostProcessingConfig {
  return {
    algorithm: 'ROUNDING',
    parameters: {
      concreteType: 'org.sagebionetworks.repo.model.FacetRoundingParameters',
      roundTo,
    },
  }
}

const NOISE: FacetPostProcessingConfig = {
  algorithm: 'NOISE',
  parameters: {
    concreteType: 'org.sagebionetworks.repo.model.FacetNoiseParameters',
    binSize: 5,
    epsilon: 1,
  },
}

describe('formatPostProcessedCellCount', () => {
  it.each([
    {
      case: 'a rounded count, its bin lower bound, as its bin range',
      count: 5,
      facetPostProcessingConfig: rounding(5),
      expected: '5–9',
    },
    {
      case: 'a rounded count of 0 as its bin range',
      count: 0,
      facetPostProcessingConfig: rounding(5),
      expected: '0–4',
    },
    {
      case: 'a large rounded count with grouping separators',
      count: 1200,
      facetPostProcessingConfig: rounding(5),
      expected: `${(1200).toLocaleString()}–${(1204).toLocaleString()}`,
    },
    {
      case: 'a count rounded to a bin size of 1 as-is',
      count: 7,
      facetPostProcessingConfig: rounding(1),
      expected: '7',
    },
    {
      case: 'a noised count as approximate, not as a range',
      count: 12,
      facetPostProcessingConfig: NOISE,
      expected: '≈ 12',
    },
    {
      case: 'a masked rounded count as below k, not as a range',
      count: SUPPRESSED_FACET_VALUE_COUNT,
      facetPostProcessingConfig: rounding(5),
      suppressionThreshold: 20,
      expected: '< 20',
    },
    {
      case: 'a masked noised count as below k, not as approximate',
      count: SUPPRESSED_FACET_VALUE_COUNT,
      facetPostProcessingConfig: NOISE,
      suppressionThreshold: 20,
      expected: '< 20',
    },
  ])(
    'formats $case',
    ({ count, facetPostProcessingConfig, suppressionThreshold, expected }) => {
      expect(
        formatPostProcessedCellCount(count, {
          aggregateResultSummary: {
            postProcessingApplied: true,
            aggregateDataConfiguration: {
              sourceTableId: 'syn123',
              suppressionThreshold: suppressionThreshold ?? 20,
              facetPostProcessingConfig,
            },
          },
        }),
      ).toBe(expected)
    },
  )

  it('formats a masked count as suppressed when the summary has no threshold', () => {
    expect(
      formatPostProcessedCellCount(SUPPRESSED_FACET_VALUE_COUNT, {
        aggregateResultSummary: { postProcessingApplied: true },
      }),
    ).toBe(SUPPRESSED_COUNT_TEXT)
  })

  it('formats a count as approximate when the post-processing algorithm is unknown', () => {
    expect(
      formatPostProcessedCellCount(12, {
        aggregateResultSummary: { postProcessingApplied: true },
      }),
    ).toBe('≈ 12')
  })
})
