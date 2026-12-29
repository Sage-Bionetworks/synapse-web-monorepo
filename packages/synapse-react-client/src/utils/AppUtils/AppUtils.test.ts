import Cookies from 'js-cookie'
import {
  ONE_SAGE_REDIRECT_COOKIE_KEY,
  storeRedirectURLForOneSageLoginAndGotoURL,
} from './AppUtils'

const ONE_SAGE_URL = 'https://accounts.synapse.org/?appId=synapse.org'

describe('storeRedirectURLForOneSageLoginAndGotoURL', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    Cookies.remove(ONE_SAGE_REDIRECT_COOKIE_KEY, { path: '/' })
    vi.useRealTimers()
  })

  it('returns the user to the current page by default', () => {
    storeRedirectURLForOneSageLoginAndGotoURL(ONE_SAGE_URL)
    vi.runAllTimers()

    expect(Cookies.get(ONE_SAGE_REDIRECT_COOKIE_KEY)).toBe(window.location.href)
    expect(window.location.assign).toHaveBeenCalledExactlyOnceWith(ONE_SAGE_URL)
  })

  it('returns the user to the given URL', () => {
    const returnUrl = 'https://www.synapse.org/Synapse:syn123'
    storeRedirectURLForOneSageLoginAndGotoURL(ONE_SAGE_URL, returnUrl)
    vi.runAllTimers()

    expect(Cookies.get(ONE_SAGE_REDIRECT_COOKIE_KEY)).toBe(returnUrl)
    expect(window.location.assign).toHaveBeenCalledExactlyOnceWith(ONE_SAGE_URL)
  })
})
