import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { ErrorBoundaryName, logClientError } from '@/utils/functions/clientLog'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ErrorBanner,
  SynapseErrorBoundary,
  YOU_ARE_NOT_AUTHORIZED_MESSAGE,
} from './ErrorBanner'

vi.mock('@/utils/functions/clientLog', async importOriginal => ({
  ...(await importOriginal<typeof import('@/utils/functions/clientLog')>()),
  logClientError: vi.fn(),
}))

describe('ErrorBanner', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(logClientError).mockResolvedValue()
  })

  it('shows a notice, not the not-authorized message, when row results were withheld from an aggregate-only caller', () => {
    const error = new SynapseClientError(
      403,
      'Row results are withheld because the query projects a quasi-identifier column.',
      'https://repo-prod.prod.sagebase.org/repo/v1/entity/syn1/table/query/async/get/1',
      {
        concreteType:
          'org.sagebionetworks.repo.model.table.RowSuppressionErrorResponse',
        reason:
          'Row results are withheld because the query projects a quasi-identifier column.',
        errorCode: 'ROW_SUPPRESSED',
        rowSuppressionReasonCode: 'QID_PROJECTED',
      },
    )

    render(<ErrorBanner error={error} />, { wrapper: createWrapper() })

    expect(screen.getByRole('status')).toHaveTextContent(
      'Individual records are not available',
    )
    expect(
      screen.queryByText(YOU_ARE_NOT_AUTHORIZED_MESSAGE),
    ).not.toBeInTheDocument()
  })

  it('reports a caught rendering error and still shows its fallback', async () => {
    const error = new Error('Component rendering failed')
    const onError = vi.fn()
    function ThrowError(): never {
      throw error
    }

    render(
      <SynapseErrorBoundary onError={onError}>
        <ThrowError />
      </SynapseErrorBoundary>,
      { wrapper: createWrapper() },
    )

    expect(await screen.findByText(error.message)).toBeInTheDocument()
    await waitFor(() => {
      expect(logClientError).toHaveBeenCalledWith(error, {
        'error.boundary': ErrorBoundaryName.SYNAPSE,
      })
    })
    expect(onError).toHaveBeenCalledTimes(1)
  })

  it('shows an aggregate-only notice without reporting the error', async () => {
    const error = new SynapseClientError(
      403,
      'Row results are withheld because the query projects a quasi-identifier column.',
      'https://repo-prod.prod.sagebase.org/repo/v1/entity/syn1/table/query/async/get/1',
      {
        concreteType:
          'org.sagebionetworks.repo.model.table.RowSuppressionErrorResponse',
        reason:
          'Row results are withheld because the query projects a quasi-identifier column.',
        errorCode: 'ROW_SUPPRESSED',
        rowSuppressionReasonCode: 'QID_PROJECTED',
      },
    )
    const onError = vi.fn()
    function ThrowError(): never {
      throw error
    }

    render(
      <SynapseErrorBoundary onError={onError}>
        <ThrowError />
      </SynapseErrorBoundary>,
      { wrapper: createWrapper() },
    )

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Individual records are not available',
    )
    expect(logClientError).not.toHaveBeenCalled()
    expect(onError).toHaveBeenCalledWith(error, expect.anything())
  })
})
