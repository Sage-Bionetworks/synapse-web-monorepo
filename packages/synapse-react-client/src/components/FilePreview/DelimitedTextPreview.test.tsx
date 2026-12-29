import { getMockFilePreview } from '@/mocks/mockFilePreviews'
import { getFilePreviewHandlers } from '@/mocks/msw/handlers/filePreviewHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { render, screen, within } from '@testing-library/react'
import DelimitedTextPreview from './DelimitedTextPreview'

function renderPreview(text: string, delimiter: ',' | '\t') {
  const { rendererProps, previewFile } = getMockFilePreview(
    'data_preview.txt',
    'text/plain',
    text,
  )
  server.use(
    ...getFilePreviewHandlers(
      getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
      [previewFile],
    ),
  )
  return render(
    <DelimitedTextPreview {...rendererProps} delimiter={delimiter} />,
    { wrapper: createWrapper() },
  )
}

async function getCellTexts() {
  await screen.findByRole('table')
  return screen.getAllByRole('row').map(row =>
    within(row)
      .getAllByRole('cell')
      .map(cell => cell.textContent),
  )
}

describe('DelimitedTextPreview', () => {
  it('shows comma-separated values as a table, with quoted cells parsed', async () => {
    renderPreview('name,notes\nalpha,"one, two"\nbeta,three\n', ',')
    expect(await getCellTexts()).toEqual([
      ['name', 'notes'],
      ['alpha', 'one, two'],
      ['beta', 'three'],
    ])
  })

  it('shows tab-separated values as a table', async () => {
    renderPreview('a\tb,c\n1\t2', '\t')
    expect(await getCellTexts()).toEqual([
      ['a', 'b,c'],
      ['1', '2'],
    ])
  })

  it('shows the first row like the others, since it may not be a header', async () => {
    renderPreview('h1,h2\nv1,v2', ',')
    await screen.findByRole('table')
    expect(screen.queryAllByRole('columnheader')).toHaveLength(0)
  })
})
