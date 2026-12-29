import { mockFileHandle } from '@/mocks/mock_file_handle'
import { server } from '@/mocks/msw/server'
import { FileHandle } from '@sage-bionetworks/synapse-types'
import { screen, waitFor } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import AttachmentWidgetDialog from './AttachmentWidgetDialog'
import { UNABLE_TO_INSERT_ATTACHMENT_MESSAGE } from './WikiAttachmentChooser'
import {
  getWikiAttachmentHandlesHandler,
  renderWikiWidgetDialog,
} from './wikiWidgetDialogTestUtils'

const report: FileHandle = {
  ...mockFileHandle,
  id: '111',
  fileName: 'report.pdf',
}
const data: FileHandle = { ...mockFileHandle, id: '222', fileName: 'data.csv' }
const dataOlderVersion: FileHandle = { ...data, id: '223' }

const renderDialog = (props?: Partial<WikiWidgetDialogProps>) =>
  renderWikiWidgetDialog(AttachmentWidgetDialog, props)

async function uploadFile(user: UserEvent) {
  await user.upload(
    screen.getByLabelText('Browse...'),
    new File(['a,b'], 'results.csv', { type: 'text/csv' }),
  )
  expect(
    await screen.findByText("Uploaded 'results.csv' successfully"),
  ).toBeInTheDocument()
}

describe('AttachmentWidgetDialog', () => {
  it('writes the first attachment, which is selected by default', async () => {
    server.use(getWikiAttachmentHandlesHandler([report, data]))
    const { onApply, user } = renderDialog()
    expect(screen.getByRole('dialog', { name: 'Attachment' })).toBeVisible()
    await waitFor(() =>
      expect(screen.getByRole('radio', { name: 'report.pdf' })).toBeChecked(),
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${previewattachment?fileName=report%2Epdf}',
      { added: [], removed: [] },
    )
  })

  it('writes the attachment the user picks', async () => {
    server.use(getWikiAttachmentHandlesHandler([report, data]))
    const { onApply, user } = renderDialog()
    await user.click(await screen.findByRole('radio', { name: 'data.csv' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${previewattachment?fileName=data%2Ecsv}',
      { added: [], removed: [] },
    )
  })

  it('reports every file handle of a removed attachment', async () => {
    server.use(
      getWikiAttachmentHandlesHandler([report, data, dataOlderVersion]),
    )
    const { onApply, user } = renderDialog()
    await user.click(
      await screen.findByRole('button', { name: 'Remove data.csv' }),
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${previewattachment?fileName=report%2Epdf}',
      { added: [], removed: ['222', '223'] },
    )
  })

  it('writes the next attachment after the one selected by default is removed', async () => {
    server.use(getWikiAttachmentHandlesHandler([report, data]))
    const { onApply, user } = renderDialog()
    await user.click(
      await screen.findByRole('button', { name: 'Remove report.pdf' }),
    )
    await waitFor(() =>
      expect(screen.getByRole('radio', { name: 'data.csv' })).toBeChecked(),
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${previewattachment?fileName=data%2Ecsv}',
      { added: [], removed: [report.id] },
    )
  })

  it('writes an uploaded file, reports it added and drops removals', async () => {
    server.use(getWikiAttachmentHandlesHandler([report, data]))
    const { onApply, user } = renderDialog()
    await user.click(
      await screen.findByRole('button', { name: 'Remove report.pdf' }),
    )
    await uploadFile(user)
    expect(
      screen.queryByRole('radio', { name: 'data.csv' }),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledOnce()
    const [markup, attachments] = onApply.mock.calls[0]
    expect(markup).toBe('${previewattachment?fileName=results%2Ecsv}')
    expect(attachments?.added).toEqual([expect.stringMatching(/^\d+$/)])
    expect(attachments?.removed).toEqual([])
  })

  it('keeps unknown params of an edited widget and selects the first attachment', async () => {
    server.use(getWikiAttachmentHandlesHandler([report, data]))
    const { onApply, user } = renderDialog({
      initialParams: { fileName: 'data.csv', legacy: 'x' },
    })
    await waitFor(() =>
      expect(screen.getByRole('radio', { name: 'report.pdf' })).toBeChecked(),
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${previewattachment?fileName=report%2Epdf&legacy=x}',
      { added: [], removed: [] },
    )
  })

  it('does not save without an attachment', async () => {
    server.use(getWikiAttachmentHandlesHandler([]))
    const { onApply, user } = renderDialog()
    expect(await screen.findByText('No attachments.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(
      screen.getByText(UNABLE_TO_INSERT_ATTACHMENT_MESSAGE),
    ).toBeInTheDocument()
    expect(onApply).not.toHaveBeenCalled()
  })

  it('does not save after the only attachment is removed', async () => {
    server.use(getWikiAttachmentHandlesHandler([report]))
    const { onApply, user } = renderDialog()
    await user.click(
      await screen.findByRole('button', { name: 'Remove report.pdf' }),
    )
    expect(
      screen.queryByRole('radio', { name: 'report.pdf' }),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(
      screen.getByText(UNABLE_TO_INSERT_ATTACHMENT_MESSAGE),
    ).toBeInTheDocument()
    expect(onApply).not.toHaveBeenCalled()
  })

  it('cancels', async () => {
    server.use(getWikiAttachmentHandlesHandler([report]))
    const { onApply, onCancel, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalledOnce()
    expect(onApply).not.toHaveBeenCalled()
  })
})
