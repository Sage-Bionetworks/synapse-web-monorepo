import { DetailsPageContent } from '@sage-bionetworks/synapse-portal-framework/components/DetailsPage/DetailsPageContentLayout'
import { DetailsPageContextConsumer } from '@sage-bionetworks/synapse-portal-framework/components/DetailsPage/DetailsPageContext'
import DetailsPage from '@sage-bionetworks/synapse-portal-framework/components/DetailsPage/index'
import {
  ColumnMultiValueFunction,
  ColumnSingleValueFilterOperator,
} from '@sage-bionetworks/synapse-types'
import { CardContainerLogic } from 'synapse-react-client/components/CardContainerLogic/CardContainerLogic'
// import * as SynapseConstants from 'synapse-react-client/utils/SynapseConstants'
import {
  computationalSql,
  peopleSql,
  projectsSql,
  publicationsSql,
} from '../config/resources'
import { computationalCardConfiguration } from '../config/synapseConfigs/computational_tools'
import { projectCardConfiguration } from '@/config/synapseConfigs/projects'
import { SynapseConstants } from 'synapse-react-client'
import ErrorPage, {
  SynapseErrorType,
} from 'synapse-react-client/components/error/ErrorPage'
import { publicationCardProps } from '@/config/synapseConfigs/publications'
import { createDetailPageRouteExports } from '@sage-bionetworks/synapse-portal-framework/utils/detailPageRouteUtils'
import { useParams } from 'react-router'
import { metadataConfig } from './ToolDetailsPage.config'
import { portalMetadata } from '../config/portalMetadata'

export { metadataConfig }

const _routeExports = createDetailPageRouteExports(
  metadataConfig,
  portalMetadata,
)
export const loader = _routeExports.loader
export const clientLoader = _routeExports.clientLoader
export const meta = _routeExports.meta

function ToolDetailsPage() {
  const { name } = useParams<{ name: string }>()

  if (!name) {
    return <ErrorPage type={SynapseErrorType.NOT_FOUND} gotoPlace={() => {}} />
  }
  return (
    <DetailsPage
      header={
        <CardContainerLogic
          sql={computationalSql}
          cardConfiguration={{
            ...computationalCardConfiguration,
            titleLinkConfig: undefined,
            isHeader: true,
          }}
          searchParams={{ name }}
        />
      }
      sql={computationalSql}
      resourcePrimaryKey={['name']}
      disableCanonicalUrl
    >
      <DetailsPageContent
        content={[
          {
            id: 'Related Projects',
            title: 'Related Projects',

            element: (
              <DetailsPageContextConsumer columnName={'grants'}>
                {({ value }) => (
                  <CardContainerLogic
                    cardConfiguration={projectCardConfiguration}
                    sql={projectsSql}
                    searchParams={{ grant: value! }}
                    sqlOperator={ColumnMultiValueFunction.HAS}
                  />
                )}
              </DetailsPageContextConsumer>
            ),
          },
          {
            id: 'Related People',
            title: 'Related People',
            element: (
              <DetailsPageContextConsumer columnName={'id'}>
                {({ value }) => (
                  <CardContainerLogic
                    sql={peopleSql}
                    limit={6}
                    cardConfiguration={{
                      type: SynapseConstants.MEDIUM_USER_CARD,
                    }}
                    searchParams={{ computationalToolIds: value! }}
                    sqlOperator={ColumnMultiValueFunction.HAS}
                  />
                )}
              </DetailsPageContextConsumer>
            ),
          },
          {
            id: 'Related Publications',
            title: 'Related Publications',

            element: (
              <DetailsPageContextConsumer columnName={'PubmedId'}>
                {({ value }) => (
                  <CardContainerLogic
                    cardConfiguration={publicationCardProps}
                    sql={publicationsSql}
                    searchParams={{ PubmedId: value! }}
                    sqlOperator={ColumnSingleValueFilterOperator.IN}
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

export default ToolDetailsPage
