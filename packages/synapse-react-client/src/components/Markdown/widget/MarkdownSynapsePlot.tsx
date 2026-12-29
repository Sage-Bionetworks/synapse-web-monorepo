import React from 'react'
import SynapsePlot, { SynapsePlotWidgetParams } from '../../Plot/SynapsePlot'
import { AxisType, PlotType } from 'plotly.js-basic-dist'

export type MarkdownSynapsePlotProps = {
  query: string //sql string
  title?: string //plot title
  xtitle?: string // title of the axis that shows the first column
  ytitle?: string // title of the axis that shows the other columns
  type: string // Plotly PlotType
  xaxistype?: string // AxisType of the axis that shows the first column: 'auto' | 'category' | 'linear' | 'log'
  yaxistype?: string // AxisType of the axis that shows the other columns
  showlegend?: string // sets the legend visibility ('true' | 'false')
  horizontal?: string // sets the if a bar chart should be horizontal or vertical ('true' | 'false')
  barmode?: string // Plotly barmode ('stack' | 'group' | 'overlay' | 'relative')
  displayModebar?: string // sets the modebar visibility ('true' | 'false')
}

const toBoolean = (v?: string, fallbackValue?: boolean) => {
  return v ? v.toLowerCase() == 'true' : (fallbackValue ?? false)
}

/** The Plotly axis type a widget's axis type names; `auto`, or none, lets Plotly choose */
function toPlotlyAxisType(axisType?: string): AxisType | undefined {
  const lowerCase = axisType?.toLowerCase()
  return lowerCase && lowerCase !== 'auto' ? (lowerCase as AxisType) : undefined
}

/**
 * The plot a `plot` widget's parameters describe. The widget's x axis is the one that shows the first column, which a
 * horizontal plot draws vertically, so a horizontal plot's axis titles and types are swapped.
 */
export function getSynapsePlotWidgetParams(
  props: MarkdownSynapsePlotProps,
): SynapsePlotWidgetParams {
  const {
    query,
    title,
    xtitle,
    ytitle,
    type,
    xaxistype,
    yaxistype,
    showlegend,
    barmode,
    horizontal,
    displayModebar,
  } = props
  const isHorizontal = toBoolean(horizontal, false)
  const firstColumnAxis = { title: xtitle, type: toPlotlyAxisType(xaxistype) }
  const otherColumnsAxis = { title: ytitle, type: toPlotlyAxisType(yaxistype) }
  const [xAxis, yAxis] = isHorizontal
    ? [otherColumnsAxis, firstColumnAxis]
    : [firstColumnAxis, otherColumnsAxis]

  return {
    query,
    xtitle: xAxis.title,
    ytitle: yAxis.title,
    type: type.toLowerCase() as PlotType,
    barmode: barmode
      ? (barmode.toLowerCase() as 'stack' | 'group' | 'overlay' | 'relative')
      : undefined,
    displayModeBar: toBoolean(displayModebar, false),
    horizontal: isHorizontal,
    showlegend: toBoolean(showlegend, true),
    title,
    xaxistype: xAxis.type,
    yaxistype: yAxis.type,
  }
}

export const MarkdownSynapsePlot = (
  props: MarkdownSynapsePlotProps,
): React.ReactNode => {
  return (
    <SynapsePlot synapsePlotWidgetParams={getSynapsePlotWidgetParams(props)} />
  )
}

export default MarkdownSynapsePlot
