import type { CardConfiguration } from 'synapse-react-client/components/CardContainer/CardConfiguration'
import type { QueryWrapperPlotNavProps } from 'synapse-react-client/components/QueryWrapperPlotNav/QueryWrapperPlotNav'
import * as SynapseConstants from 'synapse-react-client/utils/SynapseConstants'
import {
  defaultSearchConfiguration,
  projectsSearchIndexId,
  projectsSql,
} from '../resources'
import { SearchQueryWrapperPlotNavProps } from 'synapse-react-client/components/SearchQueryWrapperPlotNav/SearchQueryWrapperPlotNav'
import { TargetEnum } from 'synapse-react-client/utils/html/TargetEnum'

const rgbIndex = 4
export const projectCardConfiguration: CardConfiguration = {
  type: SynapseConstants.GENERIC_CARD,
  descriptionConfig: {
    showFullDescriptionByDefault: false,
  },
  genericCardSchema: {
    type: 'Project',
    title: 'name',
    subTitle: 'principalInvestigators',
    description: 'abstract',
    secondaryLabels: ['institutions', 'program', 'grant'],
  },
  secondaryLabelLimit: 4,
  titleLinkConfig: {
    isMarkdown: false,
    baseURL: 'Explore/Projects',
    URLColumnName: 'shortName',
    urlParamStyle: 'path-segment',
    matchColumnName: 'shortName',
    target: TargetEnum.CURRENT_WINDOW,
  },
  labelLinkConfig: [
    {
      isMarkdown: false,
      matchColumnName: 'moreInformation',
      linkColumnName: 'moreInformationURL',
    },
  ],
}

const projectsQueryWrapperPlotNavProps: QueryWrapperPlotNavProps = {
  rgbIndex,
  sql: projectsSql,
  shouldDeepLink: true,
  name: 'Projects',
  cardConfiguration: projectCardConfiguration,
  // unitDescription: 'Projects',
  facetsToPlot: [
    // 'name', //PORTALS-3259
    'institutions',
    'principalInvestigators',
    // 'grant', //PORTALS-3259
    // 'Program',
  ],
  searchConfiguration: defaultSearchConfiguration,
}

export const projectsSearch: SearchQueryWrapperPlotNavProps = {
  rgbIndex,
  name: 'Projects',
  shouldDeepLink: false,
  cardConfiguration: projectCardConfiguration,
  facetsToPlot: ['institutions', 'principalInvestigators'],
  searchIndexId: projectsSearchIndexId,
  autocompleteFieldName: 'name',
  hideTopLevelControls: false,
  hideQueryCount: false,
}

export default projectsQueryWrapperPlotNavProps
