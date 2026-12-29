import {
  convertToEntityType,
  isDataset,
  isDatasetCollection,
  isEntityView,
  isSubmissionView,
} from '@/utils/functions/EntityTypeUtils'
import { ViewEntityType } from '@sage-bionetworks/synapse-client'
import {
  ColumnModel,
  ColumnType,
  ColumnTypeEnum,
  Entity,
  ENTITY_VIEW_TYPE_MASK_DATASET,
  ENTITY_VIEW_TYPE_MASK_FILE,
  FacetType,
  ViewScope,
} from '@sage-bionetworks/synapse-types'
import { JSONSchema7Definition } from 'json-schema'
import { SetOptional } from 'type-fest'
import {
  ColumnModelFormData,
  JsonSubColumnModelFormData,
} from './Validators/ColumnModelValidator'

/**
 * These column types can only be used in Tables. They can not be used in views.
 *  See SWC-6333 - for views, only allow column types that are mapped to annotation types.
 */
const unsupportedTypesForViews = new Set([ColumnTypeEnum.JSON])

/**
 * Get the allowed column types for a column model based on the table type.
 * @param isView - whether the base table is a view
 * @param isJsonSubColumnFacet - whether the proposed column is a JSON subcolumn facet
 */
export function getAllowedColumnTypes(
  isView: boolean,
  isJsonSubColumnFacet: boolean,
): ColumnTypeEnum[] {
  return Object.values(ColumnTypeEnum)
    .filter(columnType =>
      isView ? !unsupportedTypesForViews.has(columnType) : true,
    )
    .filter(columnType => {
      if (isJsonSubColumnFacet) {
        switch (columnType) {
          // JSON Subcolumns cannot be JSON or LIST types
          case ColumnTypeEnum.JSON:
          case ColumnTypeEnum.STRING_LIST:
          case ColumnTypeEnum.INTEGER_LIST:
          case ColumnTypeEnum.BOOLEAN_LIST:
          case ColumnTypeEnum.DATE_LIST:
          case ColumnTypeEnum.USERID_LIST:
          case ColumnTypeEnum.ENTITYID_LIST:
            return false
          default:
            return true
        }
      }
      return true
    })
}

/** The help page on tables, their schemas and queries */
export const TABLES_HELP_URL =
  'https://help.synapse.org/docs/Tables.2011038095.html'

/** The name of each order a column's facet values can be sorted in, by its property and direction */
export const FACET_SORT_NAMES = {
  FREQUENCY_DESC: 'Frequency Descending',
  FREQUENCY_ASC: 'Frequency Ascending',
  VALUE_DESC: 'Value Descending',
  VALUE_ASC: 'Value Ascending',
} as const

export function getFacetTypeFriendlyName(facetType: FacetType) {
  switch (facetType) {
    case 'enumeration':
      return 'Values'
    case 'range':
      return 'Range'
    default:
      return facetType
  }
}
export function getColumnTypeFriendlyName(type: ColumnType | ColumnTypeEnum) {
  switch (type) {
    case ColumnTypeEnum.STRING:
      return 'String'
    case ColumnTypeEnum.DOUBLE:
      return 'Double'
    case ColumnTypeEnum.BOOLEAN:
      return 'Boolean'
    case ColumnTypeEnum.INTEGER:
      return 'Integer'
    case ColumnTypeEnum.DATE:
      return 'Date'
    case ColumnTypeEnum.FILEHANDLEID:
      return 'File'
    case ColumnTypeEnum.ENTITYID:
      return 'Entity'
    case ColumnTypeEnum.LINK:
      return 'Link'
    case ColumnTypeEnum.MEDIUMTEXT:
      return 'MediumText'
    case ColumnTypeEnum.LARGETEXT:
      return 'LargeText'
    case ColumnTypeEnum.USERID:
      return 'User'
    case ColumnTypeEnum.STRING_LIST:
      return 'String List'
    case ColumnTypeEnum.INTEGER_LIST:
      return 'Integer List'
    case ColumnTypeEnum.BOOLEAN_LIST:
      return 'Boolean List'
    case ColumnTypeEnum.DATE_LIST:
      return 'Date List'
    case ColumnTypeEnum.USERID_LIST:
      return 'User ID List'
    case ColumnTypeEnum.ENTITYID_LIST:
      return 'Entity ID List'
    case ColumnTypeEnum.EVALUATIONID:
      return 'Evaluation'
    case ColumnTypeEnum.SUBMISSIONID:
      return 'Submission'
    case ColumnTypeEnum.JSON:
      return 'JSON'
    default:
      return type
  }
}

/**
 * Can the given type have a size?
 *
 * @param type
 * @return
 */
export function canHaveSize(type: ColumnType | ColumnTypeEnum): boolean {
  switch (type) {
    case ColumnTypeEnum.STRING:
    case ColumnTypeEnum.STRING_LIST:
    case ColumnTypeEnum.LINK:
      return true
    default:
      // all others are false
      return false
  }
}

export function canHaveMaxListLength(
  type: ColumnType | ColumnTypeEnum,
): boolean {
  switch (type) {
    case ColumnTypeEnum.STRING_LIST:
    case ColumnTypeEnum.BOOLEAN_LIST:
    case ColumnTypeEnum.DATE_LIST:
    case ColumnTypeEnum.INTEGER_LIST:
    case ColumnTypeEnum.ENTITYID_LIST:
    case ColumnTypeEnum.USERID_LIST:
      return true
    default:
      // all others are false
      return false
  }
}

/**
 * Configure the facet selection based on the column type
 *
 * @param type a ColumnType for which to get the facet selection
 * @param isJsonSubColumnFacet is this a facet for a json subcolumn?
 * @return the allowed facetTypes, or null if faceting is not allowed
 */
export function configureFacetsForType(
  type: ColumnType | ColumnTypeEnum,
  isJsonSubColumnFacet: boolean,
): (FacetType | undefined)[] | null {
  let allowedFacetTypes: (FacetType | undefined)[] | null
  switch (type) {
    case ColumnTypeEnum.INTEGER:
    case ColumnTypeEnum.INTEGER_LIST:
      allowedFacetTypes = ['enumeration', 'range']
      break
    case ColumnTypeEnum.STRING:
    case ColumnTypeEnum.BOOLEAN:
    case ColumnTypeEnum.USERID:
    case ColumnTypeEnum.ENTITYID:
    case ColumnTypeEnum.STRING_LIST:
    case ColumnTypeEnum.BOOLEAN_LIST:
    case ColumnTypeEnum.ENTITYID_LIST:
    case ColumnTypeEnum.USERID_LIST:
    case ColumnTypeEnum.EVALUATIONID:
      allowedFacetTypes = ['enumeration']
      break
    case ColumnTypeEnum.DOUBLE:
    case ColumnTypeEnum.DATE:
    case ColumnTypeEnum.DATE_LIST:
      allowedFacetTypes = ['range']
      break
    default:
      allowedFacetTypes = null
  }

  if (allowedFacetTypes && !isJsonSubColumnFacet) {
    // jsonSubColumn facets MUST have a facet definition, but regular column models do not need one
    // So allow `undefined` for regular columnModels.
    allowedFacetTypes = [undefined, ...allowedFacetTypes]
  }
  return allowedFacetTypes
}

/**
 * Column types that are not allowed to have a default value.
 * @see the `defaultValue` property description on the ColumnModel schema in the Synapse OpenAPI specification.
 */
export const DISALLOWED_DEFAULT_VALUE_COLUMN_TYPES: ColumnTypeEnum[] = [
  ColumnTypeEnum.ENTITYID,
  ColumnTypeEnum.ENTITYID_LIST,
  ColumnTypeEnum.EVALUATIONID,
  ColumnTypeEnum.FILEHANDLEID,
  ColumnTypeEnum.LARGETEXT,
  ColumnTypeEnum.MEDIUMTEXT,
  ColumnTypeEnum.SUBMISSIONID,
  ColumnTypeEnum.USERID,
  ColumnTypeEnum.USERID_LIST,
]

export function canHaveDefault(
  type: ColumnType | ColumnTypeEnum,
  isView: boolean,
  isJsonSubColumnFacet: boolean,
) {
  // SWC-6333: default types are not allowed in views
  if (isView) {
    return false
  } else if (isJsonSubColumnFacet) {
    return false
  } else {
    return !DISALLOWED_DEFAULT_VALUE_COLUMN_TYPES.includes(
      type as ColumnTypeEnum,
    )
  }
}

export const DEFAULT_STRING_SIZE = 50
export const MAX_STRING_SIZE = 1000
export const DEFAULT_LIST_LENGTH = 100

/** The maximum number of characters allowed in a column name. */
export const MAX_COLUMN_NAME_LENGTH = 256

/** The maximum number of enumeration values allowed for a single column. */
export const MAX_ENUM_VALUES = 100

/**
 * The maximum total character budget for a list column. The server enforces that
 * `maximumListLength * <per-element character size>` does not exceed this value.
 */
export const LIST_LENGTH_CHARACTER_BUDGET = 100_000

/**
 * The fixed per-element character size (in the list-length budget) for list column types
 * whose element size is not configurable. STRING_LIST is excluded because its per-element
 * size is the configurable `maximumSize`.
 */
const FIXED_LIST_ELEMENT_CHARACTER_SIZE: Partial<
  Record<ColumnTypeEnum, number>
> = {
  [ColumnTypeEnum.INTEGER_LIST]: 20,
  [ColumnTypeEnum.DATE_LIST]: 20,
  [ColumnTypeEnum.USERID_LIST]: 20,
  [ColumnTypeEnum.BOOLEAN_LIST]: 5,
  [ColumnTypeEnum.ENTITYID_LIST]: 44,
}

/**
 * Get the default max size for a given type.
 *
 * @param type
 * @return
 */
export function getMaxSizeForType(type: ColumnType | ColumnTypeEnum): number {
  switch (type) {
    case ColumnTypeEnum.STRING:
    case ColumnTypeEnum.STRING_LIST:
    case ColumnTypeEnum.LINK:
      return MAX_STRING_SIZE
    default:
      throw new Error(`Type is not known to have a max size: ${type}`)
  }
}

/**
 * Get the maximum allowed `maximumListLength` for a list column type.
 *
 * The server enforces a total character budget of {@link LIST_LENGTH_CHARACTER_BUDGET}.
 * For STRING_LIST the per-element size is the configurable `maximumSize` (defaulting to
 * {@link DEFAULT_STRING_SIZE}); for all other list types the per-element size is fixed.
 *
 * @param type the list column type
 * @param maximumSize the configured element size, used only for STRING_LIST
 * @return the maximum allowed list length
 */
export function getMaxListLengthForType(
  type: ColumnType | ColumnTypeEnum,
  maximumSize?: number,
): number {
  if (type === ColumnTypeEnum.STRING_LIST) {
    const elementSize = maximumSize ?? DEFAULT_STRING_SIZE
    return Math.floor(LIST_LENGTH_CHARACTER_BUDGET / elementSize)
  }
  const elementSize = FIXED_LIST_ELEMENT_CHARACTER_SIZE[type as ColumnTypeEnum]
  if (elementSize == null) {
    throw new Error(`Type is not known to have a max list length: ${type}`)
  }
  return Math.floor(LIST_LENGTH_CHARACTER_BUDGET / elementSize)
}

export function canHaveRestrictedValues(
  type: ColumnType | ColumnTypeEnum,
  isJsonSubColumnFacet: boolean,
): boolean {
  if (isJsonSubColumnFacet) {
    return false
  }
  switch (type) {
    case ColumnTypeEnum.STRING:
    case ColumnTypeEnum.INTEGER:
    case ColumnTypeEnum.ENTITYID:
      return true
    default:
      // all other are false
      return false
  }
}

function transformEnumValues(
  enumValues: string[],
  columnType: ColumnType | ColumnTypeEnum,
): (string | number)[] {
  // SWC-6622 - Special case: if these are INTEGER, convert to numbers before inserting data into form components
  // The editor validates that these are integers, so inserting the strings returned by the API causes an
  // unexpected validation error
  if (columnType === ColumnTypeEnum.INTEGER) {
    return enumValues.map(value => Number.parseInt(value))
  }
  return enumValues
}

/**
 * Transform ColumnModels returned by Synapse into the form data for the TableColumnSchemaForm.
 * Default column models, if available, are used to determine which columns should not be editable in the form.
 * @param columnModels
 * @param defaultColumns
 */
export function transformColumnModelsToFormData(
  columnModels: SetOptional<ColumnModel, 'id'>[],
  defaultColumns: ColumnModel[] = [],
): ColumnModelFormData[] {
  return columnModels.map((cm): ColumnModelFormData => {
    return {
      ...cm,
      columnType: cm.columnType as ColumnTypeEnum,
      maximumSize:
        cm.maximumSize == null ? undefined : cm.maximumSize.toString(),
      maximumListLength:
        cm.maximumListLength == null
          ? undefined
          : cm.maximumListLength.toString(),
      isSelected: false,
      // If the name matches a known default column model, then we consider it to be a default column model itself
      isOriginallyDefaultColumn: defaultColumns.some(
        dcm => dcm.name === cm.name,
      ),
      jsonSubColumns: cm.jsonSubColumns
        ? cm.jsonSubColumns.map((jsc): JsonSubColumnModelFormData => ({
            ...jsc,
            columnType: jsc.columnType as ColumnTypeEnum,
            isSelected: false,
          }))
        : undefined,
      // If this is defaultValue for a LIST column, the value is a serialized string
      defaultValue:
        cm.defaultValue && cm.columnType.endsWith('_LIST')
          ? JSON.parse(cm.defaultValue)
          : cm.defaultValue,
      enumValues:
        cm.enumValues != null
          ? transformEnumValues(cm.enumValues, cm.columnType)
          : undefined,
    }
  })
}

export function getViewScopeForEntity(entity: Entity): ViewScope | undefined {
  if (isEntityView(entity)) {
    return {
      scope: entity.scopeIds,
      viewTypeMask: entity.viewTypeMask,
      viewEntityType: convertToEntityType(
        entity.concreteType,
      ) as ViewEntityType,
    }
  } else if (isDataset(entity) || isDatasetCollection(entity)) {
    const mask = isDataset(entity)
      ? ENTITY_VIEW_TYPE_MASK_FILE
      : ENTITY_VIEW_TYPE_MASK_DATASET
    return {
      scope: (entity.items ?? []).map(
        item => `${item.entityId}.${item.versionNumber}`,
      ),
      viewTypeMask: mask,
      viewEntityType: convertToEntityType(
        entity.concreteType,
      ) as ViewEntityType,
    }
  } else if (isSubmissionView(entity)) {
    return {
      scope: entity.scopeIds,
      viewTypeMask: undefined,
      viewEntityType: convertToEntityType(
        entity.concreteType,
      ) as ViewEntityType,
    }
  }
  return undefined
}

export function getJsonSchemaItemDefinitionForColumnType(
  columnType: ColumnTypeEnum,
): JSONSchema7Definition {
  switch (columnType) {
    case ColumnTypeEnum.STRING:
    case ColumnTypeEnum.STRING_LIST:
      return { type: 'string', minLength: 1 }
    case ColumnTypeEnum.DOUBLE:
      return { type: 'number' }
    case ColumnTypeEnum.BOOLEAN:
    case ColumnTypeEnum.BOOLEAN_LIST:
      return { type: 'boolean' }
    case ColumnTypeEnum.INTEGER:
    case ColumnTypeEnum.INTEGER_LIST:
      return { type: 'integer' }
    case ColumnTypeEnum.DATE:
    case ColumnTypeEnum.DATE_LIST:
      return { type: 'string', format: 'datetime' }
    case ColumnTypeEnum.FILEHANDLEID:
    case ColumnTypeEnum.ENTITYID:
    case ColumnTypeEnum.ENTITYID_LIST:
    case ColumnTypeEnum.LINK:
    case ColumnTypeEnum.MEDIUMTEXT:
    case ColumnTypeEnum.LARGETEXT:
    case ColumnTypeEnum.USERID:
    case ColumnTypeEnum.USERID_LIST:
    case ColumnTypeEnum.SUBMISSIONID:
    case ColumnTypeEnum.JSON:
    case ColumnTypeEnum.EVALUATIONID:
    default:
      return { type: 'string', minLength: 1 }
  }
}

const columnModelMatchesFormData = (
  model: ColumnModel,
  target: ColumnModelFormData,
): boolean => {
  return model.name === target.name && model.columnType === target.columnType
}

export const findMatchingColumnModel = (
  columnModels: ColumnModel[],
  target: ColumnModelFormData,
): ColumnModel | undefined => {
  let closestMatch: ColumnModel | undefined

  for (const model of columnModels) {
    if (columnModelMatchesFormData(model, target)) {
      closestMatch = model
      break
    }
  }

  return closestMatch
}

export function getFormDataValueAsNumber(
  formDataValue: string | number | undefined,
): number | null {
  const maxSize =
    formDataValue !== null ? Number.parseFloat(String(formDataValue)) : null
  const isInteger = Number.isInteger(maxSize)
  return isInteger ? maxSize : null
}

export const isFormDataValueSmallerThanRecommendedValue = (
  formDataValue: string | number | undefined,
  recommendedValue: number | undefined,
): boolean => {
  const currentValue = getFormDataValueAsNumber(formDataValue)
  return recommendedValue != null && currentValue != null && currentValue > 0
    ? currentValue < recommendedValue
    : false
}

export function doesColumnModelSatisfyAnnotationMinimums(
  columnModel: ColumnModelFormData,
  annotationColumnModel?: ColumnModel,
): boolean {
  if (!annotationColumnModel) {
    return true
  }

  if (
    isFormDataValueSmallerThanRecommendedValue(
      columnModel.maximumSize,
      annotationColumnModel.maximumSize,
    ) ||
    isFormDataValueSmallerThanRecommendedValue(
      columnModel.maximumListLength,
      annotationColumnModel.maximumListLength,
    )
  ) {
    return false
  }

  return true
}

export function getNumberOfColumnModelsWithValuesBelowMinimumRecommendedSizes(
  columnModels: ColumnModelFormData[],
  annotationColumnModels: ColumnModel[],
): number {
  return columnModels.filter(cm => {
    const matchingAnnotationColumnModel = findMatchingColumnModel(
      annotationColumnModels,
      cm,
    )

    return !doesColumnModelSatisfyAnnotationMinimums(
      cm,
      matchingAnnotationColumnModel,
    )
  }).length
}
