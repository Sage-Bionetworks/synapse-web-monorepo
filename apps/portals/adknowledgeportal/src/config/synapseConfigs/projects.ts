import type { CardConfiguration } from 'synapse-react-client/components/CardContainer/CardConfiguration'
import type { QueryWrapperPlotNavProps } from 'synapse-react-client/components/QueryWrapperPlotNav/QueryWrapperPlotNav'
import * as SynapseConstants from 'synapse-react-client/utils/SynapseConstants'
import { projectsSearchIndexId, projectsSql } from '../resources'
import { SearchQueryWrapperPlotNavProps } from 'synapse-react-client/components/SearchQueryWrapperPlotNav/SearchQueryWrapperPlotNav'

const rgbIndex = 4

export const PROJECT_TABLE_COLUMN_NAMES = {
  PROGRAM: 'Program',
  GRANT_NUMBER: 'Grant Number',
  GRANTS: 'Grant (s)',
}

export const projectCardConfiguration: CardConfiguration = {
  type: SynapseConstants.GENERIC_CARD,
  genericCardSchema: {
    type: 'Project',
    title: 'Name',
    subTitle: 'Principal Investigators',
    description: 'Abstract',
    secondaryLabels: [
      'Institutions',
      'Program',
      'Grant Number',
      'More Information',
    ],
  },
  secondaryLabelLimit: 4,
  titleLinkConfig: {
    isMarkdown: false,
    baseURL: 'Explore/Projects/DetailsPage',
    URLColumnName: 'Grant Number',
    matchColumnName: 'Grant Number',
  },
  labelLinkConfig: [
    {
      isMarkdown: false,
      matchColumnName: 'More Information',
      linkColumnName: 'More Information URL',
    },
  ],
}

export const projectsQueryWrapperPlotNavProps: QueryWrapperPlotNavProps = {
  rgbIndex,
  sql: projectsSql,
  shouldDeepLink: true,
  name: 'Projects',
  cardConfiguration: projectCardConfiguration,
  // unitDescription: 'Projects',
  searchConfiguration: {
    searchable: [
      'Name',
      'Grant Number',
      'Program',
      'Principal Investigators',
      'Institutions',
      'Abstract',
    ],
  },
}

export const projectsSearch: SearchQueryWrapperPlotNavProps = {
  rgbIndex,
  name: 'Projects',
  shouldDeepLink: false,
  cardConfiguration: projectCardConfiguration,
  searchIndexId: projectsSearchIndexId,
  autocompleteFieldName: 'Name',
  hideTopLevelControls: false,
  hideQueryCount: false,
}
