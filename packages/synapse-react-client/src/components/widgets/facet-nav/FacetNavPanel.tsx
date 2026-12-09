import StyledFormControl from '@/components/styled/StyledFormControl'
import SynapseClient from '@/synapse-client'
import { SynapseConstants } from '@/utils'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  AggregateCountDisplayOptions,
  isPostProcessingApplied,
} from '@/utils/functions/aggregateCountUtils'
import { formatFacetValueCount } from '@/utils/functions/facetCountUtils'
import { getCorrespondingColumnForFacet } from '@/utils/functions/queryUtils'
import { sortNumericIntervalValues } from '@/utils/functions/numericIntervalValueSort'
import InfoOutlined from '@mui/icons-material/InfoOutlined'
import {
  Box,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Tooltip,
} from '@mui/material'
import {
  EnumerationFacet,
  isSuppressedFacetValueCount,
} from '@/utils/functions/enumerationFacet'
import {
  ColumnTypeEnum,
  FacetColumnRequest,
  FacetColumnResultValueCount,
} from '@sage-bionetworks/synapse-types'
import { useQuery } from '@tanstack/react-query'
import type Plotly from 'plotly.js-basic-dist'
import { useId, useMemo, useState } from 'react'
import { getContrastColorPalette } from '../../ColorGradient/ColorGradient'
import { ConfirmationDialog } from '../../ConfirmationDialog/ConfirmationDialog'
import loadingScreen from '../../LoadingScreen/LoadingScreen'
import Plot from '../../Plot/Plot'
import PlotPanelHeader from '../../Plot/PlotPanelHeader'
import { useQueryVisualizationContext } from '../../QueryVisualizationWrapper'
import { useGetQueryMetadata } from '../../QueryWrapper/useGetQueryMetadata'
import { EnumFacetFilter } from '../query-filter/EnumFacetFilter/EnumFacetFilter'
import { FacetPlotLegendList } from './FacetPlotLegendList'
import { FacetWithLabel, truncate } from './FacetPlotLegendUtils'
import { useMeasure } from '@react-hookz/web'

export type FacetNavPanelProps = {
  applyChangesToGraphSlice: (
    facet: EnumerationFacet,
    value: FacetColumnResultValueCount | undefined,
    isSelected: boolean,
  ) => void
  applyChangesToFacetFilter: (facets: FacetColumnRequest[]) => void
  index: number
  facetToPlot: EnumerationFacet
  plotType: PlotType
  onSetPlotType: (plotType: PlotType) => void
  onHide: () => void
  isModalView: boolean
  onCloseModal?: () => void
  /**
   * When true, the plot cannot change the query: clicking a slice or bar does nothing, and the
   * filter dropdowns are hidden. Presentation controls (expand, chart type, hide) still work.
   */
  disableFiltering?: boolean
}

const maxLabelLength: number = 19
export const MAX_PLOT_HEIGHT_PX = 150
export const MAX_EXPANDED_PLOT_HEIGHT_PX = 300

// STACKED_HORIZONTAL_BAR corresponds to a bar chart where we just want to show the proportion (like a pie chart)
// HORIZONTAL_BAR has one horizontal bar per value, with the first value at the top
export type PlotType =
  | 'PIE'
  | 'BAR'
  | 'HORIZONTAL_BAR'
  | 'STACKED_HORIZONTAL_BAR'

export type GraphData = {
  data: Plotly.Data[]
  labels: FacetWithLabel[]
  colors: string[]
}

/**
 * Facet values that are all numeric intervals ("0-5", "6-10") are plotted in numeric order; otherwise the facet's
 * order is kept.
 *
 * @param countDisplayOptions the QueryResultBundle that the facet belongs to. Counts are shown as formatted by
 * `formatFacetValueCount`. When the facet counts are post-processed, or any count is suppressed, hover text shows that
 * formatted count instead of the exact value and pie percentages are omitted; a suppressed count is plotted as 0.
 */
export async function extractPlotDataArray(
  unsortedFacet: EnumerationFacet,
  columnType: ColumnTypeEnum | undefined,
  index: number,
  plotType: PlotType,
  accessToken?: string,
  countDisplayOptions: AggregateCountDisplayOptions = {},
) {
  const intervalSortedFacetValues = sortNumericIntervalValues(
    unsortedFacet.facetValues,
    facetValue => facetValue.value,
  )
  const facetToPlot: EnumerationFacet = intervalSortedFacetValues
    ? { ...unsortedFacet, facetValues: intervalSortedFacetValues }
    : unsortedFacet

  const colorPalette = getContrastColorPalette(
    // Use only the odd palette, using the same offset for all plots until palettes are improved.
    // See PORTALS-2916
    'odd', // index % 2 === 0 ? 'even' : 'odd',
    0, // Math.floor(index / 2),
    facetToPlot.facetValues.length,
  )

  const getLabels = async (
    facetValues: FacetColumnResultValueCount[],
    columnType?: ColumnTypeEnum,
    accessToken?: string,
  ) => {
    const map = new Map<string, string>()
    map.set(
      SynapseConstants.VALUE_NOT_SET,
      SynapseConstants.FRIENDLY_VALUE_NOT_SET,
    )
    // Filter out empties
    const filteredValues = facetValues
      .map(value => value.value)
      .filter(val => val !== SynapseConstants.VALUE_NOT_SET)
    if (
      columnType === ColumnTypeEnum.ENTITYID ||
      columnType === ColumnTypeEnum.ENTITYID_LIST
    ) {
      // TODO: Pagination
      const response = await SynapseClient.getEntityHeadersByIds(
        filteredValues,
        accessToken,
      )
      for (const header of response.results) {
        map.set(header.id, header.name)
      }
    } else if (
      columnType === ColumnTypeEnum.USERID ||
      columnType === ColumnTypeEnum.USERID_LIST
    ) {
      const response = await SynapseClient.getGroupHeadersBatch(
        filteredValues,
        accessToken,
      )
      for (const header of response.children) {
        map.set(header.ownerId, header.userName)
      }
    }

    return facetValues.map(facetValue => ({
      facet: facetValue,
      label: getLabel(facetValue, false, map),
      truncatedLabel: getLabel(facetValue, true, map),
      count: facetValue.count,
      countText: formatFacetValueCount(
        facetValue.count,
        facetToPlot,
        countDisplayOptions,
      ),
    }))
  }

  const getLabel = (
    facetValue: FacetColumnResultValueCount,
    truncateFlag: boolean,
    labelMap: Map<string, string>,
  ): string => {
    let label = labelMap.get(facetValue.value) ?? facetValue.value
    if (truncateFlag) {
      label = truncate(label, maxLabelLength)!
    }
    return label
  }

  const labels = await getLabels(
    facetToPlot.facetValues,
    columnType,
    accessToken,
  )
  const text = labels.map(el => el.truncatedLabel)

  const anyFacetsSelected = facetToPlot.facetValues.some(
    value => value.isSelected,
  )
  const selectionAwareColorPalette = anyFacetsSelected
    ? facetToPlot.facetValues.map((facetValue, index) =>
        facetValue.isSelected
          ? colorPalette[index]
          : colorPalette[index]
              .replace('rgb(', 'rgba(')
              .replace(')', ', 0.25)'),
      )
    : colorPalette
  // A suppressed count is plotted with no length; its hover and legend show that it is suppressed.
  const counts: Plotly.Datum[] = facetToPlot.facetValues.map(facet =>
    isSuppressedFacetValueCount(facet.count) ? 0 : facet.count,
  )
  const isAnyCountSuppressed = facetToPlot.facetValues.some(facet =>
    isSuppressedFacetValueCount(facet.count),
  )
  const valueLabels = facetToPlot.facetValues.map(
    facet => labels.find(label => label.facet === facet)?.label ?? facet.value,
  )
  let x: Plotly.Datum[] | Plotly.Datum[][] | Plotly.TypedArray | undefined
  let y: Plotly.Datum[] | Plotly.Datum[][] | Plotly.TypedArray | undefined
  if (plotType === 'BAR') {
    x = valueLabels
    y = counts
  } else if (plotType === 'HORIZONTAL_BAR') {
    x = counts
    y = valueLabels
  } else if (plotType === 'STACKED_HORIZONTAL_BAR') {
    x = counts
    y = new Array(x.length).fill('Proportional') // single value for every x value
  }

  // Approximate or suppressed counts are hovered as their display text, without a misleading exact value or percentage.
  let exactHoverCount = '%{value}'
  if (plotType === 'PIE') {
    exactHoverCount = '%{value} (%{percent})'
  } else if (plotType === 'HORIZONTAL_BAR') {
    exactHoverCount = '%{x}'
  }
  const isHoveredAsCountText =
    isPostProcessingApplied(countDisplayOptions) || isAnyCountSuppressed
  const hoverCount = isHoveredAsCountText ? '%{customdata}' : exactHoverCount
  const singleChartData: Plotly.Data = {
    values: plotType === 'PIE' ? counts : undefined,
    labels: labels.map(el => el.label),
    text,
    customdata: isHoveredAsCountText
      ? labels.map(el => el.countText)
      : undefined,
    x,
    y,
    orientation:
      plotType === 'STACKED_HORIZONTAL_BAR' || plotType === 'HORIZONTAL_BAR'
        ? 'h'
        : 'v',
    // @ts-expect-error
    facetEnumerationValues: facetToPlot.facetValues.map(
      facetValue => facetValue.value,
    ),
    name: facetToPlot.columnName,
    textposition: plotType === 'PIE' ? 'inside' : 'none',
    // Plotly orders pie slices by size unless told to keep the interval order
    sort: plotType === 'PIE' && intervalSortedFacetValues ? false : undefined,
    hovertemplate: `<b>%{text}: </b><br>${hoverCount} <br><extra></extra>`,
    textinfo: 'none',
    type: plotType === 'PIE' ? 'pie' : 'bar',
    pull:
      plotType === 'PIE'
        ? facetToPlot.facetValues.map(facetValue =>
            facetValue.isSelected ? 0.1 : 0,
          )
        : undefined,
    selectedpoints: anyFacetsSelected
      ? facetToPlot.facetValues
          .map((facetValue, index) => (facetValue.isSelected ? index : -1))
          .filter(index => index !== -1)
      : undefined,
    selected: { marker: { opacity: 1 } },
    unselected: { marker: { opacity: 0.25 } },

    marker: {
      colors: plotType === 'PIE' ? selectionAwareColorPalette : undefined,
      color: plotType === 'PIE' ? undefined : selectionAwareColorPalette,
    },
  }
  const result = {
    data: [singleChartData],
    labels,
    colors:
      plotType === 'PIE'
        ? ((singleChartData as any).marker?.colors as string[])
        : ((singleChartData as any).marker?.color as string[]),
  }
  return result
}

const applyFacetFilter = (
  event: Plotly.PlotMouseEvent,
  allFacetValues: EnumerationFacet,
  callbackApplyFn: FacetNavPanelProps['applyChangesToGraphSlice'],
) => {
  if (event.points?.[0]) {
    const plotPointData: any = event.points[0]
    const facetValueClickedValue =
      plotPointData.data.facetEnumerationValues[plotPointData.pointNumber]
    const facetValueClicked = allFacetValues.facetValues.find(
      facet => facet.value === facetValueClickedValue,
    )
    callbackApplyFn(
      allFacetValues,
      facetValueClicked,
      !facetValueClicked!.isSelected,
    )
  }
}

export function getPlotStyle(
  parentWidth: number | null | undefined,
  plotType: PlotType,
  maxHeight: number,
): { width: string; height: string } {
  if (parentWidth != undefined) {
    let quotient = 1
    switch (plotType) {
      case 'BAR':
      case 'HORIZONTAL_BAR':
        quotient = 0.8
        break
      case 'PIE':
        quotient = 0.6
        break
      case 'STACKED_HORIZONTAL_BAR':
        quotient = 1
        break
    }
    const width = parentWidth ? parentWidth * quotient : 200
    let height = plotType === 'PIE' ? width : width / 3
    // max height of .PlotsContainer row col* is 200px, so the effective plot height max is around 150 unless it's expanded
    if (height > maxHeight) {
      height = maxHeight
    }
    return {
      width: `${width}px`,
      height: `${height}px`,
    }
  }
  //else parent width is undefined
  return {
    width: '100%',
    height: `${maxHeight}px`,
  }
}

function FacetNavPanel(props: FacetNavPanelProps) {
  const {
    onHide,
    isModalView,
    applyChangesToGraphSlice,
    index,
    facetToPlot,
    plotType,
    onSetPlotType,
    disableFiltering = false,
  } = props
  const { accessToken } = useSynapseContext()
  const { data: queryMetadata, isLoading: isLoadingQueryMetadata } =
    useGetQueryMetadata()

  const [plotContainerMeasurements, plotContainerRef] =
    useMeasure<HTMLDivElement>()
  const { getColumnDisplayName } = useQueryVisualizationContext()

  // Wait for a non-zero measured width before rendering the plot.
  // Round width to avoid rebuilds from small pixel fluctuations.
  const plotWidth = plotContainerMeasurements?.width
    ? Math.round(plotContainerMeasurements.width)
    : undefined

  const [showModal, setShowModal] = useState(false)

  const plotTitle = getColumnDisplayName(
    facetToPlot.columnName,
    facetToPlot.jsonPath,
  )

  const columnModel = useMemo(
    () =>
      getCorrespondingColumnForFacet(
        facetToPlot,
        queryMetadata?.columnModels ?? [],
      ),
    [queryMetadata?.columnModels, facetToPlot],
  )
  const columnType = columnModel?.columnType as ColumnTypeEnum

  // Plotly.js mutates the layout object it receives, so each component instance
  // must have its own layout object. Sharing a single object across instances
  // (e.g. when the expand modal mounts a second FacetNavPanel) causes Plotly's
  // mutations on one chart to silently corrupt the other. Use useMemo to
  // produce a fresh layout object per instance — do NOT hoist this to module scope.
  const plotLayout = useMemo<Partial<Plotly.Layout>>(
    () => ({
      showlegend: false,
      annotations: [],
      margin: { l: 0, r: 0, b: 0, t: 0, pad: 0 },
      yaxis: {
        // Show category labels on the y-axis for horizontal bar charts in modal view
        visible:
          plotType === 'BAR' || (isModalView && plotType === 'HORIZONTAL_BAR'),
        autorange: plotType === 'HORIZONTAL_BAR' ? 'reversed' : undefined,
        showgrid: false,
        automargin: true,
      },
      xaxis: {
        // Show category labels on the x-axis for vertical bar charts in modal view
        visible:
          (isModalView && plotType === 'BAR') || plotType === 'HORIZONTAL_BAR',
        showgrid: false,
        automargin: true,
      },
    }),
    [isModalView, plotType],
  )

  const { data: plotData } = useQuery({
    queryKey: [
      'extractPlotDataArray',
      facetToPlot,
      columnType,
      index,
      plotType,
      accessToken,
      queryMetadata?.aggregateResultSummary,
    ],

    queryFn: () =>
      extractPlotDataArray(
        facetToPlot,
        columnType,
        index,
        plotType,
        accessToken,
        queryMetadata,
      ),

    enabled: !!facetToPlot,
  })

  const chartSelectionInputLabelId = useId()
  const filterByInputLabelId = useId()

  /* rendering functions */
  const chartSelectionToggle = (
    <StyledFormControl fullWidth>
      <InputLabel id={chartSelectionInputLabelId}>Chart Type</InputLabel>
      <Select
        labelId={chartSelectionInputLabelId}
        label="Chart Type"
        value={plotType}
        onChange={e => {
          onSetPlotType(e.target.value as PlotType)
        }}
      >
        <MenuItem value={'BAR'}>Bar Chart</MenuItem>
        <MenuItem value={'HORIZONTAL_BAR'}>Horizontal Bar Chart</MenuItem>
        <MenuItem value={'PIE'}>Pie Chart</MenuItem>
      </Select>
    </StyledFormControl>
  )

  if (
    (!queryMetadata && isLoadingQueryMetadata) ||
    !facetToPlot ||
    !columnModel
  ) {
    return (
      <div className="SRC-loadingContainer SRC-centerContentColumn">
        {loadingScreen}
      </div>
    )
  } else {
    return (
      <>
        <ConfirmationDialog
          open={showModal}
          onCancel={() => setShowModal(false)}
          title={plotTitle ?? ''}
          content={<FacetNavPanel {...props} isModalView={true} />}
          hasCancelButton={false}
          confirmButtonProps={{
            children: disableFiltering ? 'Close' : 'Apply Filters',
          }}
          onConfirm={() => setShowModal(false)}
          maxWidth={'md'}
        />
        <div
          role="figure"
          className={`FacetNavPanel${isModalView ? '--expanded' : ''}`}
        >
          {!isModalView && (
            <PlotPanelHeader
              data={queryMetadata}
              isLoading={isLoadingQueryMetadata}
              title={plotTitle}
              facetToPlot={disableFiltering ? undefined : facetToPlot}
              onHide={onHide}
              setShowModal={setShowModal}
            />
          )}
          {isModalView && (
            <Stack
              sx={{
                gap: 2,
              }}
            >
              {!disableFiltering && (
                <StyledFormControl>
                  <InputLabel
                    id={filterByInputLabelId}
                    sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}
                  >
                    <span>Filter All Data By</span>
                    <Tooltip title="Selecting items in this dropdown will affect all facets on the Explore page.">
                      <InfoOutlined className="SRC-hand-cursor SRC-secondary-text-color" />
                    </Tooltip>
                  </InputLabel>
                  <EnumFacetFilter
                    labelId={filterByInputLabelId}
                    facet={facetToPlot}
                    containerAs="Dropdown"
                    dropdownType="SelectBox"
                  />
                </StyledFormControl>
              )}
              {chartSelectionToggle}
            </Stack>
          )}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: '50% 50%',
              alignItems: 'center',
            }}
            role="graphics-object"
            className={`FacetNavPanel__body${disableFiltering ? ' FacetNavPanel__body--filteringDisabled' : ''}`}
          >
            <div ref={plotContainerRef}>
              {plotWidth !== undefined && (
                <Plot
                  key={`${facetToPlot.columnName}-${facetToPlot.jsonPath}-${plotType}-${plotWidth}`}
                  layout={plotLayout}
                  data={plotData?.data ?? []}
                  style={getPlotStyle(
                    plotWidth,
                    plotType,
                    isModalView
                      ? MAX_EXPANDED_PLOT_HEIGHT_PX
                      : MAX_PLOT_HEIGHT_PX,
                  )}
                  config={{ displayModeBar: false }}
                  onClick={
                    disableFiltering
                      ? undefined
                      : evt =>
                          applyFacetFilter(
                            evt,
                            facetToPlot,
                            applyChangesToGraphSlice,
                          )
                  }
                />
              )}
            </div>
            <Box sx={{ alignSelf: 'center' }}>
              <FacetPlotLegendList
                labels={plotData?.labels}
                colors={plotData?.colors}
                isExpanded={isModalView}
              />
            </Box>
          </Box>
        </div>
      </>
    )
  }
}

export default FacetNavPanel
