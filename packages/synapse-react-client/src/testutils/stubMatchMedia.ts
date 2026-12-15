/**
 * Replaces the global `matchMedia`, which jsdom lacks, with one that matches no media query. The
 * toast container reads the reduced-motion preference through it. Undo it with
 * `vi.unstubAllGlobals()`.
 */
export function stubMatchMedia() {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  )
}
