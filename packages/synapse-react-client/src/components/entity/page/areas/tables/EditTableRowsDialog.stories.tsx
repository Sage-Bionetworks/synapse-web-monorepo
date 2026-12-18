import { mockFileViewEntity } from '@/mocks/entity/mockFileView'
import { mockTableEntity } from '@/mocks/entity/mockTableEntity'
import {
  getTableTransactionHandlers,
  TABLE_TRANSACTION_START_PATH,
} from '@/mocks/msw/handlers/tableQueryHandlers'
import {
  mockEditableFileViewQueryResultBundle,
  mockEditableTableQueryResultBundle,
} from '@/mocks/query/mockEditTableRowsQuery'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpHandler, HttpResponse } from 'msw'
import { fn } from 'storybook/test'
import EditTableRowsDialog from './EditTableRowsDialog'

const TRANSACTION_START_PATH = `${MOCK_REPO_ORIGIN}${TABLE_TRANSACTION_START_PATH}`

const savedHandlers: Record<string, HttpHandler[]> = {
  tableTransaction: getTableTransactionHandlers(
    {
      concreteType:
        'org.sagebionetworks.repo.model.table.TableUpdateTransactionResponse',
      results: [],
    },
    MOCK_REPO_ORIGIN,
  ),
}

const meta = {
  title: 'Synapse/Entity/Tables/EditTableRowsDialog',
  component: EditTableRowsDialog,
  parameters: {
    stack: 'mock',
    msw: { handlers: savedHandlers },
  },
  args: {
    entity: mockTableEntity,
    queryResultBundle: mockEditableTableQueryResultBundle,
    onClose: fn(),
    onSaved: fn(),
  },
} satisfies Meta<typeof EditTableRowsDialog>
export default meta
type Story = StoryObj<typeof meta>

/** A table's rows, with a column of every type: its rows can be added and deleted */
export const Table: Story = {}

/** A file view's rows: its default columns are shown, not edited */
export const FileView: Story = {
  args: {
    entity: mockFileViewEntity,
    queryResultBundle: mockEditableFileViewQueryResultBundle,
  },
}

/** Saving fails, such as when a view's entity changed since the page was queried */
export const SaveFails: Story = {
  parameters: {
    msw: {
      handlers: {
        tableTransaction: [
          http.post(TRANSACTION_START_PATH, () =>
            HttpResponse.json(
              { reason: 'The entity has changed since it was queried.' },
              { status: 412 },
            ),
          ),
        ],
      },
    },
  },
}

/** Applying the changes takes a while */
export const Applying: Story = {
  parameters: {
    msw: {
      handlers: {
        tableTransaction: [
          http.post(TRANSACTION_START_PATH, () => new Promise(() => {})),
        ],
      },
    },
  },
}
