import { mockTableEntity } from '@/mocks/entity/mockTableEntity'
import { AggregateResultSummary } from '@sage-bionetworks/synapse-client'
import { ColumnTypeEnum } from '@sage-bionetworks/synapse-types'
import { Meta, StoryObj } from '@storybook/react-vite'
import { QueryContextProvider } from '@/components/QueryContext/QueryContext'
import SynapseTableCell, { SynapseTableCellProps } from './SynapseTableCell'

const meta: Meta<SynapseTableCellProps> = {
  title: 'Explore/SynapseTableCell',
  component: SynapseTableCell,
  tags: ['autodocs'],
  render: args => (
    <QueryContextProvider
      // @ts-expect-error - incomplete mock
      queryContext={{
        entityId: mockTableEntity.id,
      }}
    >
      <SynapseTableCell {...args} />
    </QueryContextProvider>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const String: Story = {
  args: {
    columnType: ColumnTypeEnum.STRING,
    columnValue: 'stringValue',
  },
}

export const NoValue: Story = {
  args: {
    columnType: ColumnTypeEnum.STRING,
    columnValue: null,
  },
}

export const Integer: Story = {
  args: {
    columnType: ColumnTypeEnum.INTEGER,
    columnValue: '1000',
  },
}

const roundingSummary: AggregateResultSummary = {
  postProcessingApplied: true,
  aggregateDataConfiguration: {
    sourceTableId: 'syn123',
    suppressionThreshold: 20,
    facetPostProcessingConfig: {
      algorithm: 'ROUNDING',
      parameters: {
        concreteType: 'org.sagebionetworks.repo.model.FacetRoundingParameters',
        roundTo: 5,
      },
    },
  },
}

/** A post-processed count rounded to bins of 5 holds its bin's lower bound and shows as the bin. */
export const RoundedPostProcessedCount: Story = {
  args: {
    columnType: ColumnTypeEnum.INTEGER,
    columnValue: '25',
    postProcessedCountSummary: roundingSummary,
  },
}

/** A post-processed count below the suppression threshold is masked as -1. */
export const MaskedPostProcessedCount: Story = {
  args: {
    columnType: ColumnTypeEnum.INTEGER,
    columnValue: '-1',
    postProcessedCountSummary: roundingSummary,
  },
}

/** A noised post-processed count is approximate. */
export const NoisedPostProcessedCount: Story = {
  args: {
    columnType: ColumnTypeEnum.INTEGER,
    columnValue: '27',
    postProcessedCountSummary: {
      postProcessingApplied: true,
      aggregateDataConfiguration: {
        sourceTableId: 'syn123',
        suppressionThreshold: 20,
        facetPostProcessingConfig: {
          algorithm: 'NOISE',
          parameters: {
            concreteType: 'org.sagebionetworks.repo.model.FacetNoiseParameters',
            binSize: 5,
            epsilon: 1,
          },
        },
      },
    },
  },
}

export const EmptyJSONObject: Story = {
  args: {
    columnType: ColumnTypeEnum.JSON,
    columnValue: JSON.stringify({}),
  },
}

export const EmptyJSONArray: Story = {
  args: {
    columnType: ColumnTypeEnum.JSON,
    columnValue: JSON.stringify([]),
  },
}

export const JSONObject: Story = {
  args: {
    columnType: ColumnTypeEnum.JSON,
    columnValue: JSON.stringify({
      string: 'hello',
      numberInt: 2,
      numberDbl: 1.75,
      null: null,
      boolean: false,
    }),
  },
}

export const JSONArray: Story = {
  args: {
    columnType: ColumnTypeEnum.JSON,
    columnValue: JSON.stringify(['foo', 1000, null, true, false]),
  },
}

export const ComplexJSONType: Story = {
  args: {
    columnType: ColumnTypeEnum.JSON,
    columnValue: JSON.stringify([
      {
        foo: [
          'bar',
          'baz',
          {
            qux: ['quux', 'abc'],
            lorem: 'ipsum',
          },
        ],
      },
      null,
      'baz',
    ]),
  },
}
