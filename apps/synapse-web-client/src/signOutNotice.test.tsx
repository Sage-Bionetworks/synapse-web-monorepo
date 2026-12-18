import { render } from '@testing-library/react'
import { displayToast } from 'synapse-react-client/components/ToastMessage/ToastMessage'
import {
  setSignedOutNotice,
  SIGNED_OUT_TEXT,
  useSignedOutNotice,
} from './signOutNotice'

vi.mock(
  import('synapse-react-client/components/ToastMessage/ToastMessage'),
  async importOriginal => ({
    ...(await importOriginal()),
    displayToast: vi.fn(),
  }),
)

function Page() {
  useSignedOutNotice()
  return null
}

describe('useSignedOutNotice', () => {
  afterEach(() => {
    sessionStorage.clear()
    vi.mocked(displayToast).mockClear()
  })

  it('tells the user they signed out on the next page load only', () => {
    setSignedOutNotice()

    render(<Page />).unmount()
    render(<Page />)

    expect(displayToast).toHaveBeenCalledOnce()
    expect(displayToast).toHaveBeenCalledWith(SIGNED_OUT_TEXT, 'info')
  })

  it('shows nothing on a page load the user did not sign out before', () => {
    render(<Page />)

    expect(displayToast).not.toHaveBeenCalled()
  })
})
