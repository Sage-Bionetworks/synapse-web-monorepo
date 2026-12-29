import {
  DetailsPageTabConfig,
  DetailsPageTabs,
} from '@sage-bionetworks/synapse-portal-framework/components/DetailsPage/DetailsPageTabs'
import DetailsPage from '@sage-bionetworks/synapse-portal-framework/components/DetailsPage/index'
import { ColumnSingleValueFilterOperator } from '@sage-bionetworks/synapse-types'
import { Outlet, useParams } from 'react-router'
import { CardContainerLogic } from 'synapse-react-client/components/CardContainerLogic/CardContainerLogic'
import { studiesSql } from '../../config/resources'
import studyHeaderSvg from '../../config/style/study-header.svg?url'
import {
  studyCardConfiguration,
  studyColumnAliases,
  studyDoiConfiguration,
} from '../../config/synapseConfigs/studies'
import {
  STUDY_DETAILS_PAGE_DATA_TAB_PATH,
  STUDY_DETAILS_PAGE_DATASETS_TAB_PATH,
  STUDY_DETAILS_PAGE_DETAILS_TAB_PATH,
} from '@/config/routeConstants'
import { createDetailPageRouteExports } from '@sage-bionetworks/synapse-portal-framework/utils/detailPageRouteUtils'
import { metadataConfig } from './StudyDetailsPage.config'
import { portalMetadata } from '../../config/portalMetadata'
import ErrorPage, {
  SynapseErrorType,
} from 'synapse-react-client/components/error/ErrorPage'

export { metadataConfig }

const _routeExports = createDetailPageRouteExports(
  metadataConfig,
  portalMetadata,
)
export const loader = _routeExports.loader
export const clientLoader = _routeExports.clientLoader
export const meta = _routeExports.meta

export const studyDetailsPageTabConfig: DetailsPageTabConfig[] = [
  {
    title: 'Study Details',
    path: STUDY_DETAILS_PAGE_DETAILS_TAB_PATH,
    iconName: 'study',
    tooltip: 'Description, methods, acknowledgements and related studies',
  },
  {
    title: 'Study Files',
    path: STUDY_DETAILS_PAGE_DATA_TAB_PATH,
    iconName: 'database',
    tooltip: 'All of the Data generated within this study',
    iconClassName: 'tab-database',
  },
  {
    title: 'Study Datasets',
    path: STUDY_DETAILS_PAGE_DATASETS_TAB_PATH,
    iconName: 'dataset',
    tooltip: 'Datasets associated with this study',
  },
] satisfies DetailsPageTabConfig[]

function StudyDetailsPage() {
  const { studyKey } = useParams<{ studyKey: string }>()

  if (!studyKey) {
    return <ErrorPage type={SynapseErrorType.NOT_FOUND} gotoPlace={() => {}} />
  }

  return (
    <DetailsPage
      header={
        <CardContainerLogic
          sql={studiesSql}
          cardConfiguration={{
            ...studyCardConfiguration,
            secondaryLabelLimit: Infinity,
            iconOptions: { study: studyHeaderSvg },
            isHeader: true,
          }}
          columnAliases={studyColumnAliases}
          isAlignToLeftNav
          searchParams={{ studyKey }}
        />
      }
      sql={studiesSql}
      sqlOperator={ColumnSingleValueFilterOperator.LIKE}
      ContainerProps={{
        maxWidth: 'xl',
      }}
      resourcePrimaryKey={['studyKey']}
      disableCanonicalUrl
      portalDOIConfiguration={studyDoiConfiguration}
    >
      <DetailsPageTabs tabConfig={studyDetailsPageTabConfig} />
      <Outlet
        context={{ defaultTabPath: STUDY_DETAILS_PAGE_DETAILS_TAB_PATH }}
      />
    </DetailsPage>
  )
}

export default StudyDetailsPage
