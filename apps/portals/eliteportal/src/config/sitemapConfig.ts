import {
  DetailPageConfig,
  SitemapConfig,
} from '@sage-bionetworks/synapse-portal-framework/sitemap/types'
import {
  programsSql,
  projectsSql,
  studiesSql,
  datasetsSql,
  modelsSql,
  computationalSql,
} from './resources'

const detailPages: DetailPageConfig[] = [
  {
    path: 'Explore/Projects',
    sql: projectsSql,
    primaryKeyColumn: 'shortName',
    urlParamStyle: 'path-segment',
  },
  {
    path: 'Explore/Programs',
    sql: programsSql,
    primaryKeyColumn: 'program',
    urlParamStyle: 'path-segment',
  },
  {
    path: 'Explore/Studies',
    sql: studiesSql,
    primaryKeyColumn: 'studyKey',
    urlParamStyle: 'path-segment',
  },
  {
    path: 'Explore/Datasets',
    sql: datasetsSql,
    primaryKeyColumn: 'id',
    urlParamStyle: 'path-segment',
  },
  {
    path: 'Explore/Models',
    sql: modelsSql,
    primaryKeyColumn: 'id',
    urlParamStyle: 'path-segment',
  },
  {
    path: 'Explore/Computational Tools',
    sql: computationalSql,
    primaryKeyColumn: 'name',
    urlParamStyle: 'path-segment',
  },
]

const sitemapConfig: SitemapConfig = {
  detailPages,
}

export default sitemapConfig
