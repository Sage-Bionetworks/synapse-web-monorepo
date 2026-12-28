import {
  MOCK_GRID_SIZE,
  MOCK_GRID_SIZE_AT_CELL_LIMIT,
} from '@/mocks/grid/mockGridSize'
import { MOCK_FILE_VIEW_ENTITY_ID } from '@/mocks/entity/mockFileView'
import { AsyncJobFailure } from '@/mocks/msw/handlers/asyncJobHandlers'
import {
  getCsvPreviewHandlers,
  getGridCsvImportHandlers,
} from '@/mocks/msw/handlers/csvUploadHandlers'
import { getEntityHandlers } from '@/mocks/msw/handlers/entityHandlers'
import { ENTITY_ID } from '@/utils/APIConstants'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Stack } from '@mui/material'
import { RecordSet } from '@sage-bionetworks/synapse-client'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpHandler, HttpResponse } from 'msw'
import { fn } from 'storybook/test'
import UploadToGridButton from './UploadToGridButton'

const mockRecordSet: RecordSet = {
  id: 'syn987654',
  name: 'My record set',
  concreteType: 'org.sagebionetworks.repo.model.RecordSet',
}

const handlers: Record<string, HttpHandler[]> = {
  entity: [
    http.get(`${MOCK_REPO_ORIGIN}${ENTITY_ID(mockRecordSet.id!)}`, () =>
      HttpResponse.json(mockRecordSet, { status: 200 }),
    ),
    ...getEntityHandlers(MOCK_REPO_ORIGIN),
  ],
  csvPreview: getCsvPreviewHandlers(MOCK_REPO_ORIGIN),
  csvImport: getGridCsvImportHandlers(MOCK_REPO_ORIGIN),
}

const meta = {
  title: 'Components/DataGrid/UploadToGridButton',
  component: UploadToGridButton,
  args: {
    gridSessionId: 'mock-grid-session',
    gridSize: MOCK_GRID_SIZE,
    onSendFilesToCurie: fn(),
  },
  decorators: [
    Story => (
      // The button sits at the right end of the grid toolbar
      <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
        <Story />
      </Stack>
    ),
  ],
  parameters: {
    requireLogin: true,
    msw: { handlers },
  },
} satisfies Meta<typeof UploadToGridButton>
export default meta
type Story = StoryObj<typeof meta>

/** Upload opens a menu with a CSV upload and Send Files to Curie */
export const RecordSetGrid: Story = {
  args: { sourceEntityId: mockRecordSet.id },
}

/** Upload sends files to Curie directly */
export const FileBasedGrid: Story = {
  args: { sourceEntityId: MOCK_FILE_VIEW_ENTITY_ID },
}

/** Without Curie, Upload opens the CSV upload directly */
export const RecordSetGridWithoutCurie: Story = {
  args: { sourceEntityId: mockRecordSet.id, onSendFilesToCurie: undefined },
}

/** A grid at the cell limit, so the CSV upload warns about any CSV */
export const RecordSetGridAtCellLimit: Story = {
  args: {
    sourceEntityId: mockRecordSet.id,
    onSendFilesToCurie: undefined,
    gridSize: MOCK_GRID_SIZE_AT_CELL_LIMIT,
  },
}

/** The CSV upload returns to its preview with an error */
export const CsvImportFails: Story = {
  args: { sourceEntityId: mockRecordSet.id },
  parameters: {
    msw: {
      handlers: {
        ...handlers,
        csvImport: getGridCsvImportHandlers(
          MOCK_REPO_ORIGIN,
          () =>
            new AsyncJobFailure(400, {
              concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
              reason: 'Column "species" is not in the grid',
            }),
        ),
      },
    },
  },
}
