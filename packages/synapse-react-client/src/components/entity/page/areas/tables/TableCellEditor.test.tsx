import DateTimePicker from '@/components/DateTimePicker/DateTimePicker'
import '@/mocks/msw/server'
import { MOCK_USER_ID, MOCK_USER_NAME } from '@/mocks/user/mock_user_profile'
import { useSynapseMultipartUpload } from '@/synapse-queries/file/useSynapseMultipartUpload'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { ColumnTypeEnum } from '@sage-bionetworks/synapse-types'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import dayjs from 'dayjs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import TableCellEditor, {
  ENTITY_ID_PLACEHOLDER,
  NOTHING_SELECTED_TEXT,
  TableCellEditorProps,
} from './TableCellEditor'
import {
  FILE_ID_PLACEHOLDER,
  SELECT_FILE_TEXT,
  UPLOAD_FILE_BUTTON_LABEL,
} from './TableFileHandleCellEditor'
import { RowEditColumn } from './tableRowEdits'

vi.mock(import('@/synapse-queries/file/useSynapseMultipartUpload'), () => ({
  useSynapseMultipartUpload: vi.fn(),
}))
// Still the real picker, whose props the date test reads: how it shows a date depends on the time zone and locale
vi.mock(
  import('@/components/DateTimePicker/DateTimePicker'),
  async importOriginal => {
    const actual = await importOriginal()
    return { ...actual, default: vi.fn(actual.default) }
  },
)

const UPLOADED_FILE_HANDLE_ID = '5555'
const mockUpload = vi.fn()

function mockUploadState(error: Error | null = null) {
  vi.mocked(useSynapseMultipartUpload).mockReturnValue({
    mutate: mockUpload,
    isPending: false,
    error,
    reset: vi.fn(),
    // Only the fields the editor reads
  } as never)
}

beforeEach(() => {
  mockUpload.mockReset()
  mockUploadState()
})

async function chooseFileToUpload() {
  await userEvent.click(
    screen.getByRole('button', { name: UPLOAD_FILE_BUTTON_LABEL }),
  )
  expect(screen.getByText(SELECT_FILE_TEXT)).toBeVisible()
  await userEvent.upload(
    document.querySelector<HTMLInputElement>('input[type="file"]')!,
    new File(['data'], 'data.csv', { type: 'text/csv' }),
  )
}

function renderEditor(
  column: RowEditColumn,
  props: Partial<TableCellEditorProps> = {},
) {
  const onChange = vi.fn()
  const { unmount } = render(
    <TableCellEditor
      column={column}
      value={null}
      onChange={onChange}
      {...props}
    />,
    { wrapper: createWrapper() },
  )
  return { onChange, unmount }
}

describe('TableCellEditor', () => {
  it.each(Object.values(ColumnTypeEnum))(
    'names the editor of a %s cell by its column',
    columnType => {
      renderEditor({ name: `my ${columnType}`, columnType })
      expect(
        screen.getAllByLabelText(`my ${columnType}`).length,
      ).toBeGreaterThan(0)
    },
  )

  it('edits text, clearing the cell when emptied', async () => {
    const { onChange } = renderEditor(
      { name: 'species', columnType: ColumnTypeEnum.STRING },
      { value: 'a' },
    )
    const input = screen.getByRole('textbox', { name: 'species' })
    await userEvent.type(input, 'b')
    expect(onChange).toHaveBeenLastCalledWith('ab')
    await userEvent.clear(input)
    expect(onChange).toHaveBeenLastCalledWith(null)
  })

  it('shows the error of the value', () => {
    renderEditor(
      { name: 'count', columnType: ColumnTypeEnum.INTEGER },
      { value: 'x', error: 'Value must be an integer.' },
    )
    expect(screen.getByText('Value must be an integer.')).toBeVisible()
  })

  it('suggests the form of an entity id', () => {
    renderEditor({ name: 'ref', columnType: ColumnTypeEnum.ENTITYID })
    expect(screen.getByRole('textbox', { name: 'ref' })).toHaveAttribute(
      'placeholder',
      ENTITY_ID_PLACEHOLDER,
    )
  })

  it('edits large text on several lines', () => {
    renderEditor({ name: 'notes', columnType: ColumnTypeEnum.LARGETEXT })
    expect(screen.getByRole('textbox', { name: 'notes' }).tagName).toBe(
      'TEXTAREA',
    )
  })

  it('chooses one enumerated value, or none', async () => {
    const { onChange } = renderEditor(
      {
        name: 'tissue',
        columnType: ColumnTypeEnum.STRING,
        enumValues: ['brain', 'liver'],
      },
      { value: 'brain' },
    )
    await userEvent.click(screen.getByRole('combobox', { name: 'tissue' }))
    await userEvent.click(screen.getByRole('option', { name: 'liver' }))
    expect(onChange).toHaveBeenLastCalledWith('liver')
    await userEvent.click(screen.getByRole('combobox', { name: 'tissue' }))
    await userEvent.click(
      screen.getByRole('option', { name: NOTHING_SELECTED_TEXT }),
    )
    expect(onChange).toHaveBeenLastCalledWith(null)
  })

  it("chooses an enumerated list's values as its item type", async () => {
    const { onChange } = renderEditor(
      {
        name: 'counts',
        columnType: ColumnTypeEnum.INTEGER_LIST,
        enumValues: ['1', '2'],
      },
      { value: '[1]' },
    )
    await userEvent.click(screen.getByRole('combobox', { name: 'counts' }))
    await userEvent.click(screen.getByRole('option', { name: '2' }))
    expect(onChange).toHaveBeenLastCalledWith('[1,2]')
  })

  it('chooses true, false or no boolean', async () => {
    const { onChange } = renderEditor({
      name: 'flag',
      columnType: ColumnTypeEnum.BOOLEAN,
    })
    await userEvent.click(screen.getByRole('combobox', { name: 'flag' }))
    await userEvent.click(screen.getByRole('option', { name: 'false' }))
    expect(onChange).toHaveBeenLastCalledWith('false')
  })

  it("shows a list's values", () => {
    renderEditor(
      { name: 'tags', columnType: ColumnTypeEnum.STRING_LIST },
      { value: '["a","b"]' },
    )
    expect(screen.getByRole('textbox', { name: 'tags' })).toHaveValue('a, b')
  })

  it('sets a file cell to the file handle of an uploaded file', async () => {
    mockUpload.mockImplementation(
      (_args, options: { onSuccess: (r: { fileHandleId: string }) => void }) =>
        options.onSuccess({ fileHandleId: UPLOADED_FILE_HANDLE_ID }),
    )
    const { onChange } = renderEditor({
      name: 'file',
      columnType: ColumnTypeEnum.FILEHANDLEID,
    })
    expect(screen.getByRole('textbox', { name: 'file' })).toHaveAttribute(
      'placeholder',
      FILE_ID_PLACEHOLDER,
    )
    await chooseFileToUpload()
    expect(mockUpload).toHaveBeenCalledOnce()
    expect(onChange).toHaveBeenLastCalledWith(UPLOADED_FILE_HANDLE_ID)
  })

  it('stops uploading a file when the editor closes', async () => {
    const { unmount } = renderEditor({
      name: 'file',
      columnType: ColumnTypeEnum.FILEHANDLEID,
    })
    await chooseFileToUpload()
    const { abortController } = mockUpload.mock.lastCall![0] as {
      abortController: AbortController
    }
    expect(abortController.signal.aborted).toBe(false)
    unmount()
    expect(abortController.signal.aborted).toBe(true)
  })

  it('shows why a file could not be uploaded', async () => {
    mockUploadState(new Error('The upload failed'))
    renderEditor({ name: 'file', columnType: ColumnTypeEnum.FILEHANDLEID })
    await userEvent.click(
      screen.getByRole('button', { name: UPLOAD_FILE_BUTTON_LABEL }),
    )
    expect(screen.getByText('The upload failed')).toBeVisible()
  })

  it('sets a date cell to its milliseconds since the epoch', () => {
    const { onChange } = renderEditor(
      { name: 'when', columnType: ColumnTypeEnum.DATE },
      { value: '1710388800000' },
    )
    const pickerProps = vi.mocked(DateTimePicker).mock.lastCall![0]
    expect(pickerProps.value?.valueOf()).toBe(1710388800000)
    act(() =>
      pickerProps.onChange!(dayjs(1710399900000), {
        validationError: null,
        source: 'unknown',
      }),
    )
    expect(onChange).toHaveBeenLastCalledWith('1710399900000')
  })

  it('sets a user cell to the id of the user chosen', async () => {
    const { onChange } = renderEditor({
      name: 'owner',
      columnType: ColumnTypeEnum.USERID,
    })
    await userEvent.type(
      screen.getByRole('combobox', { name: 'owner' }),
      MOCK_USER_NAME.substring(0, 3),
    )
    await userEvent.click(
      await screen.findByRole('option', {
        name: new RegExp('@' + MOCK_USER_NAME),
      }),
    )
    await waitFor(() =>
      expect(onChange).toHaveBeenLastCalledWith(String(MOCK_USER_ID)),
    )
  })
})
