import type { CardConfiguration } from 'synapse-react-client/components/CardContainer/CardConfiguration'
import type { QueryWrapperPlotNavProps } from 'synapse-react-client/components/QueryWrapperPlotNav/QueryWrapperPlotNav'
import * as SynapseConstants from 'synapse-react-client/utils/SynapseConstants'
import { SearchQueryWrapperPlotNavProps } from 'synapse-react-client/components/SearchQueryWrapperPlotNav/SearchQueryWrapperPlotNav'
import {
  publicationsSearchIndexId,
  publicationsSql,
  rgbIndex,
} from '../resources'

const columnAliases = {
  pub_med_id: 'PubMed ID',
  pub_med_link: 'PubMed Link',
  doi: 'DOI',
  publication_year: 'Year',
  nam_id: 'NAM ID',
  study_id: 'Study',
  grant_id: 'Grant ID',
  dataset_alias: 'Dataset',
  publication_accessibility: 'Accessibility',
}

export const publicationCardConfiguration: CardConfiguration = {
  type: SynapseConstants.GENERIC_CARD,
  genericCardSchema: {
    title: 'publication_title',
    type: SynapseConstants.PUBLICATION,
    subTitle: 'authors',
    includeShareButton: true,
    includeCitation: true,
    defaultCitationFormat: 'nature',
    secondaryLabels: [
      'journal',
      'publication_year',
      'keywords',
      'tissue',
      'assay',
      'doi',
      'pub_med_link',
      'publication_accessibility',
    ],
  },
  labelLinkConfig: [
    {
      isMarkdown: true,
      matchColumnName: 'pub_med_link',
    },
    {
      isMarkdown: true,
      matchColumnName: 'doi',
    },
  ],
  secondaryLabelLimit: 8,
}

const publicationsQueryWrapperPlotNavProps: QueryWrapperPlotNavProps = {
  rgbIndex,
  sql: publicationsSql,
  name: 'Publications',
  shouldDeepLink: true,
  cardConfiguration: publicationCardConfiguration,
  columnAliases,
  defaultShowPlots: false,
  searchConfiguration: {
    searchable: [
      'publication_title',
      'authors',
      'journal',
      'doi',
      'pub_med_id',
      'keywords',
    ],
  },
}

export default publicationsQueryWrapperPlotNavProps

export const publicationsSearch: SearchQueryWrapperPlotNavProps = {
  rgbIndex,
  name: 'Publications',
  shouldDeepLink: false,
  cardConfiguration: publicationCardConfiguration,
  columnAliases,
  searchIndexId: publicationsSearchIndexId,
  autocompleteFieldName: 'publication_title',
  defaultShowPlots: false,
  hideTopLevelControls: false,
  hideQueryCount: false,
}
