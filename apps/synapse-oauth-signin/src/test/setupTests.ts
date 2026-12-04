import { server } from '@/mocks/server'
import { cleanup } from '@testing-library/react'
import fetch from 'isomorphic-fetch' // polyfill for fetch
import { afterAll, afterEach, beforeAll, vi } from 'vitest'
import { createMockLocation } from 'vite-config/mockLocation'

declare const global: any
// Need to add this line
global.fetch = fetch

// Line below is used because plotly has a dependency on mapbox-gl
// which requires a browser env and doesn't provide support for headless
// js testing, so we shim the function below.
// View - https://github.com/mapbox/mapbox-gl-js/issues/3436
window.URL.createObjectURL = function () {
  return ''
}

// Establish API mocking before all tests.
beforeAll(() => server.listen())
// Reset any request handlers that we may add during the tests, so they don't affect other tests.
afterEach(() => server.resetHandlers())
// Clean up after the tests are finished.
afterAll(() => server.close())

// Clean up after each test case (e.g. clearing jsdom)
afterEach(() => {
  cleanup()
})

// Mock window.location
// https://www.benmvp.com/blog/mocking-window-location-methods-jest-jsdom/
const oldWindowLocation = window.location
vi.stubGlobal(
  'location',
  createMockLocation(oldWindowLocation, {
    assign: vi.fn(),
    replace: vi.fn(),
    reload: vi.fn(),
  }),
)
