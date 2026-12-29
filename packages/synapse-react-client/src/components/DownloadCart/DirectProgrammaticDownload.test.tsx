import { getFileProgrammaticDownloadCode } from '@/components/ProgrammaticInstructionsModal/programmaticDownloadCode'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import DirectProgrammaticDownload from './DirectProgrammaticDownload'

describe('DirectProgrammaticDownload', () => {
  it('shows the command line code for the given version', async () => {
    const user = userEvent.setup()
    render(<DirectProgrammaticDownload entityId="syn123" version={4} />)

    await user.click(screen.getByRole('button'))

    expect(
      await screen.findByRole('dialog', { name: 'Download Programmatically' }),
    ).toHaveTextContent(getFileProgrammaticDownloadCode('syn123', 4).cliCode)
  })
})
