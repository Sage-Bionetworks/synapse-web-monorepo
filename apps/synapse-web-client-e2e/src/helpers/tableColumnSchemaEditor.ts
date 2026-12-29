import { expect, type Locator, type Page, test } from '@playwright/test'

// Types -----------------------------------------------------------------------
type FacetType = 'Range' | 'Values'
export type ColumnSchemaConfig = {
  name: string
  type: string
  size?: number
  maxListLength?: number
  defaultValue?: string
  restrictValues?: string[]
  facet?: FacetType
}
type ColumnSchemaKey = keyof ColumnSchemaConfig
// TableSchemaPanel's TABLE_SCHEMA_COLUMN_HEADERS, with the config key each column shows
const schemaHeaderToConfigKey: Record<string, ColumnSchemaKey | undefined> = {
  'Column ID': undefined,
  'Column Name': 'name',
  'Column Type': 'type',
  Size: 'size',
  'Max List Length': 'maxListLength',
  'Default Value': 'defaultValue',
  'Restrict Values': 'restrictValues',
  Facet: 'facet',
  'Sort Facet Values': undefined,
}

// Edit Values dialog ----------------------------------------------------------
/**
 * Adds the values in the open "Edit Values" dialog (JSONArrayEditorModal), which edits a column's restricted values
 * and a list cell's values, and confirms it.
 */
export async function addValuesInEditValuesDialog(
  page: Page,
  values: string[],
) {
  await test.step('add values in Edit Values dialog', async () => {
    const dialog = page.getByRole('dialog', { name: 'Edit Values' })
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Paste new values' }).click()
    await dialog
      .getByRole('textbox', { name: 'CSV or TSV to Append' })
      .fill(values.join(','))
    await dialog.getByRole('button', { name: 'Add', exact: true }).click()
    await dialog.getByRole('button', { name: 'OK', exact: true }).click()
    await expect(dialog).not.toBeVisible()
  })
}

// Set Individual Column Schema ------------------------------------------------
const enterColumnName = async (
  page: Page,
  columnIndex: number,
  columnName: string,
) => {
  await test.step('enter column name', async () => {
    const columnNameFields = page.getByPlaceholder('Column name')
    await expect(columnNameFields).toHaveCount(columnIndex + 1)
    await columnNameFields.nth(columnIndex).fill(columnName)
  })
}

const selectColumnType = async (
  page: Page,
  columnIndex: number,
  columnType: string,
) => {
  await test.step('select column type', async () => {
    await page.getByLabel('Column Type').nth(columnIndex).click()
    await page.getByRole('option', { name: columnType, exact: true }).click()
  })
}

const setColumnMaxSize = async (
  page: Page,
  columnIndex: number,
  maxSize: number,
) => {
  await test.step('set column size', async () => {
    await page
      .getByLabel('Maximum Size')
      .nth(columnIndex)
      .fill(maxSize.toString())
  })
}

const setColumnMaxListLength = async (
  page: Page,
  columnIndex: number,
  maxListLength: number,
) => {
  await test.step('set column max list length', async () => {
    await page
      .getByLabel('Maximum List Length')
      .nth(columnIndex)
      .fill(maxListLength.toString())
  })
}

const setColumnDefaultValue = async (
  page: Page,
  columnIndex: number,
  defaultValue: string,
  columnType: string,
) => {
  await test.step('set column default value', async () => {
    // Date columns render a date picker without the 'Default Value' label,
    // ...so scope to the column's row rather than indexing all 'Default Value' fields
    const columnRow = page
      .getByPlaceholder('Column name')
      .nth(columnIndex)
      .locator('xpath=ancestor::div[.//*[@aria-label="Column Type"]][1]')
    const columnDefaultValueField = columnRow.getByLabel('Default Value')
    if (columnType === 'Boolean') {
      await columnDefaultValueField.click()
      await page
        .getByRole('option', { name: defaultValue, exact: true })
        .click()
    } else {
      await columnDefaultValueField.fill(defaultValue)
    }
  })
}

const selectColumnFacet = async (
  page: Page,
  columnIndex: number,
  facetType: FacetType,
) => {
  await test.step('set column facet', async () => {
    await page.getByLabel('Facet Type').nth(columnIndex).click()
    await page.getByRole('option', { name: facetType, exact: true }).click()
  })
}

// Set Table Schema ------------------------------------------------------------
const enterColumnSchema = async (
  page: Page,
  columnConfig: ColumnSchemaConfig,
  columnIndex: number,
) => {
  await enterColumnName(page, columnIndex, columnConfig.name)
  await selectColumnType(page, columnIndex, columnConfig.type)
  if (columnConfig.size) {
    await setColumnMaxSize(page, columnIndex, columnConfig.size)
  }
  if (columnConfig.maxListLength) {
    await setColumnMaxListLength(page, columnIndex, columnConfig.maxListLength)
  }
  if (columnConfig.defaultValue) {
    await setColumnDefaultValue(
      page,
      columnIndex,
      columnConfig.defaultValue,
      columnConfig.type,
    )
  }
  if (columnConfig.restrictValues) {
    await test.step('enter restrict values', async () => {
      await page.getByLabel('Restrict Values').nth(columnIndex).click()
      await addValuesInEditValuesDialog(page, columnConfig.restrictValues!)
    })
  }
  if (columnConfig.facet) {
    await selectColumnFacet(page, columnIndex, columnConfig.facet)
  }
}

/** Adds the configs' columns after those the schema editor already shows, which must be the configs' first ones. */
export const addColumnsFromColumnSchemaConfig = async (
  page: Page,
  columnConfigs: ColumnSchemaConfig[],
) => {
  await test.step('add columns from column schema config', async () => {
    const addColumnButton = page.getByRole('button', { name: 'Add Column' })
    const columnStartingIndex = await page
      .getByPlaceholder('Column name')
      .count()

    for (
      let columnIndex = columnStartingIndex;
      columnIndex < columnConfigs.length;
      columnIndex++
    ) {
      const columnConfig = columnConfigs[columnIndex]
      await test.step(`add column: ${columnConfig.name}`, async () => {
        await addColumnButton.click()
        await enterColumnSchema(page, columnConfig, columnIndex)
      })
    }
  })
}

// Validate Table Column Schema ------------------------------------------------
const expectColumnSchemaMatchesConfig = async (
  columnSchemaConfig: ColumnSchemaConfig,
  schemaCells: Locator,
  columnSchemaIndexMap: Partial<Record<ColumnSchemaKey, number>>,
) => {
  await test.step(`confirm column schema: ${columnSchemaConfig.name}`, async () => {
    for (const key of Object.keys(columnSchemaConfig) as ColumnSchemaKey[]) {
      const value = columnSchemaConfig[key]
      const index = columnSchemaIndexMap[key]
      if (value == null || index == null) {
        continue
      }
      await test.step(`confirm column schema key: ${key}`, async () => {
        // TableSchemaPanel joins restricted values with ', ' and names types as the editor does (e.g. 'String List')
        const expectedText = Array.isArray(value)
          ? value.join(', ')
          : value.toString()
        await expect(schemaCells.nth(index)).toHaveText(expectedText)
      })
    }
  })
}

/** The Schema panel (TableSchemaPanel), a region named by its aria-label */
const getTableSchemaPanel = (page: Page) =>
  page.getByRole('region', { name: 'Schema' })

/** Shows the table's Schema panel, unless it already shows. */
export const openTableColumnSchema = async (page: Page) => {
  await test.step('open table column schema', async () => {
    const schemaPanel = getTableSchemaPanel(page)
    const showSchemaButton = page.getByRole('button', { name: 'Show Schema' })
    // The header's action toggles the panel; the panel also has its own Hide Schema button
    await expect(showSchemaButton.or(schemaPanel)).toBeVisible()
    if (await showSchemaButton.isVisible()) {
      await showSchemaButton.click()
    }
    await expect(schemaPanel).toBeVisible()
    await expect(
      schemaPanel.getByRole('button', { name: 'Edit Schema' }),
    ).toBeVisible()
  })
}

export const expectTableSchemaCorrect = async (
  page: Page,
  columnsSchemaConfig: ColumnSchemaConfig[],
) => {
  await test.step('table has expected schema', async () => {
    await openTableColumnSchema(page)
    const schemaRows = getTableSchemaPanel(page).getByRole('row')

    const columnSchemaIndexMap =
      await test.step('confirm schema column names', async () => {
        const expectedHeaders = Object.keys(schemaHeaderToConfigKey)
        await expect(schemaRows.first().getByRole('columnheader')).toHaveText(
          expectedHeaders,
        )
        const indexMap: Partial<Record<ColumnSchemaKey, number>> = {}
        expectedHeaders.forEach((header, index) => {
          const key = schemaHeaderToConfigKey[header]
          if (key) {
            indexMap[key] = index
          }
        })
        return indexMap
      })

    await test.step('confirm schema rows', async () => {
      await expect(schemaRows).toHaveCount(columnsSchemaConfig.length + 1)
      for (let i = 0; i < columnsSchemaConfig.length; i++) {
        // skip the first row, which contains the table headers
        await expectColumnSchemaMatchesConfig(
          columnsSchemaConfig[i],
          schemaRows.nth(i + 1).getByRole('cell'),
          columnSchemaIndexMap,
        )
      }
    })
  })
}
