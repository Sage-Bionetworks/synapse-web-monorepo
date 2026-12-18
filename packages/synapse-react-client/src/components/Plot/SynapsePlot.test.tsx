import mockSyn26438037Counts from '@/mocks/query/syn26438037Counts.json'
import * as SynapseClient from '@/synapse-client/SynapseClient'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { QueryResultBundle } from '@sage-bionetworks/synapse-types'
import {
  act,
  Queries,
  render,
  RenderResult,
  screen,
} from '@testing-library/react'
import SynapsePlot, {
  getSynapsePlotLayout,
  SynapsePlotProps,
  SynapsePlotWidgetParams,
} from './SynapsePlot'

const customPlotClickCallback = vi.fn()

const defaultProps: SynapsePlotProps = {
  synapsePlotWidgetParams: {
    query:
      'SELECT resourceType, count(resourceType) FROM syn26438037 GROUP BY resourceType',
    type: 'bar',
  },
  customPlotParams: {
    additionalFilters: [],
    selectedFacets: [],
    onCustomPlotClick: customPlotClickCallback,
  },
}

async function renderComponent(props: SynapsePlotProps) {
  let renderReturn: RenderResult<Queries, HTMLElement, HTMLElement> | undefined
  // We must await asynchronous events for our assertions to pass
  // oxlint-disable-next-line @typescript-eslint/require-await
  await act(async () => {
    renderReturn = render(<SynapsePlot {...props} />, {
      wrapper: createWrapper(),
    })
  })
  if (!renderReturn) {
    throw new Error('Error rendering component')
  }
  return renderReturn
}

describe('SynapsePlot', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(SynapseClient, 'getFullQueryTableResults').mockResolvedValue(
      mockSyn26438037Counts as QueryResultBundle,
    )
  })

  it('renders without crashing', async () => {
    await renderComponent(defaultProps)
    const svgXAxisElement = await screen.findByText('Animal Model', {
      exact: true,
    })
    expect(svgXAxisElement).toBeDefined()
  })
})

describe('getSynapsePlotLayout', () => {
  const params: SynapsePlotWidgetParams = {
    query: 'SELECT a, b FROM syn123',
    type: 'bar',
    title: 'Counts',
    showlegend: false,
    barmode: 'group',
  }

  it('lays out the title, legend and bar mode, with no axis settings when none are given', () => {
    expect(getSynapsePlotLayout(params)).toEqual({
      title: 'Counts',
      showlegend: false,
      barmode: 'group',
    })
  })

  it.each([
    [
      { xtitle: 'Sample', xaxistype: 'category' as const },
      { xaxis: { title: 'Sample', type: 'category' } },
    ],
    [
      { ytitle: 'Count', yaxistype: 'log' as const },
      { yaxis: { title: 'Count', type: 'log' } },
    ],
    [{ yaxistype: 'log' as const }, { yaxis: { type: 'log' } }],
    [
      { hideXAxisTickLabels: true, hideYAxisTickLabels: true },
      {
        xaxis: { showticklabels: false },
        yaxis: { showticklabels: false },
      },
    ],
    [{ footnote: 'Source: syn123' }, { margin: { b: 40 } }],
  ])('lays out %o as %o', (axisParams, layout) => {
    expect(getSynapsePlotLayout({ ...params, ...axisParams })).toEqual(
      expect.objectContaining(layout),
    )
  })
})
