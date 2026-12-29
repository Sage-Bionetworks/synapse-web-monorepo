import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
  STACK_MAP,
} from '@/utils/functions/getEndpoint'
import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import TwoFactorAuthEnabledRequirement from './TwoFactorAuthEnabledRequirement'

describe('TwoFactorAuthEnabledRequirement', () => {
  afterEach(() => {
    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = undefined
  })

  it('links to 2FA enrollment on the stack the app chose, even if it chose after this module loaded', async () => {
    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = STACK_MAP.staging
    server.use(
      http.get(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/auth/v1/2fa`,
        () => HttpResponse.json({ status: 'DISABLED' }),
      ),
    )

    render(<TwoFactorAuthEnabledRequirement />, { wrapper: createWrapper() })

    expect(
      await screen.findByRole('link', { name: /Activate 2FA/ }),
    ).toHaveAttribute('href', `${STACK_MAP.staging.PORTAL}TwoFactorAuth:Enroll`)
  })
})
