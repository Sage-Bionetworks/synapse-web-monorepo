const LOCATION_URL_PROPERTIES = [
  'href',
  'protocol',
  'host',
  'hostname',
  'port',
  'pathname',
  'search',
  'hash',
] as const

export type LocationNavigationMethods = Pick<
  Location,
  'assign' | 'replace' | 'reload'
>

/**
 * Returns a stand-in for `window.location` whose navigation methods are the given mocks, so tests can observe
 * navigation that jsdom does not implement. Its URL properties read and write `location`, so they follow
 * `history.pushState` and the like.
 *
 * Takes the mocks rather than creating them so that they come from the caller's own `vitest`.
 */
export function createMockLocation(
  location: Location,
  methods: LocationNavigationMethods,
): Location {
  // jsdom's Location accessors only accept a real Location as `this`, and its methods are unforgeable, so the mock
  // is a plain object that forwards to it.
  const urlProperties = Object.fromEntries(
    LOCATION_URL_PROPERTIES.map(property => [
      property,
      {
        configurable: true,
        enumerable: true,
        get: () => location[property],
        set: (value: string) => {
          location[property] = value
        },
      } satisfies PropertyDescriptor,
    ]),
  )
  return Object.defineProperties(
    {},
    {
      ...urlProperties,
      origin: {
        configurable: true,
        enumerable: true,
        get: () => location.origin,
      },
      ancestorOrigins: {
        configurable: true,
        enumerable: true,
        get: () => location.ancestorOrigins,
      },
      toString: {
        configurable: true,
        value: () => location.toString(),
      },
      assign: { configurable: true, value: methods.assign },
      replace: { configurable: true, value: methods.replace },
      reload: { configurable: true, value: methods.reload },
    },
  ) as Location
}
