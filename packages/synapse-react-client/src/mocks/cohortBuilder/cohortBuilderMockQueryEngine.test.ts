import { BUNDLE_MASK_QUERY_COUNT } from '@/utils/SynapseConstants'
import { AggregateDataConfiguration } from '@sage-bionetworks/synapse-client'
import { QueryBundleRequest } from '@sage-bionetworks/synapse-types'
import { ELITE_MOCK_PROFILE } from './cohortBuilderMockProfiles'
import { runCohortBuilderMockQuery } from './cohortBuilderMockQueryEngine'
import { createCohortBuilderSyntheticData } from './cohortBuilderSyntheticData'

const data = createCohortBuilderSyntheticData(ELITE_MOCK_PROFILE)
const entityId = ELITE_MOCK_PROFILE.participantsVirtualTableId

const validPreview: AggregateDataConfiguration = {
  sourceTableId: ELITE_MOCK_PROFILE.participantsSourceTableId,
  suppressionThreshold: 20,
  approvedVirtualTableIds: [entityId],
  facetPostProcessingConfig: {
    algorithm: 'NOISE',
    parameters: {
      concreteType: 'org.sagebionetworks.repo.model.FacetNoiseParameters',
      binSize: 5,
      epsilon: 1,
    },
  },
}

function previewCount(aggregateDataPreview: AggregateDataConfiguration) {
  const request: QueryBundleRequest = {
    concreteType: 'org.sagebionetworks.repo.model.table.QueryBundleRequest',
    entityId,
    partMask: BUNDLE_MASK_QUERY_COUNT,
    query: { sql: `SELECT * FROM ${entityId}` },
    aggregateDataPreview,
  }
  return runCohortBuilderMockQuery(data, request, 'FULL')
}

describe('runCohortBuilderMockQuery aggregate data preview validation', () => {
  it('runs a preview with a source in the lineage and complete NOISE parameters', () => {
    const result = previewCount(validPreview)

    expect(result.status).toBe(200)
  })

  it.each([
    {
      case: 'without a sourceTableId',
      preview: { ...validPreview, sourceTableId: undefined },
      reason: "Property: 'sourceTableId' is required and cannot be null",
    },
    {
      case: 'whose sourceTableId is not in the lineage of the queried table',
      preview: { ...validPreview, sourceTableId: 'syn1' },
      reason:
        'aggregateDataConfiguration.sourceTableId must be the queried object or one of its dependencies: syn1',
    },
    {
      case: 'without a facet post-processing config',
      preview: { ...validPreview, facetPostProcessingConfig: undefined },
      reason:
        'aggregateDataConfiguration.facetPostProcessingConfig is required.',
    },
    {
      case: 'with NOISE parameters that have no binSize',
      preview: {
        ...validPreview,
        facetPostProcessingConfig: {
          algorithm: 'NOISE',
          parameters: {
            concreteType: 'org.sagebionetworks.repo.model.FacetNoiseParameters',
            epsilon: 1,
          },
        },
      },
      reason: 'binSize is required.',
    },
  ] as const)('rejects a preview $case', ({ preview, reason }) => {
    const result = previewCount(
      // Models a request body that omits a property the type requires.
      preview as AggregateDataConfiguration,
    )

    expect(result).toEqual({
      status: 400,
      body: {
        concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
        reason,
      },
    })
  })
})
