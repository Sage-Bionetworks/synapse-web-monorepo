import { DetailsPageContent } from '@sage-bionetworks/synapse-portal-framework/components/DetailsPage/DetailsPageContentLayout'
import { DetailsPageContextConsumer } from '@sage-bionetworks/synapse-portal-framework/components/DetailsPage/DetailsPageContext'
import DetailsPage from '@sage-bionetworks/synapse-portal-framework/components/DetailsPage/index'
import { CardContainerLogic } from 'synapse-react-client/components/CardContainerLogic/CardContainerLogic'
import { programsSql, projectsSql, studiesSql } from '../config/resources'
import { programCardConfiguration } from '../config/synapseConfigs/programs'
import { projectCardConfiguration } from '../config/synapseConfigs/projects'
import { studyCardConfiguration } from '../config/synapseConfigs/studies'
import { ColumnSingleValueFilterOperator } from '@sage-bionetworks/synapse-types/src'
import { createDetailPageRouteExports } from '@sage-bionetworks/synapse-portal-framework/utils/detailPageRouteUtils'
import { useParams } from 'react-router'
import { metadataConfig } from './ProgramDetailsPage.config'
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

function ProgramDetailsPage() {
  const { program } = useParams<{ program: string }>()

  if (!program) {
    return <ErrorPage type={SynapseErrorType.NOT_FOUND} gotoPlace={() => {}} />
  }
  return (
    <DetailsPage
      header={
        <CardContainerLogic
          sql={programsSql}
          cardConfiguration={{
            ...programCardConfiguration,
            titleLinkConfig: {
              isMarkdown: false,
              overrideLinkURLColumnName: 'moreInformationURL',
              baseURL: 'Explore/Programs',
              URLColumnName: '',
              matchColumnName: '',
            },
            isHeader: true,
          }}
          searchParams={{ program }}
          sqlOperator={ColumnSingleValueFilterOperator.EQUAL}
        />
      }
      sql={programsSql}
      resourcePrimaryKey={['program']}
      disableCanonicalUrl
    >
      <DetailsPageContent
        content={[
          {
            id: 'Projects',
            title: 'Projects',
            element: (
              <DetailsPageContextConsumer columnName={'program'}>
                {({ value }) => (
                  <CardContainerLogic
                    cardConfiguration={projectCardConfiguration}
                    sql={projectsSql}
                    searchParams={{ program: value! }}
                    sqlOperator={ColumnSingleValueFilterOperator.EQUAL}
                  />
                )}
              </DetailsPageContextConsumer>
            ),
          },
          {
            id: 'Studies',
            title: 'Studies',
            element: (
              <DetailsPageContextConsumer columnName={'program'}>
                {({ value }) => (
                  <CardContainerLogic
                    cardConfiguration={studyCardConfiguration}
                    sql={studiesSql}
                    searchParams={{ program: value! }}
                    sqlOperator={ColumnSingleValueFilterOperator.EQUAL}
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

export default ProgramDetailsPage
