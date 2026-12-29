import type { CardConfiguration } from 'synapse-react-client/components/CardContainer/CardConfiguration'
import type { QueryWrapperPlotNavProps } from 'synapse-react-client/components/QueryWrapperPlotNav/QueryWrapperPlotNav'
import * as SynapseConstants from 'synapse-react-client/utils/SynapseConstants'
import {
  defaultSearchConfiguration,
  programsSearchIndexId,
  programsSql,
} from '../resources'
import { SearchQueryWrapperPlotNavProps } from 'synapse-react-client/components/SearchQueryWrapperPlotNav/SearchQueryWrapperPlotNav'
import { TargetEnum } from 'synapse-react-client/utils/html/TargetEnum'

const rgbIndex = 4
export const programCardConfiguration: CardConfiguration = {
  type: SynapseConstants.GENERIC_CARD,
  descriptionConfig: {
    showFullDescriptionByDefault: false,
  },
  genericCardSchema: {
    type: 'Program',
    title: 'fullName',
    subTitle: 'shortDescription',
    description: 'longDescription',
    // secondaryLabels: ['website'],
    imageFileHandleColumnName: 'homepageImage',
    thumbnailRequiresPadding: true,
  },
  secondaryLabelLimit: 4,
  titleLinkConfig: {
    isMarkdown: false,
    baseURL: 'Explore/Programs',
    URLColumnName: 'program',
    urlParamStyle: 'path-segment',
    matchColumnName: 'program',
    target: TargetEnum.CURRENT_WINDOW,
  },
}

const programsQueryWrapperPlotNavProps: QueryWrapperPlotNavProps = {
  rgbIndex,
  sql: programsSql,
  shouldDeepLink: true,
  name: 'Programs',
  cardConfiguration: programCardConfiguration,
  searchConfiguration: defaultSearchConfiguration,
}

export const programsSearch: SearchQueryWrapperPlotNavProps = {
  rgbIndex,
  name: 'Programs',
  shouldDeepLink: false,
  cardConfiguration: programCardConfiguration,
  searchIndexId: programsSearchIndexId,
  autocompleteFieldName: 'fullName',
  hideTopLevelControls: false,
  hideQueryCount: false,
}

export default programsQueryWrapperPlotNavProps
