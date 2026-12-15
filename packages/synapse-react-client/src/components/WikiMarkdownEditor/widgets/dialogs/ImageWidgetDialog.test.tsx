import { mockFileHandle } from '@/mocks/mock_file_handle'
import { server } from '@/mocks/msw/server'
import { FileHandle } from '@sage-bionetworks/synapse-types'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import userEvent from '@testing-library/user-event'
import { INVALID_IMAGE_FILE_TYPE_MESSAGE } from '../../attachments/wikiAttachmentFileValidation'
import ImageLinkWidgetDialog from './ImageLinkWidgetDialog'
import ImageWidgetDialog from './ImageWidgetDialog'
import {
  INVALID_IMAGE_ALT_TEXT_MESSAGE,
  INVALID_IMAGE_SYNAPSE_ID_MESSAGE,
  INVALID_IMAGE_URL_MESSAGE,
} from './ImageWidgetForm'
import { UNABLE_TO_INSERT_ATTACHMENT_MESSAGE } from './WikiAttachmentChooser'
import {
  FAKE_FINDER_CONFIRM_BUTTON_NAME,
  fakeEntityFinder,
  getWikiAttachmentHandlesHandler,
  renderWikiWidgetDialog,
} from './wikiWidgetDialogTestUtils'

vi.mock(import('./WikiWidgetEntityFinder'), async importOriginal => ({
  ...(await importOriginal()),
  WikiWidgetEntityFinder: (await import('./wikiWidgetDialogTestUtils'))
    .FakeWikiWidgetEntityFinder,
}))

const joy: FileHandle = { ...mockFileHandle, id: '111', fileName: 'joy.svg' }
const chart: FileHandle = {
  ...mockFileHandle,
  id: '222',
  fileName: 'chart.png',
}

const renderDialog = (props?: Partial<WikiWidgetDialogProps>) =>
  renderWikiWidgetDialog(ImageWidgetDialog, props)

function setScale(scale: number) {
  fireEvent.change(screen.getByRole('slider', { name: 'Scale (%)' }), {
    target: { value: scale },
  })
}

describe('ImageWidgetDialog', () => {
  beforeEach(() => {
    fakeEntityFinder.reset()
  })

  describe('Wiki File', () => {
    it('writes the first attachment with the default params', async () => {
      server.use(getWikiAttachmentHandlesHandler([joy, chart]))
      const { onApply, user } = renderDialog()
      expect(screen.getByRole('dialog', { name: 'Image' })).toBeVisible()
      expect(screen.getByRole('tab', { name: 'Wiki File' })).toHaveAttribute(
        'aria-selected',
        'true',
      )
      await waitFor(() =>
        expect(screen.getByRole('radio', { name: 'joy.svg' })).toBeChecked(),
      )
      expect(screen.getByRole('slider', { name: 'Scale (%)' })).toHaveValue(
        '100',
      )
      expect(screen.getByRole('button', { name: 'None' })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(onApply).toHaveBeenCalledWith(
        '${image?fileName=joy%2Esvg&align=None&scale=100&responsive=true&altText=}',
        { added: [], removed: [] },
      )
    })

    it('writes the chosen attachment, alt text, scale and alignment', async () => {
      server.use(getWikiAttachmentHandlesHandler([joy, chart]))
      const { onApply, user } = renderDialog()
      await user.click(await screen.findByRole('radio', { name: 'chart.png' }))
      await user.type(screen.getByLabelText('Alternate text'), 'A chart')
      setScale(40)
      await user.click(screen.getByRole('button', { name: 'Center' }))
      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(onApply).toHaveBeenCalledWith(
        '${image?fileName=chart%2Epng&align=Center&scale=40&responsive=true&altText=A chart}',
        { added: [], removed: [] },
      )
    })

    it('edits an attachment image, pre-filling the fields and dropping unknown params', async () => {
      server.use(getWikiAttachmentHandlesHandler([joy, chart]))
      const { onApply, user } = renderDialog({
        initialParams: {
          fileName: 'chart.png',
          align: 'Right',
          scale: '25',
          altText: 'Old',
          legacy: 'x',
        },
      })
      expect(
        await screen.findByRole('radio', { name: 'chart.png' }),
      ).toBeChecked()
      expect(screen.getByLabelText('Alternate text')).toHaveValue('Old')
      expect(screen.getByRole('slider', { name: 'Scale (%)' })).toHaveValue(
        '25',
      )
      expect(screen.getByRole('button', { name: 'Right' })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(onApply).toHaveBeenCalledWith(
        '${image?fileName=chart%2Epng&align=Right&scale=25&responsive=true&altText=Old}',
        { added: [], removed: [] },
      )
    })

    it('writes an uploaded image and reports it added, along with removed attachments', async () => {
      server.use(getWikiAttachmentHandlesHandler([joy, chart]))
      const { onApply, user } = renderDialog()
      await user.click(
        await screen.findByRole('button', { name: 'Remove joy.svg' }),
      )
      await user.upload(
        screen.getByLabelText('Upload'),
        new File(['png'], 'figure.png', { type: 'image/png' }),
      )
      expect(
        await screen.findByText("Uploaded 'figure.png' successfully"),
      ).toBeInTheDocument()
      expect(
        screen.queryByRole('radio', { name: 'chart.png' }),
      ).not.toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(onApply).toHaveBeenCalledOnce()
      const [markup, attachments] = onApply.mock.calls[0]
      expect(markup).toBe(
        '${image?fileName=figure%2Epng&align=None&scale=100&responsive=true&altText=}',
      )
      expect(attachments).toEqual({
        added: [expect.stringMatching(/^\d+$/)],
        removed: ['111'],
      })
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

    it('rejects an upload that is not an image, keeping the attachment chosen', async () => {
      server.use(getWikiAttachmentHandlesHandler([joy]))
      const { onApply } = renderDialog()
      // The input's `accept` would stop the browser offering the file; the dialog must still refuse it.
      const user = userEvent.setup({ applyAccept: false })
      expect(
        await screen.findByRole('radio', { name: 'joy.svg' }),
      ).toBeChecked()
      await user.upload(
        screen.getByLabelText('Upload'),
        new File(['%PDF'], 'paper.pdf', { type: 'application/pdf' }),
      )
      expect(
        await screen.findByText(INVALID_IMAGE_FILE_TYPE_MESSAGE),
      ).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(onApply).toHaveBeenCalledWith(
        '${image?fileName=joy%2Esvg&align=None&scale=100&responsive=true&altText=}',
        { added: [], removed: [] },
      )
    })

    it.each([
      ['500', '100'],
      ['0', '1'],
      ['abc', '100'],
    ])('reads a scale of %s as %s', async (scale, expectedScale) => {
      server.use(getWikiAttachmentHandlesHandler([joy]))
      const { onApply, user } = renderDialog({
        initialParams: { fileName: 'joy.svg', scale },
      })
      expect(
        await screen.findByRole('radio', { name: 'joy.svg' }),
      ).toBeChecked()
      expect(screen.getByRole('slider', { name: 'Scale (%)' })).toHaveValue(
        expectedScale,
      )
      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(onApply.mock.calls[0][0]).toContain(`&scale=${expectedScale}&`)
    })

    it('keeps an alignment the buttons do not offer', async () => {
      server.use(getWikiAttachmentHandlesHandler([joy]))
      const { onApply, user } = renderDialog({
        initialParams: { fileName: 'joy.svg', align: 'middle' },
      })
      expect(
        await screen.findByRole('radio', { name: 'joy.svg' }),
      ).toBeChecked()
      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(onApply.mock.calls[0][0]).toContain('&align=middle&')
    })
  })

  describe('From the Web', () => {
    it('writes markdown and still reports removed attachments', async () => {
      server.use(getWikiAttachmentHandlesHandler([joy]))
      const { onApply, user } = renderDialog()
      await user.click(
        await screen.findByRole('button', { name: 'Remove joy.svg' }),
      )
      await user.click(screen.getByRole('tab', { name: 'From the Web' }))
      await user.type(
        screen.getByLabelText('Image URL'),
        'https://example.com/a.png',
      )
      await user.type(screen.getByLabelText('Alternate text'), 'An image')
      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(onApply).toHaveBeenCalledWith(
        '![An image](https://example.com/a.png)',
        { added: [], removed: ['111'] },
      )
    })

    it('requires a valid URL and alternate text', async () => {
      server.use(getWikiAttachmentHandlesHandler([]))
      const { onApply, user } = renderDialog()
      await user.click(screen.getByRole('tab', { name: 'From the Web' }))
      await user.type(screen.getByLabelText('Image URL'), 'example.com')
      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(screen.getByText(INVALID_IMAGE_URL_MESSAGE)).toBeInTheDocument()
      await user.clear(screen.getByLabelText('Image URL'))
      await user.type(screen.getByLabelText('Image URL'), '/a.png')
      await user.type(screen.getByLabelText('Alternate text'), '  ')
      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(
        screen.getByText(INVALID_IMAGE_ALT_TEXT_MESSAGE),
      ).toBeInTheDocument()
      expect(onApply).not.toHaveBeenCalled()
    })
  })

  describe('From Synapse File', () => {
    it('writes the found file and version', async () => {
      server.use(getWikiAttachmentHandlesHandler([joy]))
      fakeEntityFinder.selection = [
        { targetId: 'syn9', targetVersionNumber: 3 },
      ]
      const { onApply, user } = renderDialog()
      await user.click(screen.getByRole('tab', { name: 'From Synapse File' }))
      await user.click(screen.getByRole('button', { name: 'Find Image File' }))
      await user.click(
        within(
          screen.getByRole('dialog', { name: 'Find Image File' }),
        ).getByRole('button', { name: FAKE_FINDER_CONFIRM_BUTTON_NAME }),
      )
      expect(screen.getByLabelText('Image file entity')).toHaveValue(
        'syn9/version/3',
      )
      await user.click(screen.getByRole('button', { name: 'Left' }))
      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(onApply).toHaveBeenCalledWith(
        '${image?synapseId=syn9&version=3&align=Left&scale=100&responsive=true&altText=}',
        { added: [], removed: [] },
      )
    })

    it('edits a Synapse image without offering wiki files, dropping unknown params', async () => {
      server.use(getWikiAttachmentHandlesHandler([joy]))
      const { onApply, user } = renderDialog({
        initialParams: {
          synapseId: 'syn9',
          version: '2',
          scale: '50',
          altText: 'Logo',
          legacy: 'x',
        },
      })
      expect(
        screen.queryByRole('tab', { name: 'Wiki File' }),
      ).not.toBeInTheDocument()
      expect(
        screen.getByRole('tab', { name: 'From Synapse File' }),
      ).toHaveAttribute('aria-selected', 'true')
      expect(screen.getByLabelText('Image file entity')).toHaveValue(
        'syn9/version/2',
      )
      expect(screen.getByLabelText('Alternate text')).toHaveValue('Logo')
      await user.clear(screen.getByLabelText('Image file entity'))
      await user.type(screen.getByLabelText('Image file entity'), 'syn10')
      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(onApply).toHaveBeenCalledWith(
        '${image?synapseId=syn10&align=None&scale=50&responsive=true&altText=Logo}',
        { added: [], removed: [] },
      )
    })

    it('requires a Synapse ID', async () => {
      server.use(getWikiAttachmentHandlesHandler([]))
      const { onApply, user } = renderDialog()
      await user.click(screen.getByRole('tab', { name: 'From Synapse File' }))
      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(
        screen.getByText(INVALID_IMAGE_SYNAPSE_ID_MESSAGE),
      ).toBeInTheDocument()
      expect(onApply).not.toHaveBeenCalled()
    })

    it.each(['.', '/version/'])(
      'refuses %s, which names no Synapse ID',
      async text => {
        server.use(getWikiAttachmentHandlesHandler([]))
        const { onApply, user } = renderDialog()
        await user.click(screen.getByRole('tab', { name: 'From Synapse File' }))
        await user.type(screen.getByLabelText('Image file entity'), text)
        await user.click(screen.getByRole('button', { name: 'Save' }))
        expect(
          screen.getByText(INVALID_IMAGE_SYNAPSE_ID_MESSAGE),
        ).toBeInTheDocument()
        expect(onApply).not.toHaveBeenCalled()
      },
    )

    it('drops a stored version that is not a number', async () => {
      server.use(getWikiAttachmentHandlesHandler([]))
      const { onApply, user } = renderDialog({
        initialParams: { synapseId: 'syn9', version: 'latest' },
      })
      expect(screen.getByLabelText('Image file entity')).toHaveValue('syn9')
      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(onApply).toHaveBeenCalledWith(
        '${image?synapseId=syn9&align=None&scale=100&responsive=true&altText=}',
        { added: [], removed: [] },
      )
    })
  })

  it('cancels', async () => {
    server.use(getWikiAttachmentHandlesHandler([]))
    const { onApply, onCancel, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalledOnce()
    expect(onApply).not.toHaveBeenCalled()
  })
})

describe('ImageLinkWidgetDialog', () => {
  it('opens on From the Web without wiki files, and reports no attachments', async () => {
    const { onApply, user } = renderWikiWidgetDialog(ImageLinkWidgetDialog)
    expect(screen.getByRole('dialog', { name: 'Image Link' })).toBeVisible()
    expect(
      screen.queryByRole('tab', { name: 'Wiki File' }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'From the Web' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await user.type(screen.getByLabelText('Image URL'), '/a.png')
    await user.type(screen.getByLabelText('Alternate text'), 'A')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith('![A](/a.png)')
  })

  it('writes an imageLink widget for a Synapse file', async () => {
    const { onApply, user } = renderWikiWidgetDialog(ImageLinkWidgetDialog, {
      initialParams: { synapseId: 'syn9', align: 'Center' },
    })
    expect(
      screen.getByRole('tab', { name: 'From Synapse File' }),
    ).toHaveAttribute('aria-selected', 'true')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${imageLink?synapseId=syn9&align=Center&scale=100&responsive=true&altText=}',
    )
  })
})
