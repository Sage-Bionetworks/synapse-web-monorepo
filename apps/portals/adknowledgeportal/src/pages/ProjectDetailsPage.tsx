import {
  computationalSql,
  experimentalModelsSql,
  peopleSql,
  projectsSql,
  projectsTableId,
  publicationsSql,
  studiesSql,
  targetEnablingResourcesDetailsPageSql,
} from '@/config/resources'
import {
  COMPUTATIONAL_TOOLS_COLUMN_NAMES,
  computationalCardConfiguration,
} from '@/config/synapseConfigs/computational_tools'
import {
  EXPERIMENTAL_MODELS_COLUMN_NAMES,
  experimentalDetailsTableConfigurationColumnLinks,
  experimentalToolsCardConfiguration,
} from '@/config/synapseConfigs/experimental_tools'
import { PEOPLE_COLUMN_NAMES } from '@/config/synapseConfigs/people'
import {
  PROJECT_TABLE_COLUMN_NAMES,
  projectCardConfiguration,
} from '@/config/synapseConfigs/projects'
import {
  publicationCardProps,
  PUBLICATIONS_TABLE_COLUMN_NAMES,
} from '@/config/synapseConfigs/publications'
import {
  STUDY_TABLE_COLUMN_NAMES,
  studyCardConfiguration,
} from '@/config/synapseConfigs/studies'
import {
  TARGET_ENABLING_RESOURCES_COLUMN_NAMES,
  targetEnablingResourcesCardConfiguration,
} from '@/config/synapseConfigs/target_enabling_resources'
import DetailsPage from '@sage-bionetworks/synapse-portal-framework/components/DetailsPage/index'
import { DetailsPageContent } from '@sage-bionetworks/synapse-portal-framework/components/DetailsPage/DetailsPageContentLayout'
import { useDetailsPageContext } from '@sage-bionetworks/synapse-portal-framework/components/DetailsPage/DetailsPageContext'
import ToggleSynapseObjects from '@sage-bionetworks/synapse-portal-framework/components/ToggleSynapseObjects'
import { useGetPortalComponentSearchParams } from '@sage-bionetworks/synapse-portal-framework/utils/UseGetPortalComponentSearchParams'
import {
  ColumnSingleValueFilterOperator,
  ColumnSingleValueQueryFilter,
  Query,
} from '@sage-bionetworks/synapse-types'
import { useMemo } from 'react'
import type { CardConfiguration } from 'synapse-react-client/components/CardContainer/CardConfiguration'
import { CardContainerLogic } from 'synapse-react-client/components/CardContainerLogic/index'
import StandaloneQueryWrapper from 'synapse-react-client/components/StandaloneQueryWrapper/index'
import { splitAndTrim } from 'synapse-react-client/utils/functions/StringUtils'
import * as SynapseConstants from 'synapse-react-client/utils/SynapseConstants'

const { GRANT_NUMBER, GRANTS } = PROJECT_TABLE_COLUMN_NAMES

const PEOPLE_LIMIT = 6

const projectHeaderCardConfiguration: CardConfiguration = {
  ...projectCardConfiguration,
  isHeader: true,
}

// The project is selected by the page's SQL; clearing the URL's Grant Number keeps DetailsPage from also filtering on it.
const IGNORE_GRANT_NUMBER_SEARCH_PARAM = { [GRANT_NUMBER]: '' }

function toSqlStringLiteral(value: string) {
  return `'${value.replaceAll("'", "''")}'`
}

/**
 * Selects the project that a details page URL's `Grant Number` refers to: the project keyed by that value, or
 * otherwise a project listing it among its `Grant (s)` awards, which is how links from resources tagged with a
 * single award reach a project that groups several awards.
 */
function getProjectSql(requestedGrant: string) {
  const grant = requestedGrant.trim()
  // LIKE keeps resolving the partial and whitespace-padded values that existing links carry.
  const grantPattern = toSqlStringLiteral(`%${grant}%`)
  return `SELECT * FROM ${projectsTableId} WHERE "${GRANT_NUMBER}" LIKE ${grantPattern} OR "${GRANTS}" HAS_LIKE (${grantPattern}) ORDER BY CASE WHEN "${GRANT_NUMBER}" = ${toSqlStringLiteral(grant)} THEN 0 ELSE 1 END, isFeatured DESC`
}

/**
 * The grant values that a project's resources are tagged with: each award in `Grant (s)` for a project that groups
 * several awards, otherwise the project's `Grant Number`.
 */
function getProjectResourceGrants(
  grantNumber: string | null | undefined,
  grants: string | null | undefined,
) {
  const awards = grants ? [...new Set(splitAndTrim(grants))] : []
  const key = grantNumber?.trim()
  // A sub-project of a single award is keyed by a synthetic Grant Number (e.g. U19AG063744_5742) that its resources
  // carry instead of the award shared with its sibling sub-projects.
  return awards.length > 1 || !key ? awards : [key]
}

function getResourceQuery(
  sql: string,
  grantColumnName: string,
  grants: string[],
): Query {
  // LIKE, unlike HAS or IN, applies to both the STRING and STRING_LIST grant columns of the resource tables and
  // tolerates the stray whitespace in curated grant values. Its values are ORed.
  const grantFilter: ColumnSingleValueQueryFilter = {
    concreteType:
      'org.sagebionetworks.repo.model.table.ColumnSingleValueQueryFilter',
    columnName: grantColumnName,
    operator: ColumnSingleValueFilterOperator.LIKE,
    values: grants.map(grant => `%${grant}%`),
  }
  return { sql, additionalFilters: [grantFilter] }
}

function ProjectDetailsPageHeader() {
  const { value: grantNumber } = useDetailsPageContext(GRANT_NUMBER)
  const query = useMemo<Query | undefined>(() => {
    if (grantNumber == null) {
      return undefined
    }
    const grantNumberFilter: ColumnSingleValueQueryFilter = {
      concreteType:
        'org.sagebionetworks.repo.model.table.ColumnSingleValueQueryFilter',
      columnName: GRANT_NUMBER,
      operator: ColumnSingleValueFilterOperator.EQUAL,
      values: [grantNumber],
    }
    return { sql: projectsSql, additionalFilters: [grantNumberFilter] }
  }, [grantNumber])

  if (!query) {
    return null
  }
  return (
    <CardContainerLogic
      query={query}
      cardConfiguration={projectHeaderCardConfiguration}
    />
  )
}

function ProjectDetailsPageSections() {
  const { value: grantNumber } = useDetailsPageContext(GRANT_NUMBER)
  const { value: grantsValue } = useDetailsPageContext(GRANTS)

  const queries = useMemo(() => {
    const grants = getProjectResourceGrants(grantNumber, grantsValue)
    return {
      studies: getResourceQuery(
        studiesSql,
        STUDY_TABLE_COLUMN_NAMES.GRANT_NUMBER,
        grants,
      ),
      publications: getResourceQuery(
        publicationsSql,
        PUBLICATIONS_TABLE_COLUMN_NAMES.GRANT,
        grants,
      ),
      experimentalModels: getResourceQuery(
        experimentalModelsSql,
        EXPERIMENTAL_MODELS_COLUMN_NAMES.GRANT,
        grants,
      ),
      computationalTools: getResourceQuery(
        computationalSql,
        COMPUTATIONAL_TOOLS_COLUMN_NAMES.GRANT,
        grants,
      ),
      targetEnablingResources: getResourceQuery(
        targetEnablingResourcesDetailsPageSql,
        TARGET_ENABLING_RESOURCES_COLUMN_NAMES.GRANT,
        grants,
      ),
      people: {
        ...getResourceQuery(
          peopleSql,
          PEOPLE_COLUMN_NAMES.GRANT_NUMBER,
          grants,
        ),
        limit: PEOPLE_LIMIT,
      },
    }
  }, [grantNumber, grantsValue])

  return (
    <DetailsPageContent
      content={[
        {
          title: 'Studies',
          id: 'Studies',
          element: (
            <CardContainerLogic
              cardConfiguration={studyCardConfiguration}
              query={queries.studies}
            />
          ),
        },
        {
          title: 'Publications',
          id: 'Publications',
          element: (
            <CardContainerLogic
              query={queries.publications}
              cardConfiguration={publicationCardProps}
            />
          ),
        },
        {
          title: 'Experimental Models',
          id: 'Experimental Models',
          element: (
            <ToggleSynapseObjects
              icon1={'table'}
              synapseObject1={
                <StandaloneQueryWrapper
                  query={queries.experimentalModels}
                  rgbIndex={4}
                  columnLinks={experimentalDetailsTableConfigurationColumnLinks}
                  hideQueryCount
                />
              }
              icon2={'cards'}
              synapseObject2={
                <CardContainerLogic
                  query={queries.experimentalModels}
                  cardConfiguration={experimentalToolsCardConfiguration}
                />
              }
            />
          ),
        },
        {
          title: 'Computational Tools',
          id: 'Computational Tools',
          element: (
            <CardContainerLogic
              query={queries.computationalTools}
              cardConfiguration={computationalCardConfiguration}
            />
          ),
        },
        {
          title: 'Target Enabling Resources',
          id: 'Target Enabling Resources',
          element: (
            <CardContainerLogic
              query={queries.targetEnablingResources}
              cardConfiguration={targetEnablingResourcesCardConfiguration}
            />
          ),
        },
        {
          title: 'People',
          id: 'People',
          element: (
            <CardContainerLogic
              query={queries.people}
              cardConfiguration={{
                type: SynapseConstants.MEDIUM_USER_CARD,
              }}
            />
          ),
        },
      ]}
    />
  )
}

function ProjectDetailsPage() {
  const { [GRANT_NUMBER]: requestedGrant = '' } =
    useGetPortalComponentSearchParams()
  const sql = useMemo(() => getProjectSql(requestedGrant), [requestedGrant])

  return (
    <DetailsPage
      showMenu={true}
      sql={sql}
      searchParams={IGNORE_GRANT_NUMBER_SEARCH_PARAM}
      header={<ProjectDetailsPageHeader />}
      resourcePrimaryKey={[GRANT_NUMBER]}
    >
      <ProjectDetailsPageSections />
    </DetailsPage>
  )
}

export default ProjectDetailsPage
