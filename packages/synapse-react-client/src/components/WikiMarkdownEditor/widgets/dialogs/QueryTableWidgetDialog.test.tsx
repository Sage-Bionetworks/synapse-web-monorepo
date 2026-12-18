import { server } from '@/mocks/msw/server'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import {
  ORDER_BY_WITH_PAGING_MESSAGE,
  QUERY_REQUIRED_MESSAGE,
  QUERY_TABLE_PAGE_SIZE,
} from './QueryTableConfigDialog'
import QueryTableWidgetDialog, {
  QUERY_TABLE_WIDGET_TITLE,
} from './QueryTableWidgetDialog'
import { renderWikiWidgetDialog } from './wikiWidgetDialogTestUtils'

const renderDialog = (props?: Partial<WikiWidgetDialogProps>) =>
  renderWikiWidgetDialog(QueryTableWidgetDialog, props)

const QUERY = 'select id, name from syn123'
const ENCODED_PATH = '/query%3Fquery%3Dselect%2Bid%252C%2Bname%2Bfrom%2Bsyn123'
/** The `path` of an edited table of `QUERY` */
const EDITED_PATH = '/query?query=select+id%2C+name+from+syn123'

function serveQueryResults(json: Record<string, unknown>) {
  server.use(
    http.get(
      `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1/query`,
      () => HttpResponse.json(json),
    ),
  )
}

describe('QueryTableWidgetDialog', () => {
  it('writes the query as a query service path', async () => {
    const { onApply, user } = renderDialog()
    expect(
      screen.getByRole('dialog', { name: QUERY_TABLE_WIDGET_TITLE }),
    ).toBeVisible()
    await user.type(screen.getByLabelText('Query'), QUERY)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      `\${querytable?path=${ENCODED_PATH}&paging=true&pageSize=${QUERY_TABLE_PAGE_SIZE}}`,
    )
  })

  it('fills the columns from the first query results, guessing renderers', async () => {
    let requestedUrl: URL | undefined
    server.use(
      http.get(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1/query`,
        ({ request }) => {
          requestedUrl = new URL(request.url)
          return HttpResponse.json({
            results: [{ entityId: 'syn1', createdOn: 1, name: 'a' }],
          })
        },
      ),
    )
    const { onApply, user } = renderDialog()
    await user.type(screen.getByLabelText('Query'), QUERY)
    await user.click(screen.getByRole('button', { name: 'Refresh Columns' }))

    expect(await screen.findAllByLabelText('Column Name')).toHaveLength(3)
    expect(requestedUrl?.search).toBe(
      '?query=select+id%2C+name+from+syn123+limit+10',
    )
    const renderers = screen
      .getAllByRole('combobox', { name: 'Renderer' })
      .map(select => select.textContent)
    expect(renderers).toEqual(['synapseid', 'epochdate', 'none'])

    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      `\${querytable?path=${ENCODED_PATH}&paging=true&pageSize=${QUERY_TABLE_PAGE_SIZE}&columnConfig0=synapseid%2C%2CentityId%3B%2CNONE&columnConfig1=epochdate%2C%2CcreatedOn%3B%2CNONE&columnConfig2=none%2C%2Cname%3B%2CNONE}`,
    )
  })

  it('shows why the columns could not be refreshed', async () => {
    server.use(
      http.get(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1/query`,
        () => HttpResponse.json({ reason: 'Bad query' }, { status: 400 }),
      ),
    )
    const { user } = renderDialog()
    await user.type(screen.getByLabelText('Query'), QUERY)
    await user.click(screen.getByRole('button', { name: 'Refresh Columns' }))
    expect(await screen.findByText('Bad query')).toBeVisible()
  })

  it('edits a table, keeping unknown params and replacing the columns', async () => {
    const { onApply, user } = renderDialog({
      initialParams: {
        path: '/query?query=select+id%2C+name+from+syn123',
        paging: 'false',
        pageSize: '20',
        legacy: '1',
        columnConfig0: 'none,Name,name;,ASC',
        columnConfig1: 'none,Id,id;,NONE',
      },
    })
    expect(screen.getByLabelText('Query')).toHaveValue(QUERY)
    expect(
      screen.getByRole('checkbox', { name: 'Support pagination' }),
    ).not.toBeChecked()
    expect(screen.getAllByLabelText('Display Name')).toEqual([
      expect.objectContaining({ value: 'Name' }),
      expect.objectContaining({ value: 'Id' }),
    ])
    const secondRow = screen.getAllByRole('row')[2]
    await user.click(within(secondRow).getByRole('checkbox'))
    await user.click(
      screen.getByRole('button', { name: 'Delete selected columns' }),
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      `\${querytable?path=${ENCODED_PATH}&paging=false&pageSize=${QUERY_TABLE_PAGE_SIZE}&legacy=1&columnConfig0=none%2CName%2Cname%3B%2CASC}`,
    )
  })

  it('replaces the existing columns when refreshing them', async () => {
    serveQueryResults({ results: [{ entityId: 'syn1', name: 'a' }] })
    const { onApply, user } = renderDialog({
      initialParams: {
        path: EDITED_PATH,
        columnConfig0: 'none,Old,old;,NONE',
      },
    })
    expect(screen.getAllByLabelText('Column Name')).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Refresh Columns' }))
    await waitFor(() =>
      expect(screen.getAllByLabelText('Column Name')).toEqual([
        expect.objectContaining({ value: 'entityId' }),
        expect.objectContaining({ value: 'name' }),
      ]),
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      `\${querytable?path=${ENCODED_PATH}&paging=true&pageSize=${QUERY_TABLE_PAGE_SIZE}&columnConfig0=synapseid%2C%2CentityId%3B%2CNONE&columnConfig1=none%2C%2Cname%3B%2CNONE}`,
    )
  })

  it('reads the columns from the results key the table names', async () => {
    serveQueryResults({ items: [{ a: 1 }], results: [{ b: 1, c: 2 }] })
    const { onApply, user } = renderDialog({
      initialParams: { path: EDITED_PATH, jsonResultsKeyName: 'items' },
    })
    await user.click(screen.getByRole('button', { name: 'Refresh Columns' }))
    await waitFor(() =>
      expect(screen.getByLabelText('Column Name')).toHaveValue('a'),
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply.mock.calls[0][0]).toContain('jsonResultsKeyName=items&')
  })

  it('shows a path without the query service prefix as the query', () => {
    renderDialog({ initialParams: { path: '/other/service' } })
    expect(screen.getByLabelText('Query')).toHaveValue('/other/service')
  })

  it('refuses to save columns it could not read until they are refreshed', async () => {
    serveQueryResults({ results: [{ name: 'a' }] })
    const { onApply, user } = renderDialog({
      initialParams: {
        path: EDITED_PATH,
        columnConfig0: 'none,A,a;,NONE',
        columnConfig1: 'none,B',
        columnConfig2: 'none,C,c;,NONE',
      },
    })
    const parseError =
      'columnConfig1: Invalid configuration due to missing fields.'
    expect(screen.getByRole('alert')).toHaveTextContent(parseError)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getAllByRole('alert')).toHaveLength(2)
    expect(screen.getAllByRole('alert')[1]).toHaveTextContent(parseError)
    expect(onApply).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Refresh Columns' }))
    await waitFor(() =>
      expect(screen.getByLabelText('Column Name')).toHaveValue('name'),
    )
    // Only the message of the refused Save is left.
    expect(screen.getAllByText(parseError)).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      `\${querytable?path=${ENCODED_PATH}&paging=true&pageSize=${QUERY_TABLE_PAGE_SIZE}&columnConfig0=none%2C%2Cname%3B%2CNONE}`,
    )
  })

  it('requires a query', async () => {
    const { onApply, user } = renderDialog()
    await user.type(screen.getByLabelText('Query'), '   ')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent(QUERY_REQUIRED_MESSAGE)
    await user.click(screen.getByRole('button', { name: 'Refresh Columns' }))
    expect(screen.getAllByText(QUERY_REQUIRED_MESSAGE)).toHaveLength(2)
    expect(onApply).not.toHaveBeenCalled()
  })

  it('rejects ORDER BY when paging, and accepts it without paging', async () => {
    const { onApply, user } = renderDialog()
    await user.type(
      screen.getByLabelText('Query'),
      'select * from syn1 order by a',
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      ORDER_BY_WITH_PAGING_MESSAGE,
    )
    expect(onApply).not.toHaveBeenCalled()

    await user.click(
      screen.getByRole('checkbox', { name: 'Support pagination' }),
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalled()
  })

  it('calls onCancel', async () => {
    const { onApply, onCancel, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalled()
    expect(onApply).not.toHaveBeenCalled()
  })
})
