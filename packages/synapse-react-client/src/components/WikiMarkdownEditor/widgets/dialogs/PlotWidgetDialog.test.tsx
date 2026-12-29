import { getEntityBundleHandler } from '@/mocks/msw/handlers/entityHandlers'
import { server } from '@/mocks/msw/server'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { EntityTypeGroup } from '@/utils/functions/EntityTypeUtils'
import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PLOT_WIDGET_LABEL } from '../registry/advanced'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import PlotWidgetDialog, { MISSING_Y_COLUMN_MESSAGE } from './PlotWidgetDialog'
import {
  FAKE_FINDER_CONFIRM_BUTTON_NAME,
  fakeEntityFinder,
  renderWikiWidgetDialog,
} from './wikiWidgetDialogTestUtils'

vi.mock(import('./WikiWidgetEntityFinder'), async importOriginal => ({
  ...(await importOriginal()),
  WikiWidgetEntityFinder: (await import('./wikiWidgetDialogTestUtils'))
    .FakeWikiWidgetEntityFinder,
}))

const TABLE_ID = 'syn20'

const renderDialog = (props?: Partial<WikiWidgetDialogProps>) =>
  renderWikiWidgetDialog(PlotWidgetDialog, props)

describe('PlotWidgetDialog', () => {
  beforeEach(() => {
    fakeEntityFinder.reset()
    server.use(
      getEntityBundleHandler(
        getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
        {
          entity: {
            id: TABLE_ID,
            name: 'My Table',
            concreteType: 'org.sagebionetworks.repo.model.table.TableEntity',
          },
          tableBundle: {
            columnModels: [
              { id: '1', name: 'a', columnType: 'STRING' },
              { id: '2', name: 'b', columnType: 'INTEGER' },
              { id: '3', name: 'c', columnType: 'INTEGER' },
            ],
            maxRowsPerPage: 100,
          },
        },
      ),
    )
  })

  it('writes a bar chart of the columns chosen from the table found', async () => {
    fakeEntityFinder.selection = [{ targetId: TABLE_ID }]
    const { onApply, user } = renderDialog()
    expect(
      screen.getByRole('dialog', { name: PLOT_WIDGET_LABEL }),
    ).toBeVisible()

    await user.click(
      screen.getByRole('button', { name: 'Find a Table or View' }),
    )
    expect(fakeEntityFinder.props).toMatchObject({
      title: 'Find a Table or View',
      selectableTypes: EntityTypeGroup.ALL_TABLES,
    })
    await user.click(
      screen.getByRole('button', { name: FAKE_FINDER_CONFIRM_BUTTON_NAME }),
    )
    expect(await screen.findByDisplayValue('My Table')).toBeVisible()
    expect(
      screen.getByRole('combobox', { name: 'Select X Data Column' }),
    ).toHaveTextContent('a')

    await user.click(
      screen.getByRole('combobox', { name: 'Add a Y data column' }),
    )
    await user.click(screen.getByRole('option', { name: 'b' }))
    expect(screen.getByRole('button', { name: 'Remove b' })).toBeVisible()
    await user.type(screen.getByLabelText('Title'), 'Counts')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${plot?query=select "a"%2C "b" from syn20&title=Counts&type=BAR&barmode=GROUP&horizontal=false&showlegend=true}',
    )
  })

  it('edits a plot, reading its columns and clause from the query and replacing other params', async () => {
    const { onApply, user } = renderDialog({
      initialParams: {
        query: 'select "b", "c" from syn20 where a>2',
        title: 'Old',
        type: 'scatter',
        xaxistype: 'LOG',
        showlegend: 'false',
        legacy: 'x',
      },
    })
    expect(await screen.findByDisplayValue('My Table')).toBeVisible()
    expect(
      screen.getByRole('combobox', { name: 'Select X Data Column' }),
    ).toHaveTextContent('b')
    expect(screen.getByRole('button', { name: 'Remove c' })).toBeVisible()
    expect(
      screen.getByRole('combobox', { name: 'Plot Type' }),
    ).toHaveTextContent('Line')
    expect(
      screen.queryByRole('combobox', { name: 'Bar Chart Mode' }),
    ).not.toBeInTheDocument()
    expect(screen.getByLabelText('WHERE Clause')).toHaveValue('where a>2')
    expect(
      screen.getByRole('checkbox', { name: 'Show legend' }),
    ).not.toBeChecked()

    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${plot?query=select "b"%2C "c" from syn20 where a>2&title=Old&type=SCATTER&showlegend=false&xaxistype=LOG}',
    )
  })

  it('drops query columns the table no longer has and keeps a GROUP BY clause', async () => {
    const { onApply, user } = renderDialog({
      initialParams: {
        query: 'select "gone", "b", "zz" from syn20 group by a',
      },
    })
    expect(await screen.findByDisplayValue('My Table')).toBeVisible()
    expect(
      screen.getByRole('combobox', { name: 'Select X Data Column' }),
    ).toHaveTextContent('a')
    expect(screen.getAllByRole('button', { name: /^Remove / })).toEqual([
      screen.getByRole('button', { name: 'Remove b' }),
    ])
    expect(screen.getByLabelText('WHERE Clause')).toHaveValue('group by a')

    await user.click(screen.getByRole('button', { name: 'Remove b' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      MISSING_Y_COLUMN_MESSAGE,
    )
    expect(onApply).not.toHaveBeenCalled()
  })

  it('writes every option', async () => {
    const { onApply, user } = renderDialog({
      initialParams: { query: 'select "a", "b" from syn20' },
    })
    expect(await screen.findByDisplayValue('My Table')).toBeVisible()
    await user.type(screen.getByLabelText('Title'), 'T')
    await user.click(screen.getByRole('combobox', { name: 'Bar Chart Mode' }))
    await user.click(screen.getByRole('option', { name: 'Stacked' }))
    await user.type(screen.getByLabelText('X-Axis Label'), 'Xs')
    await user.click(screen.getByRole('combobox', { name: 'X-Axis Type' }))
    await user.click(screen.getByRole('option', { name: 'Category' }))
    await user.type(screen.getByLabelText('Y-Axis Label'), 'Ys')
    await user.click(screen.getByRole('combobox', { name: 'Y-Axis Type' }))
    await user.click(screen.getByRole('option', { name: 'Log' }))
    await user.click(
      screen.getByRole('checkbox', { name: 'Horizontal bar chart' }),
    )
    await user.click(screen.getByRole('checkbox', { name: 'Show legend' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${plot?query=select "a"%2C "b" from syn20&title=T&xtitle=Xs&ytitle=Ys&type=BAR&barmode=STACK&horizontal=true&showlegend=false&xaxistype=CATEGORY&yaxistype=LOG}',
    )
  })

  it('requires a y data column', async () => {
    const { onApply, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      MISSING_Y_COLUMN_MESSAGE,
    )
    expect(onApply).not.toHaveBeenCalled()
  })

  it('calls onCancel on Cancel', async () => {
    const { onCancel, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalled()
  })
})
