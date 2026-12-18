import React from 'react'
import { useGetFullTableQueryResults } from '@/synapse-queries'
import { SynapseConstants } from '@/utils'
import { parseEntityIdFromSqlStatement } from '@/utils/functions/SqlFunctions'
import { Skeleton } from '@mui/material'
import {
  FacetColumnRequest,
  QueryBundleRequest,
  QueryFilter,
  Row,
} from '@sage-bionetworks/synapse-types'
import Plotly, { AxisType, PlotType } from 'plotly.js-basic-dist'
import { QueryContextType } from '../QueryContext'
import { QueryWrapperSynapsePlotRowClickEvent } from '../QueryWrapperPlotNav/QueryWrapperSynapsePlot'
import Plot from './Plot'
import { unCamelCase } from '@/utils/functions/unCamelCase'
import './SynapsePlot.scss'

export type SynapsePlotWidgetParams = {
  query: string //sql string
  title?: string //plot title
  xtitle?: Plotly.LayoutAxis['title'] // x-axis title
  ytitle?: Plotly.LayoutAxis['title'] // y-axis title
  type: PlotType
  xaxistype?: AxisType
  yaxistype?: AxisType
  showlegend?: Plotly.Layout['showlegend'] // sets the legend visibility
  horizontal?: boolean // sets the if a bar chart should be horizontal or vertical
  barmode?: Plotly.Layout['barmode'] // Plotly barmode
  displayModeBar?: Plotly.Config['displayModeBar'] // sets the modebar visibility
  hoverinfo?: Plotly.PlotData['hoverinfo'] // sets the hover info
  hideYAxisTickLabels?: boolean // hides the y-axis tick labels
  hideXAxisTickLabels?: boolean // hides the x-axis tick labels
  footnote?: string // optional text displayed below the plot
  fullWidth?: boolean // forces the plot to take up the full container width
}

// QueryWrapperPlotNav customPlot parameters, undefined otherwise
export type QueryWrapperPlotNavCustomPlotParams = {
  selectedFacets: FacetColumnRequest[]
  additionalFilters: QueryFilter[]
  onCustomPlotClick?: (event: QueryWrapperSynapsePlotRowClickEvent) => void
  queryContext?: QueryContextType
}
export type SynapsePlotProps = {
  synapsePlotWidgetParams: SynapsePlotWidgetParams
  customPlotParams?: QueryWrapperPlotNavCustomPlotParams
}

function getAxisLayout(
  title: SynapsePlotWidgetParams['xtitle'],
  type: AxisType | undefined,
  hideTickLabels: boolean | undefined,
): Partial<Plotly.LayoutAxis> | undefined {
  if (!title && !type && !hideTickLabels) {
    return undefined
  }
  return {
    ...(title && { title }),
    ...(hideTickLabels && { showticklabels: false }),
    ...(type && { type }),
  }
}

/** The Plotly layout of a plot with these parameters */
export function getSynapsePlotLayout(
  params: SynapsePlotWidgetParams,
): Partial<Plotly.Layout> {
  const {
    title,
    xtitle,
    ytitle,
    xaxistype,
    yaxistype,
    showlegend,
    barmode,
    hideYAxisTickLabels,
    hideXAxisTickLabels,
    footnote,
  } = params
  const xaxis = getAxisLayout(xtitle, xaxistype, hideXAxisTickLabels)
  const yaxis = getAxisLayout(ytitle, yaxistype, hideYAxisTickLabels)
  return {
    showlegend,
    title,
    barmode,
    ...(footnote && { margin: { b: 40 } }),
    ...(xaxis && { xaxis }),
    ...(yaxis && { yaxis }),
  }
}

export const SynapsePlot = (props: SynapsePlotProps): React.ReactNode => {
  const { query } = props.synapsePlotWidgetParams
  const { selectedFacets, additionalFilters, onCustomPlotClick, queryContext } =
    props.customPlotParams ?? {}
  const queryRequest: QueryBundleRequest = {
    concreteType: 'org.sagebionetworks.repo.model.table.QueryBundleRequest',
    partMask: SynapseConstants.BUNDLE_MASK_QUERY_RESULTS,
    entityId: parseEntityIdFromSqlStatement(query),
    query: {
      sql: query,
      selectedFacets,
      additionalFilters,
    },
  }
  const { data: queryData, isLoading } =
    useGetFullTableQueryResults(queryRequest)

  if (isLoading) {
    return <Skeleton width={'100%'} height={'200px'} />
  }
  if (!queryData) {
    return <></>
  }

  const { type, horizontal, displayModeBar, hoverinfo } =
    props.synapsePlotWidgetParams

  const config: Partial<Plotly.Config> = {
    displayModeBar,
  }
  const layout = getSynapsePlotLayout(props.synapsePlotWidgetParams)
  // init plot_data
  const plotData: Partial<Plotly.PlotData>[] = []
  const orientation = horizontal ? 'h' : 'v'
  const headers = queryData.queryResult?.queryResults.headers ?? []
  const rows = queryData.queryResult?.queryResults.rows ?? []
  if (headers.length == 0 || rows.length == 0) {
    return <></>
  }
  for (let i = 0; i < headers.length - 1; i += 1) {
    // make an entry for each set of data points
    const valueColumnName = headers[i + 1].name
    const friendlyColumnName = unCamelCase(valueColumnName.replaceAll('_', ' '))
    let hovertemplate: string | undefined
    if (type === 'bar') {
      hovertemplate = horizontal
        ? `<b>%{y}</b><br>${friendlyColumnName}: %{x:,}<extra></extra>`
        : `<b>%{x}</b><br>${friendlyColumnName}: %{y:,}<extra></extra>`
    }
    plotData[i] = {
      orientation,
      name: valueColumnName,
      type: type,
      x: [],
      y: [],
      customdata: [],
      ...(hovertemplate !== undefined && { hovertemplate }),
      ...(hoverinfo !== undefined && { hoverinfo }),
    }
  }
  // grab all the data
  for (const row of rows) {
    for (let j = 1; j < row.values.length; j += 1) {
      // create pairs of data
      const rowValues = row.values
      const xArray = plotData[j - 1].x as Plotly.Datum[]
      const yArray = plotData[j - 1].y as Plotly.Datum[]
      const customdata = plotData[j - 1].customdata as Plotly.Datum[]

      xArray.push(horizontal ? rowValues[j] : rowValues[0])
      yArray.push(horizontal ? rowValues[0] : rowValues[j])
      customdata.push(JSON.stringify(row))
    }
  }
  let onPlotClick:
    | ((event: Readonly<Plotly.PlotMouseEvent>) => void)
    | undefined
  if (onCustomPlotClick) {
    onPlotClick = eventData => {
      const selectedRow = JSON.parse(
        eventData.points[0].customdata as string,
      ) as Row
      onCustomPlotClick({
        row: selectedRow,
        queryContext,
      })
    }
  }

  return (
    <Plot
      style={{ width: '100%', height: '450px' }}
      className={onPlotClick ? 'SynapsePlot--clickable' : undefined}
      layout={layout}
      data={plotData}
      config={config}
      onClick={onPlotClick}
      useResizeHandler={true}
    />
  )
}

export default SynapsePlot
