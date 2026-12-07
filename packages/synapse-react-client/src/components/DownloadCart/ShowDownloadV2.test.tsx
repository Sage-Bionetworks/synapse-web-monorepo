import SynapseClient from '@/synapse-client'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { ErrorBoundaryName, logClientError } from '@/utils/functions/clientLog'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ShowDownloadV2 } from './ShowDownloadV2'

vi.mock('@/utils/functions/clientLog', async importOriginal => ({
  ...(await importOriginal<typeof import('@/utils/functions/clientLog')>()),
  logClientError: vi.fn(),
}))

describe('ShowDownloadV2', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(logClientError).mockResolvedValue()
  })

  it('hides the download list link and reports the error when the statistics request fails', async () => {
    const error = new SynapseClientError(
      500,
      'Internal server error',
      '/download/list/query/async/start',
    )
    vi.spyOn(SynapseClient, 'getDownloadListStatistics').mockRejectedValue(
      error,
    )

    render(<ShowDownloadV2 to="/DownloadCart" />, { wrapper: createWrapper() })

    await waitFor(() =>
      expect(logClientError).toHaveBeenCalledWith(error, {
        'error.boundary': ErrorBoundaryName.SHOW_DOWNLOAD,
      }),
    )
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('does not report a 401 from an expired sign-in', async () => {
    const statisticsSpy = vi
      .spyOn(SynapseClient, 'getDownloadListStatistics')
      .mockRejectedValue(
        new SynapseClientError(
          401,
          'Unauthorized',
          '/download/list/query/async/start',
        ),
      )

    render(<ShowDownloadV2 to="/DownloadCart" />, { wrapper: createWrapper() })

    await waitFor(() => expect(statisticsSpy).toHaveBeenCalled())
    await waitFor(() =>
      expect(screen.queryByRole('link')).not.toBeInTheDocument(),
    )
    expect(logClientError).not.toHaveBeenCalled()
  })
})
