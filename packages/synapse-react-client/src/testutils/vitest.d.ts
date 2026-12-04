/* oxlint-disable @typescript-eslint/no-empty-object-type,@typescript-eslint/no-empty-interface */
import 'vitest'
import type { TestingLibraryMatchers } from '@testing-library/jest-dom/matchers'

interface CustomMatchers<R = unknown> {
  toHaveBeenRendered: () => R
  toHaveBeenRenderedWithProps: (
    props: unknown,
    options?: { testId?: string },
  ) => R
  toHaveBeenLastRenderedWithProps: (props: unknown) => R
}

// jest-dom's own `vitest` types augment the `vitest` copy it resolves, which need not be this package's, so its
// matchers are declared here alongside the custom ones.
declare module 'vitest' {
  interface Matchers<T = any> extends CustomMatchers<T> {}
  interface Assertion<T = any> extends TestingLibraryMatchers<any, T> {}
  interface AsymmetricMatchersContaining extends TestingLibraryMatchers<
    any,
    any
  > {}
}
