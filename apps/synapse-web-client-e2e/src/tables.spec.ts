import { expect } from '@playwright/test'
import { defaultExpectTimeout } from '../playwright.config'
import { testAuth } from './fixtures/authenticatedUserPages'
import {
  deleteEntity,
  generateEntityName,
  type Project,
} from './helpers/entities'
import {
  setupProject,
  teardownProjectsAndFileHandles,
} from './helpers/setupTeardown'
import {
  addColumnsFromColumnSchemaConfig,
  type ColumnSchemaConfig,
  expectTableSchemaCorrect,
  openTableColumnSchema,
} from './helpers/tableColumnSchemaEditor'
import {
  confirmTableDataDimensions,
  enterTableData,
  enterTableValue,
  expectTableDataCorrect,
  expectTableDescription,
  expectTableItemNumberCorrect,
  expectTablePageLoaded,
  expectTablesPageLoaded,
  getDefaultQuery,
  getTableEditorRows,
  getTableEditorTextbox,
  getTableEntityId,
  getTableQueryHeading,
  getTableToolsButton,
  getTablesPath,
  openTableEditor,
  runQuery,
  saveTableDataChanges,
  type TableDataConfig,
  toggleQueryEditor,
} from './helpers/tables'
import { getAdminPAT, goToDashboardPage } from './helpers/testUser'
import { userPrefix } from './helpers/userConfig'
import { dismissAlert } from './helpers/utils'

let userProject: Project
let tableEntityId: string | undefined = undefined

// ProjectAreaList's empty text for the Tables tab
const noTablesText =
  'There are no Tables associated with this project. Any Tables you create in this project will appear here'

testAuth.describe('Tables', () => {
  testAuth.beforeAll(async ({ users }) => {
    userProject = await setupProject(users, userPrefix)
  })

  testAuth.afterAll(async () => {
    testAuth.slow()
    // The test user can't be deleted while it owns a table (PLFM-8179)
    if (tableEntityId) {
      await deleteEntity(tableEntityId, true, getAdminPAT())
    }
    if (userProject?.id) {
      await teardownProjectsAndFileHandles([userProject], [])
    }
  })

  testAuth('should allow table CRUD', async ({ userPage }) => {
    testAuth.slow()

    const tableName = generateEntityName('table')
    const tableDescription = 'table test description'

    const initialColumnsSchemaConfig: ColumnSchemaConfig[] = [
      { name: 'item', type: 'String', size: 20 },
      { name: 'quantity', type: 'Integer', defaultValue: '500' },
      { name: 'on_sale', type: 'Boolean', defaultValue: 'false' },
      { name: 'size', type: 'Integer', restrictValues: ['1', '2', '3', '4'] },
      { name: 'stock_date', type: 'Date', facet: 'Range' },
      {
        name: 'color',
        type: 'String',
        size: 50,
        restrictValues: [
          'blue',
          'green',
          'indigo',
          'orange',
          'red',
          'violet',
          'yellow',
        ],
      },
      { name: 'search_terms', type: 'String List', maxListLength: 10 },
    ]

    const initialTableData: TableDataConfig[] = [
      {
        item: 'beanie',
        quantity: 125,
        stock_date: '2012-04-28',
        color: 'blue',
        search_terms: ['fleece', 'hand wash'],
        on_sale: 'true',
      },
      {
        item: 'hat',
        quantity: 250,
        stock_date: '2023-12-21',
        color: 'yellow',
        search_terms: ['recycled', 'five-panel', 'cotton', 'machine wash'],
        on_sale: 'false',
      },
      {
        item: 'socks',
        quantity: 475,
        stock_date: '2022-10-02',
        color: 'green',
        search_terms: ['wool', 'machine wash'],
      },
    ]

    const updatedColumnsSchemaConfig = [
      ...initialColumnsSchemaConfig,
      { name: 'reorder_quantity', type: 'Integer', defaultValue: '25' },
    ]
    const updatedTableData: TableDataConfig[] = initialTableData.map(data => ({
      ...data,
      reorder_quantity: '25',
    }))

    await testAuth.step('User goes to tables page', async () => {
      await goToDashboardPage(userPage, getTablesPath(userProject.id))
      await expectTablesPageLoaded(userPage, userProject.id)
      await expect(userPage.getByText(noTablesText)).toBeVisible()
    })

    await testAuth.step('User creates a table', async () => {
      await testAuth.step('open table creation modal', async () => {
        await userPage.getByRole('button', { name: 'Table/View' }).click()

        const dialog = userPage.getByRole('dialog')
        await expect(dialog).toBeVisible()
        await expect(
          dialog.getByRole('heading', { name: 'Create Table or View' }),
        ).toBeVisible()

        await dialog
          .getByRole('menuitem', { name: 'Table', exact: true })
          .click()
      })

      await testAuth.step('create table schema', async () => {
        await addColumnsFromColumnSchemaConfig(
          userPage,
          initialColumnsSchemaConfig,
        )
        await userPage.getByRole('button', { name: 'Next' }).click()
      })

      await testAuth.step('enter table name and description', async () => {
        await userPage.getByLabel('Name').fill(tableName)
        await userPage.getByLabel('Description').fill(tableDescription)
        await userPage.getByRole('button', { name: 'Finish' }).click()
      })
    })

    await testAuth.step(
      'Table has been created with expected schema',
      async () => {
        await expectTablePageLoaded(userPage, tableName)
        await expectTableDescription(userPage, tableDescription)

        tableEntityId = await getTableEntityId(userPage)
        expect(tableEntityId).not.toBeUndefined()

        await testAuth.step('table is currently empty', async () => {
          await expect(
            getTableQueryHeading(userPage, tableName, 0),
          ).toBeVisible()
          await expect(
            userPage.getByText('This table is currently empty'),
          ).toBeVisible()
        })

        await expectTableSchemaCorrect(userPage, initialColumnsSchemaConfig)
      },
    )

    await testAuth.step('User adds data to the table', async () => {
      await openTableEditor(userPage)

      await enterTableData(
        userPage,
        initialColumnsSchemaConfig,
        initialTableData,
      )

      await testAuth.step('column type is enforced', async () => {
        const rowIndex = 2
        const row = getTableEditorRows(userPage).nth(rowIndex + 1) // shift down for column headers

        await testAuth.step('change value to the incorrect type', async () => {
          await enterTableValue(row, 'quantity', 'STRING')
        })

        await testAuth.step('saving table triggers an error', async () => {
          await userPage
            .getByRole('button', { name: 'Save', exact: true })
            .click()
          // TableCellEditor shows the error as its input's helper text
          await expect(
            getTableEditorTextbox(row, 'quantity'),
          ).toHaveAccessibleDescription('Value must be an integer.')
          await expect(
            userPage.getByText('See the error(s) above.'),
          ).toBeVisible()
        })

        await testAuth.step('fix error', async () => {
          await enterTableValue(
            row,
            'quantity',
            initialTableData[rowIndex].quantity,
          )
        })
      })

      await saveTableDataChanges(userPage)

      await expectTablePageLoaded(userPage, tableName)

      await expectTableItemNumberCorrect(userPage, tableName, initialTableData)
      await expectTableDataCorrect(
        userPage,
        initialColumnsSchemaConfig,
        initialTableData,
      )
    })

    await testAuth.step('User edits table schema', async () => {
      await openTableColumnSchema(userPage)
      const tableSchemaEditorHeader = await testAuth.step(
        'open table column schema editor modal',
        async () => {
          await userPage.getByRole('button', { name: 'Edit Schema' }).click()
          const tableSchemaEditorHeader = userPage.getByRole('heading', {
            name: 'Edit Columns',
          })
          await expect(tableSchemaEditorHeader).toBeVisible()
          return tableSchemaEditorHeader
        },
      )

      await testAuth.step('add new columns', async () => {
        // wait for previously entered column schemas to appear
        // ...so addColumnsFromColumnSchemaConfig calculates correct starting column index
        await expect(
          userPage.getByPlaceholder('Column name'),
          'should load previously entered column schemas',
        ).toHaveCount(initialColumnsSchemaConfig.length)

        await addColumnsFromColumnSchemaConfig(
          userPage,
          updatedColumnsSchemaConfig,
        )
      })

      await testAuth.step('save changes to table column schema', async () => {
        await userPage
          .getByRole('dialog', { name: 'Edit Columns' })
          .getByRole('button', { name: 'Save', exact: true })
          .click()
        await expect(userPage.getByText('Saving...')).toBeVisible()

        await expect(tableSchemaEditorHeader).not.toBeVisible(
          { timeout: defaultExpectTimeout * 3 }, // allow time for the response to return
        )

        await dismissAlert(
          userPage,
          'You made changes to the columns in this Table',
        )

        await expectTablePageLoaded(userPage, tableName)
      })

      await expectTableSchemaCorrect(userPage, updatedColumnsSchemaConfig)

      await testAuth.step(
        'default value is automatically populated in newly created column',
        async () => {
          await expectTableItemNumberCorrect(
            userPage,
            tableName,
            updatedTableData,
          )
          await expectTableDataCorrect(
            userPage,
            updatedColumnsSchemaConfig,
            updatedTableData,
          )
        },
      )
    })

    await testAuth.step('User queries the table', async () => {
      const defaultQuery = getDefaultQuery(tableEntityId!)
      await toggleQueryEditor(userPage)

      await testAuth.step('current query matches table', async () => {
        const queryInput = userPage.getByPlaceholder('Enter Query')
        await expect(queryInput).toHaveValue(defaultQuery)
      })

      await testAuth.step('query table to select a single column', async () => {
        const column = updatedColumnsSchemaConfig[0].name
        await runQuery(userPage, `SELECT ${column} FROM ${tableEntityId}`)

        await testAuth.step('confirm query results', async () => {
          await confirmTableDataDimensions(userPage, updatedTableData.length, 1)
          await expectTableDataCorrect(
            userPage,
            [updatedColumnsSchemaConfig[0]],
            updatedTableData.map(data => ({
              [column]: data[column],
            })),
          )
        })
      })

      await testAuth.step(
        'query table to select rows where column greater than a value',
        async () => {
          const value = 200
          const column = 'quantity'
          await runQuery(
            userPage,
            `SELECT * FROM ${tableEntityId} WHERE ${column} > ${value}`,
          )

          await testAuth.step('confirm query results', async () => {
            const expectedData = updatedTableData.filter(
              data => (data[column] as number) > value,
            )
            await confirmTableDataDimensions(
              userPage,
              expectedData.length,
              updatedColumnsSchemaConfig.length,
            )
            await expectTableDataCorrect(
              userPage,
              updatedColumnsSchemaConfig,
              expectedData,
            )
          })
        },
      )

      await testAuth.step('return table to default setup', async () => {
        await runQuery(userPage, defaultQuery, true)
        await expectTableDataCorrect(
          userPage,
          updatedColumnsSchemaConfig,
          updatedTableData,
        )
        await toggleQueryEditor(userPage)
      })
    })

    await testAuth.step('User updates data in the table', async () => {
      const columnName = 'quantity'
      const rowIndex = updatedTableData.length - 1
      const newValue = '900'

      await openTableEditor(userPage)

      await testAuth.step('edit row value', async () => {
        const row = getTableEditorRows(userPage).nth(rowIndex + 1) // shift down for headers
        await enterTableValue(row, columnName, newValue)
      })

      await saveTableDataChanges(userPage)
      await expectTablePageLoaded(userPage, tableName)

      await testAuth.step('updated data is displayed', async () => {
        updatedTableData[rowIndex][columnName] = newValue
        await expectTableItemNumberCorrect(
          userPage,
          tableName,
          updatedTableData,
        )
        await expectTableDataCorrect(
          userPage,
          updatedColumnsSchemaConfig,
          updatedTableData,
        )
      })
    })

    await testAuth.step('User deletes the table', async () => {
      await testAuth.step('delete table', async () => {
        await getTableToolsButton(userPage).click()
        await userPage.getByRole('menuitem', { name: 'Delete Table' }).click()
      })

      await testAuth.step('confirm deletion', async () => {
        const dialog = userPage.getByRole('dialog', {
          name: 'Confirm Deletion',
        })
        await expect(dialog).toBeVisible()
        await expect(
          dialog.getByText(
            `Are you sure you want to delete Table ${tableName}?`,
          ),
        ).toBeVisible()
        await dialog
          .getByRole('button', { name: 'Delete', exact: true })
          .click()
        await dismissAlert(userPage, 'The Table was successfully deleted')
        tableEntityId = undefined
      })

      await testAuth.step('no tables are shown on Tables tab', async () => {
        await userPage.waitForURL(getTablesPath(userProject.id))
        await expect(userPage.getByText(noTablesText)).toBeVisible()
      })
    })
  })
})
