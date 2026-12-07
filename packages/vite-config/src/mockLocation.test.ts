// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { createMockLocation } from './mockLocation'

describe('createMockLocation', () => {
  const createMethods = () => ({
    assign: vi.fn(),
    replace: vi.fn(),
    reload: vi.fn(),
  })

  it('reads the URL from the location it wraps, including history changes', () => {
    const mockLocation = createMockLocation(window.location, createMethods())

    window.history.replaceState(null, '', '/some/path?query=1#section')

    expect(mockLocation.pathname).toBe('/some/path')
    expect(mockLocation.search).toBe('?query=1')
    expect(mockLocation.hash).toBe('#section')
    expect(mockLocation.href).toBe(window.location.href)
    expect(mockLocation.origin).toBe(window.location.origin)
    expect(mockLocation.hostname).toBe(window.location.hostname)
    expect(String(mockLocation)).toBe(window.location.href)
  })

  it('writes URL properties through to the location it wraps', () => {
    const mockLocation = createMockLocation(window.location, createMethods())

    mockLocation.hash = '#other'

    expect(window.location.hash).toBe('#other')
  })

  it('calls the given mocks instead of navigating', () => {
    const methods = createMethods()
    const mockLocation = createMockLocation(window.location, methods)

    mockLocation.assign('https://example.com/a')
    mockLocation.replace('https://example.com/b')
    mockLocation.reload()

    expect(methods.assign).toHaveBeenCalledWith('https://example.com/a')
    expect(methods.replace).toHaveBeenCalledWith('https://example.com/b')
    expect(methods.reload).toHaveBeenCalledOnce()
  })
})
