import { projectsTableId } from '@/config/resources'
import { PROJECT_TABLE_COLUMN_NAMES } from '@/config/synapseConfigs/projects'
import {
  ColumnMultiValueFunction,
  ColumnMultiValueFunctionQueryFilter,
  ColumnSingleValueFilterOperator,
  ColumnSingleValueQueryFilter,
  Query,
} from '@sage-bionetworks/synapse-types'
import { splitAndTrim } from 'synapse-react-client/utils/functions/StringUtils'

const { GRANT_NUMBER, GRANTS } = PROJECT_TABLE_COLUMN_NAMES

/** A resource table's column of grant values; `isList` when it is a STRING_LIST column. */
export type ResourceGrantColumn = {
  name: string
  isList: boolean
}

function toSqlStringLiteral(value: string) {
  return `'${value.replaceAll("'", "''")}'`
}

/**
 * Selects the project that a details page URL's `Grant Number` refers to: the project keyed by that value, or
 * otherwise a project listing it among its `Grant (s)` awards, which is how links from resources tagged with a
 * single award reach a project that groups several awards.
 */
export function getProjectSql(requestedGrant: string) {
  const grant = requestedGrant.trim()
  // LIKE keeps resolving the partial and whitespace-padded values that existing links carry.
  const grantPattern = toSqlStringLiteral(`%${grant}%`)
  const matchesGrant = `"${GRANT_NUMBER}" LIKE ${grantPattern} OR "${GRANTS}" HAS_LIKE (${grantPattern})`
  const exactKeyFirst = `CASE WHEN "${GRANT_NUMBER}" = ${toSqlStringLiteral(grant)} THEN 0 ELSE 1 END`
  return `SELECT * FROM ${projectsTableId} WHERE ${matchesGrant} ORDER BY ${exactKeyFirst}, isFeatured DESC`
}

/**
 * The LIKE patterns matching the grant values that a project's resources are tagged with: each award in `Grant (s)`
 * for a project that groups several awards, otherwise the project's `Grant Number`.
 */
export function getProjectResourceGrantPatterns(
  grantNumber: string | null | undefined,
  grantsValue: string | null | undefined,
) {
  const awards = grantsValue ? [...new Set(splitAndTrim(grantsValue))] : []
  const key = grantNumber?.trim()
  const groupsSeveralAwards = awards.length > 1
  if (groupsSeveralAwards || !key) {
    // An award is matched whole, allowing for stray whitespace: as a substring it would also match the synthetic keys
    // of its sub-projects (e.g. U19AG063744_5742), whose resources belong to those projects.
    return awards.flatMap(award => [
      award,
      `% ${award}`,
      `${award} %`,
      `% ${award} %`,
    ])
  }
  // A key is matched as a substring, which also covers resources tagged with a decorated form of the grant
  // (e.g. 1R01AG057912, U01AG072464-03). A sub-project's key is a synthetic Grant Number (e.g. U19AG063744_5742) that
  // its resources carry instead of the award shared with its sibling sub-projects.
  return [`%${key}%`]
}

/** A query of a resource table for the rows whose grant column matches any of `grantPatterns`. */
export function getResourceQuery(
  sql: string,
  grantColumn: ResourceGrantColumn,
  grantPatterns: string[],
): Query {
  // Synapse applies LIKE to a STRING_LIST column's serialized list, so a whole-value pattern only matches its items
  // through HAS_LIKE. Both forms OR their values.
  const grantFilter:
    | ColumnSingleValueQueryFilter
    | ColumnMultiValueFunctionQueryFilter = grantColumn.isList
    ? {
        concreteType:
          'org.sagebionetworks.repo.model.table.ColumnMultiValueFunctionQueryFilter',
        columnName: grantColumn.name,
        function: ColumnMultiValueFunction.HAS_LIKE,
        _function: ColumnMultiValueFunction.HAS_LIKE,
        values: grantPatterns,
      }
    : {
        concreteType:
          'org.sagebionetworks.repo.model.table.ColumnSingleValueQueryFilter',
        columnName: grantColumn.name,
        operator: ColumnSingleValueFilterOperator.LIKE,
        values: grantPatterns,
      }
  return { sql, additionalFilters: [grantFilter] }
}
