import { expect, type Locator, type Page, test } from '@playwright/test'
import { AsynchronousJobStatusFromJSON } from '@sage-bionetworks/synapse-client'
import { defaultExpectTimeout } from '../../playwright.config'
import {
  enterDateInPickerField,
  formatCalendarDate,
  parseCalendarDate,
} from './dates'
import { entityUrlPathname, getEntityIdFromPathname } from './entities'
import {
  addValuesInEditValuesDialog,
  type ColumnSchemaConfig,
} from './tableColumnSchemaEditor'
import { dismissHoverCards } from './utils'

// Types -----------------------------------------------------------------------
export type TableDataConfig = Record<string, string | number | string[]>

// Load tables -----------------------------------------------------------------
export const getTablesPath = (projectId: string) =>
  `${entityUrlPathname(projectId)}/tables/`

export const expectTablesPageLoaded = async (page: Page, projectId: string) => {
  await test.step('Tables page has loaded', async () => {
    await page.waitForURL(getTablesPath(projectId))
    // ProjectAreaHeader's title, and the tables area's menu (entityActionMenuLayouts)
    await expect(
      page.getByRole('heading', { name: 'Tables', exact: true }),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Upload Table' }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Table/View' })).toBeVisible()
  })
}

export const getTableToolsButton = (page: Page) =>
  page.getByRole('button', { name: 'Tools', exact: true })

export const expectTablePageLoaded = async (page: Page, tableName: string) => {
  await test.step('table has loaded', async () => {
    await expect(getTableToolsButton(page)).toBeVisible({
      timeout: defaultExpectTimeout * 2,
    })
    // The entity header's title; the query results' heading adds the row count
    await expect(
      page.getByRole('heading', { name: tableName, exact: true }),
    ).toBeVisible()
    await expect(
      page.getByRole('progressbar').locator('visible=true'),
    ).toHaveCount(0, { timeout: defaultExpectTimeout * 2 })
  })
}

// The table description is not displayed on the table page,
// ...so confirm it via the "Edit Name and Description" dialog
export const expectTableDescription = async (
  page: Page,
  tableDescription: string,
) => {
  await test.step('table has expected description', async () => {
    await getTableToolsButton(page).click()
    await page
      .getByRole('menuitem', { name: 'Edit Name and Description' })
      .click()

    // RenameEntityDialog
    const dialog = page.getByRole('dialog', { name: 'Rename Table' })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByLabel('Description')).toHaveValue(tableDescription)
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog).not.toBeVisible()
  })
}

/** The ID of the table the page shows, from its `/Synapse:syn…` URL */
export const getTableEntityId = async (page: Page) => {
  return await test.step('get table entity id', async () => {
    await expect(page).toHaveURL(/\/Synapse:syn\d+/)
    return getEntityIdFromPathname(new URL(page.url()).pathname) || undefined
  })
}

// Enter table data ------------------------------------------------------------
const getTableEditor = (page: Page) =>
  page.getByRole('dialog', { name: 'Edit Rows' })

export const openTableEditor = async (page: Page) => {
  await test.step('open table editor', async () => {
    await page.getByRole('button', { name: 'Edit Table' }).click()
    await expect(getTableEditor(page)).toBeVisible()
  })
}

/** The rows of the Edit Rows dialog (EditTableRowsDialog): its column headers, then one row per table row */
export const getTableEditorRows = (page: Page) =>
  getTableEditor(page).getByRole('row')

/**
 * A cell's text input in a row of the Edit Rows dialog. TableCellEditor labels each cell's input with its column's
 * name.
 */
export const getTableEditorTextbox = (row: Locator, columnName: string) =>
  row.getByRole('textbox', { name: columnName, exact: true })

// Enter table rows ------------------------------------------------------------
const selectTableOption = async (
  page: Page,
  row: Locator,
  columnName: string,
  option: string,
) => {
  await row.getByRole('combobox', { name: columnName, exact: true }).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

const enterTableListValues = async (
  page: Page,
  row: Locator,
  columnName: string,
  values: string | number | string[],
) => {
  await test.step('enter table list values', async () => {
    await getTableEditorTextbox(row, columnName).click()
    await addValuesInEditValuesDialog(
      page,
      Array.isArray(values) ? values : [values.toString()],
    )
  })
}

const enterTableDataRow = async (
  page: Page,
  row: Locator,
  columnsSchemaConfig: ColumnSchemaConfig[],
  tableData: TableDataConfig,
) => {
  for (const config of columnsSchemaConfig) {
    const value = tableData[config.name]
    // A new row starts with its columns' default values (getNewRowValues), which a cell without data keeps
    if (value == null) {
      continue
    }
    if (config.type === 'Date') {
      await enterDateInPickerField(
        row.getByRole('group', { name: config.name, exact: true }),
        parseCalendarDate(value.toString()),
      )
    } else if (config.type.includes('List')) {
      await enterTableListValues(page, row, config.name, value)
    } else if (config.restrictValues || config.type === 'Boolean') {
      await selectTableOption(page, row, config.name, value.toString())
    } else {
      await enterTableValue(row, config.name, value)
    }
  }
}

export const enterTableData = async (
  page: Page,
  columnsSchemaConfig: ColumnSchemaConfig[],
  tableData: TableDataConfig[],
) => {
  const tableRows = getTableEditorRows(page)

  // skip the header of the row selection checkboxes
  await expectTableColumnHeaders(tableRows, columnsSchemaConfig, 1)

  await test.step('enter test data', async () => {
    const addRowButton = getTableEditor(page).getByRole('button', {
      name: 'Add Row',
      exact: true,
    })
    for (let index = 0; index < tableData.length; index++) {
      const item = tableData[index].item.toString()

      await test.step(`enter test data: ${item}`, async () => {
        await addRowButton.click()
        // start from 1 so column headers in first row are skipped
        await enterTableDataRow(
          page,
          tableRows.nth(index + 1),
          columnsSchemaConfig,
          tableData[index],
        )
      })
    }
  })
}

// Enter individual table cells ------------------------------------------------
/** Types the value into a text cell (string, integer, …) of a row of the Edit Rows dialog */
export const enterTableValue = async (
  row: Locator,
  columnName: string,
  value: string | number | string[],
) => {
  await getTableEditorTextbox(row, columnName).fill(value.toString())
}

export const saveTableDataChanges = async (page: Page) => {
  await test.step('save table data changes', async () => {
    const editor = getTableEditor(page)
    await editor.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(editor).not.toBeVisible({
      timeout: defaultExpectTimeout * 3, // allow time for changes to be applied
    })
  })
}

// Validate table data ---------------------------------------------------------
const getTableRows = (page: Page) =>
  page.getByTestId('SynapseTable').getByRole('row')

// header rows may be rendered with <th> (columnheader) or <td> (cell) elements
export const getHeaderCells = (headerRow: Locator) =>
  headerRow.getByRole('columnheader').or(headerRow.getByRole('cell'))

export const expectTableColumnHeaders = async (
  tableRows: Locator,
  columnsSchemaConfig: ColumnSchemaConfig[],
  columnIndexOffset: number,
) => {
  await test.step('confirm headers match config', async () => {
    const headerCells = getHeaderCells(tableRows.first())
    for (
      let columnIndex = 0;
      columnIndex < columnsSchemaConfig.length;
      columnIndex++
    ) {
      await expect(headerCells.nth(columnIndex + columnIndexOffset)).toHaveText(
        columnsSchemaConfig[columnIndex].name,
      )
    }
  })
}

const getExpectedCellText = (
  value: TableDataConfig[string] | undefined,
  columnSchema: ColumnSchemaConfig | undefined,
) => {
  const expectedValue = value ?? columnSchema?.defaultValue
  if (expectedValue == null) {
    return '–'
  }
  if (Array.isArray(expectedValue)) {
    return expectedValue.join(', ')
  }
  if (columnSchema?.type === 'Date') {
    return formatCalendarDate(parseCalendarDate(expectedValue.toString()))
  }
  return expectedValue.toString()
}

const expectTableRowCorrect = async (
  tableRows: Locator,
  rowIndex: number,
  columnsSchemaConfig: ColumnSchemaConfig[],
  tableData: TableDataConfig,
) => {
  await test.step(`confirm row ${rowIndex}`, async () => {
    for (let colIndex = 0; colIndex < columnsSchemaConfig.length; colIndex++) {
      const columnSchema = columnsSchemaConfig[colIndex]
      await test.step(`confirm ${columnSchema.name}`, async () => {
        const expectedText = getExpectedCellText(
          tableData[columnSchema.name],
          columnSchema,
        )
        const tableCell = tableRows
          .nth(rowIndex)
          .getByRole('cell')
          .nth(colIndex)

        // ExpandableTableDataCell shows its ExpandCollapseButton only when the value overflows the cell
        const expandButton = tableCell.getByRole('button', { name: 'Expand' })
        if (await expandButton.isVisible()) {
          await expandButton.click()
        }

        // A Date cell also shows its time
        if (columnSchema.type === 'Date') {
          await expect(tableCell).toContainText(expectedText)
        } else {
          await expect(tableCell).toHaveText(expectedText)
        }
      })
    }
  })
}

export const expectTableDataCorrect = async (
  page: Page,
  columnsSchemaConfig: ColumnSchemaConfig[],
  tableData: TableDataConfig[],
) => {
  await test.step('confirm table data', async () => {
    await dismissHoverCards(page)
    const tableRows = getTableRows(page)
    await expectTableColumnHeaders(tableRows, columnsSchemaConfig, 0)

    for (let dataIndex = 0; dataIndex < tableData.length; dataIndex++) {
      await expectTableRowCorrect(
        tableRows,
        dataIndex + 1,
        columnsSchemaConfig,
        tableData[dataIndex],
      )
    }
  })
}

/** The query results' heading (TopLevelControls) names the table and counts its rows */
export const getTableQueryHeading = (
  page: Page,
  tableName: string,
  count: number,
) => page.getByRole('heading', { name: `${tableName} (${count})`, exact: true })

export const expectTableItemNumberCorrect = async (
  page: Page,
  tableName: string,
  tableData: TableDataConfig[],
) => {
  await test.step('confirm table items number', async () => {
    await expect(
      getTableQueryHeading(page, tableName, tableData.length),
    ).toBeVisible()
  })
}

// Table Queries ---------------------------------------------------------------
export const toggleQueryEditor = async (page: Page) => {
  await test.step('toggle query editor', async () => {
    await page.getByLabel('Show / Hide the Advanced Query Editor').click()
  })
}

export const getDefaultQuery = (tableEntityId: string) =>
  `SELECT * FROM ${tableEntityId}`

async function isCompletedQueryJob(
  response: { json: () => Promise<unknown> },
  query: string,
) {
  try {
    const { jobState, requestBody, responseBody } =
      AsynchronousJobStatusFromJSON(await response.json())
    return (
      jobState === 'COMPLETE' &&
      requestBody?.concreteType ===
        'org.sagebionetworks.repo.model.table.QueryBundleRequest' &&
      requestBody.query?.sql === query &&
      responseBody?.concreteType ===
        'org.sagebionetworks.repo.model.table.QueryResultBundle' &&
      responseBody.queryResult !== undefined
    )
  } catch {
    return false
  }
}

export const runQuery = async (
  page: Page,
  query: string,
  isCached: boolean = false,
) => {
  await test.step('run query', async () => {
    const queryInput = page.getByPlaceholder('Enter Query')
    const queryResponse = isCached
      ? undefined
      : page.waitForResponse(
          async response =>
            response.url().includes('/repo/v1/asynchronous/job/') &&
            response.status() === 200 &&
            (await isCompletedQueryJob(response, query)),
        )
    await queryInput.fill(query)
    await queryInput.press('Enter')
    await expect(queryInput).toHaveValue(query)
    await queryResponse
  })
}

export const confirmTableDataDimensions = async (
  page: Page,
  nDataRows: number,
  nCols: number,
) => {
  await test.step('confirm table dimensions', async () => {
    await dismissHoverCards(page)
    const tableRows = getTableRows(page)
    await expect(
      getHeaderCells(tableRows.first()),
      `should have ${nCols} column(s)`,
    ).toHaveCount(nCols)
    await expect(
      tableRows,
      `should have column headers and ${nDataRows} data row(s)`,
    ).toHaveCount(nDataRows + 1)
  })
}
