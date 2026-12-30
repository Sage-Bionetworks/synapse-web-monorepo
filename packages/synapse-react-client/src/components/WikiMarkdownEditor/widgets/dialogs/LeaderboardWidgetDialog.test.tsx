import { server } from '@/mocks/msw/server'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { LEADERBOARD_WIDGET_LABEL } from '../registry/tables'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import LeaderboardWidgetDialog, {
  LEADERBOARD_QUERY_PLACEHOLDER,
} from './LeaderboardWidgetDialog'
import {
  QUERY_REQUIRED_MESSAGE,
  QUERY_TABLE_PAGE_SIZE,
} from './QueryTableConfigDialog'
import { renderWikiWidgetDialog } from './wikiWidgetDialogTestUtils'

const renderDialog = (props?: Partial<WikiWidgetDialogProps>) =>
  renderWikiWidgetDialog(LeaderboardWidgetDialog, props)

const ENCODED_PATH =
  '/evaluation/submission/query%3Fquery%3Dselect%2B%2A%2Bfrom%2Bevaluation%5F9'

describe('LeaderboardWidgetDialog', () => {
  it('writes a submission query that always reads query table results', async () => {
    const { onApply, user } = renderDialog()
    expect(
      screen.getByRole('dialog', { name: LEADERBOARD_WIDGET_LABEL }),
    ).toBeVisible()
    const query = screen.getByLabelText('Query')
    expect(query).toHaveAttribute('placeholder', LEADERBOARD_QUERY_PLACEHOLDER)
    await user.type(query, 'select * from evaluation_9')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      `\${leaderboard?queryTableResults=true&path=${ENCODED_PATH}&paging=true&pageSize=${QUERY_TABLE_PAGE_SIZE}}`,
    )
  })

  it('fills the columns from the query results headers', async () => {
    server.use(
      http.get(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1/evaluation/submission/query`,
        () =>
          HttpResponse.json({
            headers: ['objectId', 'submitterId'],
            rows: [],
            totalNumberOfResults: 0,
          }),
      ),
    )
    const { onApply, user } = renderDialog()
    await user.type(
      screen.getByLabelText('Query'),
      'select * from evaluation_9',
    )
    await user.click(screen.getByRole('button', { name: 'Refresh Columns' }))
    expect(await screen.findAllByLabelText('Column Name')).toHaveLength(2)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      `\${leaderboard?queryTableResults=true&path=${ENCODED_PATH}&paging=true&pageSize=${QUERY_TABLE_PAGE_SIZE}&columnConfig0=none%2C%2CobjectId%3B%2CNONE&columnConfig1=userid%2C%2CsubmitterId%3B%2CNONE}`,
    )
  })

  it('edits a leaderboard, keeping unknown params and replacing the columns', async () => {
    const { onApply, user } = renderDialog({
      initialParams: {
        path: '/evaluation/submission/query?query=select+*+from+evaluation_9',
        paging: 'true',
        pageSize: '10',
        other: 'keep',
        columnConfig0: 'none,Team,team;,NONE',
        columnConfig1: 'userid,User,userId;,ASC',
      },
    })
    expect(screen.getByLabelText('Query')).toHaveValue(
      'select * from evaluation_9',
    )
    await user.click(
      within(screen.getAllByRole('row')[1]).getByRole('checkbox'),
    )
    await user.click(
      screen.getByRole('button', { name: 'Delete selected columns' }),
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      `\${leaderboard?queryTableResults=true&path=${ENCODED_PATH}&paging=true&pageSize=${QUERY_TABLE_PAGE_SIZE}&other=keep&columnConfig0=userid%2CUser%2CuserId%3B%2CASC}`,
    )
  })

  it('always reads and writes query table results, even when an edited leaderboard says otherwise', async () => {
    server.use(
      http.get(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1/evaluation/submission/query`,
        () =>
          HttpResponse.json({
            headers: ['objectId'],
            rows: [],
            totalNumberOfResults: 0,
          }),
      ),
    )
    const { onApply, user } = renderDialog({
      initialParams: {
        path: '/evaluation/submission/query?query=select+*+from+evaluation_9',
        queryTableResults: 'false',
      },
    })
    await user.click(screen.getByRole('button', { name: 'Refresh Columns' }))
    expect(await screen.findAllByLabelText('Column Name')).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      `\${leaderboard?queryTableResults=true&path=${ENCODED_PATH}&paging=true&pageSize=${QUERY_TABLE_PAGE_SIZE}&columnConfig0=none%2C%2CobjectId%3B%2CNONE}`,
    )
  })

  it('requires a query', async () => {
    const { onApply, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent(QUERY_REQUIRED_MESSAGE)
    expect(onApply).not.toHaveBeenCalled()
  })

  it('calls onCancel', async () => {
    const { onCancel, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalled()
  })
})
