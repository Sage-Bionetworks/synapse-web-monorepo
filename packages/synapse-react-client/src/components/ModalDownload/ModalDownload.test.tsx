import { ColumnSingleValueFilterOperator } from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MOCK_CONTEXT_VALUE } from '../../mocks/MockSynapseContext'
import SynapseClient from '../../synapse-client'
import { createWrapper } from '../../testutils/TestingLibraryUtils'
import ModalDownload, { ModalDownloadProps } from './ModalDownload'
import {
  csvOption,
  includeRowIdAndRowVersionOption,
  tsvOption,
  writeHeaderOption,
} from './ModalDownload.FormSchema'

const renderComponent = (props: ModalDownloadProps) => {
  return render(<ModalDownload {...props} />, {
    wrapper: createWrapper(),
  })
}

describe('it performs the expected functionality', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })
  const mockClose = vi.fn()
  const mockGetDownloadFromTableRequest = vi
    .spyOn(SynapseClient, 'createTableCsvForDownload')
    .mockResolvedValue({
      tableId: 'syn123',
      resultsFileHandleId: 'hello',
      etag: '00000000-0000-0000-0000-000000000000',
      concreteType: '',
      headers: [],
    })
  const mockGetFile = vi
    .spyOn(SynapseClient, 'getFileHandleByIdURL')
    .mockResolvedValue('testurl')
  const props: ModalDownloadProps = {
    queryBundleRequest: {
      concreteType: 'org.sagebionetworks.repo.model.table.QueryBundleRequest',
      entityId: 'syn',
      partMask: 1,
      query: {
        sql: 'syn',
      },
    },
    onClose: mockClose,
  }

  test('generates a csv file', async () => {
    renderComponent(props)
    // step 1 - select csv option
    const csvOptionElement = screen.getByLabelText(csvOption)
    await userEvent.click(csvOptionElement)

    await userEvent.click(screen.getByRole('button', { name: 'Next' }))

    // step 2 - verify UI has download button showing
    const downloadButton = await screen.findByRole('button', {
      name: 'Download',
    })
    expect(mockGetDownloadFromTableRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        csvTableDescriptor: { separator: ',' },
        writeHeader: true,
        includeRowIdAndRowVersion: true,
      }),
      MOCK_CONTEXT_VALUE.accessToken,
    )

    await userEvent.click(downloadButton)
    await waitFor(() => expect(mockGetFile).toHaveBeenCalled())
    await waitFor(() => expect(mockClose).toHaveBeenCalled())
  })

  test('generates a tsv file without header', async () => {
    renderComponent(props)

    // step 1 - select tsv option
    const tsvOptionElement = screen.getByLabelText(tsvOption)
    await userEvent.click(tsvOptionElement)

    // step 2 - de-select write header option
    const writeHeaderOptionElement =
      screen.getByLabelText<HTMLInputElement>(writeHeaderOption)
    expect(writeHeaderOptionElement.checked).toBe(true)
    await userEvent.click(writeHeaderOptionElement)
    expect(writeHeaderOptionElement.checked).toBe(false)
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))

    // step 3 - verify UI has download button showing
    const downloadButton = await screen.findByRole('button', {
      name: 'Download',
    })
    expect(mockGetDownloadFromTableRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        csvTableDescriptor: { separator: '\t' },
        writeHeader: false,
        includeRowIdAndRowVersion: true,
      }),
      MOCK_CONTEXT_VALUE.accessToken,
    )
    await userEvent.click(downloadButton)
    await waitFor(() => expect(mockGetFile).toHaveBeenCalled())
    await waitFor(() => expect(mockClose).toHaveBeenCalled())
  })
  test('renders the options as radio and checkbox groups and sends the whole request', async () => {
    renderComponent({
      ...props,
      queryBundleRequest: {
        ...props.queryBundleRequest!,
        query: {
          sql: 'SELECT * FROM syn123.4',
          selectedFacets: [
            {
              concreteType:
                'org.sagebionetworks.repo.model.table.FacetColumnValuesRequest',
              columnName: 'study',
              facetValues: ['a'],
            },
          ],
          additionalFilters: [
            {
              concreteType:
                'org.sagebionetworks.repo.model.table.ColumnSingleValueQueryFilter',
              columnName: 'age',
              operator: ColumnSingleValueFilterOperator.EQUAL,
              values: ['1'],
            },
          ],
        },
      },
    })

    expect(screen.getByRole('radio', { name: csvOption })).toBeChecked()
    expect(screen.getByRole('radio', { name: tsvOption })).not.toBeChecked()
    expect(
      screen.getByRole('checkbox', { name: writeHeaderOption }),
    ).toBeChecked()
    const rowMetadata = screen.getByRole('checkbox', {
      name: includeRowIdAndRowVersionOption,
    })
    expect(rowMetadata).toBeChecked()

    await userEvent.click(screen.getByRole('radio', { name: tsvOption }))
    await userEvent.click(rowMetadata)
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))

    await screen.findByRole('button', { name: 'Download' })
    expect(mockGetDownloadFromTableRequest).toHaveBeenCalledTimes(1)
    expect(mockGetDownloadFromTableRequest.mock.calls[0])
      .toMatchInlineSnapshot(`
      [
        {
          "additionalFilters": [
            {
              "columnName": "age",
              "concreteType": "org.sagebionetworks.repo.model.table.ColumnSingleValueQueryFilter",
              "operator": "EQUAL",
              "values": [
                "1",
              ],
            },
          ],
          "cohorts": undefined,
          "concreteType": "org.sagebionetworks.repo.model.table.DownloadFromTableRequest",
          "csvTableDescriptor": {
            "separator": "	",
          },
          "entityId": "syn123",
          "includeRowIdAndRowVersion": false,
          "selectedFacets": [
            {
              "columnName": "study",
              "concreteType": "org.sagebionetworks.repo.model.table.FacetColumnValuesRequest",
              "facetValues": [
                "a",
              ],
            },
          ],
          "sql": "SELECT * FROM syn123.4",
          "writeHeader": true,
        },
        "mock-access-token",
      ]
    `)
  })
})
