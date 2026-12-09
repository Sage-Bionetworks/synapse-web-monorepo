import { isFacetColumnValuesRequest, SynapseConstants } from '@/utils'
import { formatFacetValueCount } from '@/utils/functions/facetCountUtils'
import {
  getCorrespondingColumnForFacet,
  getCorrespondingSelectedFacet,
} from '@/utils/functions/queryUtils'
import { sortNumericIntervalValues } from '@/utils/functions/numericIntervalValueSort'
import useGetInfoFromIds from '@/utils/hooks/useGetInfoFromIds'
import { EnumerationFacet } from '@/utils/functions/enumerationFacet'
import {
  ColumnTypeEnum,
  EntityHeader,
  Evaluation,
  FacetColumnRequest,
  FacetColumnResultValueCount,
  FacetColumnValuesRequest,
  QueryBundleRequest,
  UserGroupHeader,
} from '@sage-bionetworks/synapse-types'
import { cloneDeep, partition, pick, sortBy } from 'lodash-es'
import { Suspense, useMemo } from 'react'
import { useQueryContext } from '../../../QueryContext'
import { useQueryVisualizationContext } from '../../../QueryVisualizationWrapper'
import { useSuspenseGetQueryMetadata } from '../../../QueryWrapper/useGetQueryMetadata'
import { EnumFacetFilterSkeleton } from './EnumFacetFilterSkeleton'
import EnumFacetFilterUI, { RenderedFacetValue } from './EnumFacetFilterUI'
import { getAllIsSelected, valueToLabel } from './EnumFacetFilterUtils'
import FacetValueChip from '../../facet-nav/FacetValueChip'

export type EnumFacetFilterProps = {
  labelId?: string
  facet: EnumerationFacet
  containerAs?: 'Collapsible' | 'Dropdown'
  dropdownType?: 'Icon' | 'SelectBox'
  hideCollapsible?: boolean
  defaultShowAllValues?: boolean
}

function EnumFacetFilterInternal(props: EnumFacetFilterProps) {
  const {
    facet,
    containerAs = 'Collapsible',
    dropdownType = 'Icon',
    hideCollapsible = false,
    defaultShowAllValues = false,
    labelId,
  } = props
  const {
    nextQueryRequest,
    addValueToSelectedFacet,
    removeSelectedFacet,
    removeValueFromSelectedFacet,
    resetDebounceTimer,
  } = useQueryContext()

  const { data: queryMetadata } = useSuspenseGetQueryMetadata()
  const { getColumnDisplayName, renderFacetValue } =
    useQueryVisualizationContext()

  const currentSelectedFacet: FacetColumnValuesRequest | undefined =
    useMemo(() => {
      const facetColumnRequest = getCorrespondingSelectedFacet(
        facet,
        cloneDeep(nextQueryRequest.query.selectedFacets) as
          | FacetColumnRequest[]
          | undefined,
      )

      if (
        facetColumnRequest &&
        !isFacetColumnValuesRequest(facetColumnRequest)
      ) {
        console.error(
          `The facet rendered in EnumFacetFilter is not a FacetColumnValuesRequest`,
          facet,
        )
        return undefined
      }
      return facetColumnRequest
    }, [facet, nextQueryRequest.query.selectedFacets])

  // Must compare the known facet values to the "uncommitted" current query
  const allIsSelected = getAllIsSelected(
    cloneDeep(nextQueryRequest) as QueryBundleRequest,
    facet,
  )

  const columnModel = queryMetadata.columnModels
    ? getCorrespondingColumnForFacet(facet, queryMetadata.columnModels)
    : undefined

  const isNumberColumnType = useMemo(() => {
    switch (columnModel?.columnType) {
      case ColumnTypeEnum.DOUBLE:
      case ColumnTypeEnum.DATE:
      case ColumnTypeEnum.INTEGER:
        return true
      default:
        return false
    }
  }, [columnModel])

  const userIds =
    columnModel?.columnType === ColumnTypeEnum.USERID ||
    columnModel?.columnType === ColumnTypeEnum.USERID_LIST
      ? facet.facetValues.map(facet => facet.value)
      : []
  const userGroupHeaders = useGetInfoFromIds<UserGroupHeader>({
    ids: userIds,
    type: 'USER_PROFILE',
  })

  const entityIds =
    columnModel?.columnType === ColumnTypeEnum.ENTITYID ||
    columnModel?.columnType === ColumnTypeEnum.ENTITYID_LIST
      ? facet.facetValues.map(facet => facet.value)
      : []
  const entityHeaders = useGetInfoFromIds<EntityHeader>({
    ids: entityIds,
    type: 'ENTITY_HEADER',
  })

  const evaluationIds =
    columnModel?.columnType === ColumnTypeEnum.EVALUATIONID
      ? facet.facetValues.map(facet => facet.value)
      : []
  const evaluations = useGetInfoFromIds<Evaluation>({
    ids: evaluationIds,
    type: 'EVALUATION_QUEUE',
  })

  const displayedFacetValues: RenderedFacetValue[] = useMemo(() => {
    const renderedFacetValues = facet.facetValues.map(
      (facetValue: FacetColumnResultValueCount): RenderedFacetValue => {
        const displayText = valueToLabel(
          facetValue,
          userGroupHeaders,
          entityHeaders,
          evaluations,
        )
        return {
          ...facetValue,
          // Selected status should be based on the 'nextQuery', not the result data
          // This ensures the checkboxes respond instantly to user interaction, like while waiting for multiple changes to debounce
          isSelected:
            currentSelectedFacet?.facetValues.includes(facetValue.value) ??
            false,
          displayText,
          countText: formatFacetValueCount(
            facetValue.count,
            facet,
            queryMetadata,
          ),
          renderedLabel: (() => {
            const rendered = renderFacetValue?.(
              facet.columnName,
              facetValue.value,
            )
            return rendered ? (
              <FacetValueChip
                label={rendered.label}
                icon={rendered.icon}
                tooltipTitle={rendered.tooltipTitle}
                placement="right"
                truncate
              />
            ) : undefined
          })(),
        }
      },
    )
    //Abby V's suggestion, always show the VALUE_NOT_SET facet value on the bottom of this sorted list
    const partitions = partition(
      renderedFacetValues,
      facet => facet.value === SynapseConstants.VALUE_NOT_SET,
    )
    const valueNotSetFacetArray = partitions[0]
    const restOfFacetValuesArray = partitions[1]

    // Numeric interval values ("0-5", "6-10") sort numerically, overriding any server-side sort
    const intervalSortedValues = sortNumericIntervalValues(
      restOfFacetValuesArray,
      fv => fv.value,
    )
    let sortedValues: RenderedFacetValue[] = restOfFacetValuesArray
    const isClientSideSort = columnModel?.facetSortConfig == undefined
    if (intervalSortedValues) {
      sortedValues = intervalSortedValues
    } else if (isClientSideSort) {
      if (isNumberColumnType) {
        sortedValues = sortBy(restOfFacetValuesArray, fv => Number(fv.value))
      } else {
        sortedValues = sortBy(restOfFacetValuesArray, fv =>
          fv.displayText.toLowerCase(),
        )
      }
    }

    return [...sortedValues, ...valueNotSetFacetArray]
  }, [
    facet,
    queryMetadata,
    columnModel,
    currentSelectedFacet?.facetValues,
    userGroupHeaders,
    entityHeaders,
    evaluations,
    isNumberColumnType,
    renderFacetValue,
  ])

  if (!columnModel) {
    return <></>
  }

  return (
    <EnumFacetFilterUI
      labelId={labelId}
      facetTitle={getColumnDisplayName(facet.columnName, facet.jsonPath)}
      filterIsActive={!allIsSelected}
      facetValues={displayedFacetValues}
      containerAs={containerAs}
      dropdownType={dropdownType}
      hideCollapsible={hideCollapsible}
      defaultShowAllValues={defaultShowAllValues}
      onHoverOverValue={() => {
        // SWC-6698: delay the query execution (via the debounce) when an item is hovered over
        resetDebounceTimer()
      }}
      onAddValueToSelection={value => {
        addValueToSelectedFacet(
          pick(facet, ['columnName', 'jsonPath']),
          value,
          { debounce: true },
        )
      }}
      onRemoveValueFromSelection={value => {
        removeValueFromSelectedFacet(
          pick(facet, ['columnName', 'jsonPath']),
          value,
          { debounce: true },
        )
      }}
      onRemoveAllFacetSelections={() =>
        removeSelectedFacet(pick(facet, ['columnName', 'jsonPath']))
      }
      canMultiSelect={true}
    />
  )
}

export function EnumFacetFilter(props: EnumFacetFilterProps) {
  const { containerAs = 'Collapsible', dropdownType = 'Icon' } = props
  return (
    <Suspense
      fallback={
        <EnumFacetFilterSkeleton
          containerAs={containerAs}
          dropdownType={dropdownType}
        />
      }
    >
      <EnumFacetFilterInternal {...props} />
    </Suspense>
  )
}
