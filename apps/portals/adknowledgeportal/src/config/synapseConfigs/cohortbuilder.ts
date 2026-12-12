import type { CohortBuilderProps } from 'synapse-react-client/components/CohortBuilder/CohortBuilder'
import type {
  QBConditionDefinition,
  QBGroupDefinition,
} from 'synapse-react-client/components/QueryBuilder/QueryBuilderTypes'
import {
  cohortBuilderFilesTableId,
  cohortBuilderParticipantsSourceTableId,
  cohortBuilderParticipantsTableId,
} from '../resources'

const allBraakStages: QBConditionDefinition = {
  columnName: 'Braak',
  op: 'is_any_of',
  values: [
    'None',
    'Stage I',
    'Stage II',
    'Stage III',
    'Stage IV',
    'Stage V',
    'Stage VI',
  ],
}

/** Participants with both single-nucleus RNA-seq and ATAC-seq data, from a 10x multiome assay or separate assays. */
const multiomeAssays: QBGroupDefinition = {
  combinator: 'AND',
  children: [
    {
      columnName: 'Assays',
      op: 'is_any_of',
      values: ['10x multiome', 'snrnaSeq'],
    },
    {
      columnName: 'Assays',
      op: 'is_any_of',
      values: ['10x multiome', 'snATACSeq'],
    },
  ],
}

const neocorticalTissues: QBConditionDefinition = {
  columnName: 'tissues',
  op: 'is_any_of',
  values: [
    'inferior temporal gyrus',
    'dorsolateral prefrontal cortex',
    'angular gyrus',
  ],
}

export const cohortBuilderProps: CohortBuilderProps = {
  participantsTableId: cohortBuilderParticipantsTableId,
  filesTableId: cohortBuilderFilesTableId,
  participantsSourceTableId: cohortBuilderParticipantsSourceTableId,
  shouldDeepLink: true,
  sampleQueries: {
    'Hippocampal Multiome Across All Braak Stages': {
      combinator: 'AND',
      children: [
        multiomeAssays,
        allBraakStages,
        {
          columnName: 'tissues',
          op: 'is_any_of',
          values: [
            'insular cortex',
            'medial entorhinal cortex',
            'lateral entorhinal cortex',
            'hippocampus',
          ],
        },
      ],
    },
    'Neocortical Multiome Across All Braak Stages': {
      combinator: 'AND',
      children: [multiomeAssays, allBraakStages, neocorticalTissues],
    },
    'Neocortical Multiome, Ages 71+, APOE4-Typed': {
      combinator: 'AND',
      children: [
        {
          columnName: 'binnedAge',
          op: 'is_any_of',
          values: ['71-75', '76-80', '81-85', '86-89', '90+'],
        },
        { columnName: 'apoe4Status', op: 'is_any_of', values: ['no', 'yes'] },
        multiomeAssays,
        allBraakStages,
        neocorticalTissues,
      ],
    },
  },
}
