import { DetailsPageContent } from '@sage-bionetworks/synapse-portal-framework/components/DetailsPage/DetailsPageContentLayout'
import { DetailsPageContextConsumer } from '@sage-bionetworks/synapse-portal-framework/components/DetailsPage/DetailsPageContext'
import DetailsPage from '@sage-bionetworks/synapse-portal-framework/components/DetailsPage/index'
import {
  ColumnSingleValueFilterOperator,
  ColumnMultiValueFunction,
} from '@sage-bionetworks/synapse-types'
import { CardContainerLogic } from 'synapse-react-client/components/CardContainerLogic/CardContainerLogic'
import * as SynapseConstants from 'synapse-react-client/utils/SynapseConstants'
import {
  computationalSql,
  datasetsSql,
  peopleSql,
  projectsSql,
  publicationsSql,
  studiesSql,
} from '../config/resources'
import { computationalCardConfiguration } from '../config/synapseConfigs/computational_tools'
import { datasetCardConfiguration } from '../config/synapseConfigs/datasets'
import { projectCardConfiguration } from '../config/synapseConfigs/projects'
import { publicationCardProps } from '../config/synapseConfigs/publications'
import { studyCardConfiguration } from '../config/synapseConfigs/studies'
import { createDetailPageRouteExports } from '@sage-bionetworks/synapse-portal-framework/utils/detailPageRouteUtils'
import { useParams } from 'react-router'
import { metadataConfig } from './ProjectDetailsPage.config'
import { portalMetadata } from '../config/portalMetadata'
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

function ProjectDetailsPage() {
  const { shortName } = useParams<{ shortName: string }>()

  if (!shortName) {
    return <ErrorPage type={SynapseErrorType.NOT_FOUND} gotoPlace={() => {}} />
  }

  return (
    <DetailsPage
      header={
        <CardContainerLogic
          sql={projectsSql}
          cardConfiguration={{
            ...projectCardConfiguration,
            titleLinkConfig: {
              isMarkdown: false,
              overrideLinkURLColumnName: 'externalWebsite',
              baseURL: 'Explore/Projects',
              URLColumnName: '',
              matchColumnName: '',
            },
            isHeader: true,
          }}
          searchParams={{ shortName }}
        />
      }
      sql={projectsSql}
      resourcePrimaryKey={['shortName']}
      disableCanonicalUrl
    >
      <DetailsPageContent
        content={[
          {
            id: 'Studies',
            title: 'Studies',
            element: (
              <CardContainerLogic
                cardConfiguration={studyCardConfiguration}
                sql={studiesSql}
                searchParams={{ project: shortName }}
              />
            ),
          },
          {
            id: 'Datasets',
            title: 'Datasets',
            element: (
              <CardContainerLogic
                cardConfiguration={datasetCardConfiguration}
                sql={datasetsSql}
                searchParams={{ project: shortName }}
                sqlOperator={ColumnMultiValueFunction.HAS}
              />
            ),
          },
          {
            id: 'Publications',
            title: 'Publications',
            element: (
              <DetailsPageContextConsumer columnName={'grant'}>
                {({ value }) => (
                  <CardContainerLogic
                    cardConfiguration={publicationCardProps}
                    sql={publicationsSql}
                    searchParams={{ grant: value! }}
                    sqlOperator={ColumnMultiValueFunction.HAS}
                  />
                )}
              </DetailsPageContextConsumer>
            ),
          },
          {
            id: 'People',
            title: 'People',
            element: (
              <DetailsPageContextConsumer columnName={'grant'}>
                {({ value }) => (
                  <CardContainerLogic
                    sql={peopleSql}
                    limit={6}
                    cardConfiguration={{
                      type: SynapseConstants.MEDIUM_USER_CARD,
                    }}
                    searchParams={{ grant: value! }}
                    sqlOperator={ColumnMultiValueFunction.HAS}
                  />
                )}
              </DetailsPageContextConsumer>
            ),
          },
          {
            id: 'Computational Tools',
            title: 'Computational Tools',
            element: (
              <DetailsPageContextConsumer columnName={'shortName'}>
                {({ value }) => (
                  <CardContainerLogic
                    cardConfiguration={computationalCardConfiguration}
                    sqlOperator={ColumnSingleValueFilterOperator.EQUAL}
                    sql={computationalSql}
                    searchParams={{ project: value! }}
                  />
                )}
              </DetailsPageContextConsumer>
            ),
          },
        ]}
      />
    </DetailsPage>
  )
}

export default ProjectDetailsPage
