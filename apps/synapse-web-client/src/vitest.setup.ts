import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { setupIntersectionMocking } from 'react-intersection-observer/test-utils'

// jsdom has no IntersectionObserver, which synapse-react-client's pages use to load content as it scrolls into view
setupIntersectionMocking(vi.fn)

afterEach(() => {
  cleanup()
})
