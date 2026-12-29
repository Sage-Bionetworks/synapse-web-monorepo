import { getSynapsePlotLayout } from '@/components/Plot/SynapsePlot'
import {
  getSynapsePlotWidgetParams,
  MarkdownSynapsePlotProps,
} from './MarkdownSynapsePlot'

const QUERY = 'select "x", "y" from syn123'

function getParams(props: Omit<MarkdownSynapsePlotProps, 'query' | 'type'>) {
  return getSynapsePlotWidgetParams({ query: QUERY, type: 'BAR', ...props })
}

describe('getSynapsePlotWidgetParams', () => {
  it('reads the plot type, bar mode and switches whatever their case', () => {
    expect(
      getParams({
        barmode: 'STACK',
        showlegend: 'FALSE',
        displayModebar: 'True',
      }),
    ).toEqual(
      expect.objectContaining({
        query: QUERY,
        type: 'bar',
        barmode: 'stack',
        showlegend: false,
        displayModeBar: true,
        horizontal: false,
      }),
    )
  })

  it('shows the legend and hides the mode bar by default', () => {
    expect(getParams({})).toEqual(
      expect.objectContaining({ showlegend: true, displayModeBar: false }),
    )
  })

  it('sets each axis type the widget names', () => {
    expect(getParams({ xaxistype: 'CATEGORY', yaxistype: 'LOG' })).toEqual(
      expect.objectContaining({ xaxistype: 'category', yaxistype: 'log' }),
    )
  })

  it('lets Plotly choose an axis type for auto', () => {
    const params = getParams({ xaxistype: 'AUTO', yaxistype: 'AUTO' })
    expect(params.xaxistype).toBeUndefined()
    expect(params.yaxistype).toBeUndefined()
  })

  it('keeps the titles on their axes for a vertical plot', () => {
    expect(getParams({ xtitle: 'Sample', ytitle: 'Count' })).toEqual(
      expect.objectContaining({ xtitle: 'Sample', ytitle: 'Count' }),
    )
  })
})

describe('the layout of a plot widget', () => {
  it('puts the titles and types of a horizontal plot on the axes that show their columns', () => {
    expect(
      getSynapsePlotLayout(
        getParams({
          horizontal: 'true',
          xtitle: 'Sample',
          xaxistype: 'CATEGORY',
          ytitle: 'Count',
          yaxistype: 'LOG',
        }),
      ),
    ).toEqual(
      expect.objectContaining({
        xaxis: { title: 'Count', type: 'log' },
        yaxis: { title: 'Sample', type: 'category' },
      }),
    )
  })

  it('sets the y axis type of a vertical plot', () => {
    expect(getSynapsePlotLayout(getParams({ yaxistype: 'LOG' }))).toEqual(
      expect.objectContaining({ yaxis: { type: 'log' } }),
    )
  })
})
