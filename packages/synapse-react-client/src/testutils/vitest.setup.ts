// Register jest-dom's matchers on this package's own `expect`. Its `/vitest` entry imports whichever `vitest` copy
// pnpm hoists, which need not be the one running the tests; a second copy re-registers its matchers on the shared chai
// and breaks `rejects.toThrow(message)`.
import * as jestDomMatchers from '@testing-library/jest-dom/matchers'
import { createMockLocation } from 'vite-config/mockLocation'
import './ComponentToBePassedPropsCustomMatcher'
import './muiDatePickerMock'
import { setupIntersectionMocking } from 'react-intersection-observer/test-utils'
import 'whatwg-fetch'
import { TextEncoder, TextDecoder } from 'node:util'

// Some test utility libraries (@testing-library/dom-testing-library, @googlemaps/jest-mocks) expect `jest` to be defined
// globally, and may not directly support Vitest. Luckily, most of these utilities can work with Vitest's `vi` object,
// so for those cases, we can stub `jest` to use `vi`.
vi.stubGlobal('jest', vi)

expect.extend(jestDomMatchers)

if (typeof window !== 'undefined') {
  // JSDOM doesn't support createObjectURL and revokeObjectURL, so we shim them
  // https://github.com/jsdom/jsdom/issues/1721
  window.URL.createObjectURL = vi
    .fn()
    .mockReturnValue('blob:mockBlobUrlConfiguredInTestSetup')
  window.URL.revokeObjectURL = vi.fn()

  // IntersectionObserver polyfill for JSDOM
  setupIntersectionMocking(vi.fn)

  // jsdom implements no `Element.scrollTo` - https://github.com/jsdom/jsdom/issues/1422
  // SynapseForm scrolls its form back to the top when a validation fails.
  if (Element.prototype.scrollTo == null) {
    Element.prototype.scrollTo = () => {}
  }

  const oldWindowLocation = window.location
  const oldWindowOpen = window.open
  /**
   * Mock `window.location` so we can verify interactions in tests
   * See https://www.benmvp.com/blog/mocking-window-location-methods-jest-jsdom/
   */
  beforeAll(() => {
    // @ts-expect-error - TS doesn't allow us to delete location. Not an issue because we're immediately replacing it with the mock
    delete window.location
    // @ts-expect-error - TS 5.8.3 broke reassigning `window.location` - https://github.com/microsoft/TypeScript/issues/61335
    window.location = createMockLocation(oldWindowLocation, {
      assign: vi.fn(),
      replace: vi.fn(),
      reload: vi.fn(),
    })

    // @ts-expect-error - `delete` is not allowed on a required property
    delete window.open
    window.open = vi.fn()
  })
  afterAll(() => {
    // restore `window.location` to the original `jsdom`
    // `Location` object
    // @ts-expect-error - TS 5.8.3 broke reassigning `window.location` - https://github.com/microsoft/TypeScript/issues/61335
    window.location = oldWindowLocation
    window.open = oldWindowOpen
  })
}

// Add TextEncoder & TextDecoder polyfills for react-router - https://github.com/remix-run/react-router/issues/12363
if (!global.TextEncoder) {
  global.TextEncoder = TextEncoder
}

if (!global.TextDecoder) {
  // @ts-expect-error - Type mismatch
  global.TextDecoder = TextDecoder
}
