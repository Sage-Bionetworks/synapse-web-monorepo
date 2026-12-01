import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link } from 'react-router'
import { GwtHostedRoutes } from './GwtHostedRoutes'
import { createPortalRoot, startSWCApp, SWCHistory } from './SWCApp'

const DASHBOARD = '/DataAccessManagement:default'
const dashboardRoutes = [
  { index: true },
  { path: 'Submissions' },
  { path: 'FormTemplates' },
]

function locationOf(path: string) {
  const url = new URL(path, 'http://localhost')
  return `${url.pathname}${url.hash}`
}

function currentLocation() {
  return `${window.location.pathname}${window.location.hash}`
}

function Thrower(): never {
  throw new Error('Widget failed')
}

describe('startSWCApp', () => {
  let isEditing: boolean
  let confirmResult: boolean
  let confirmCalls: number
  let changes: [string, boolean][]
  let history: SWCHistory

  /** What GWT does: navigates without asking, and is not told about it. */
  async function goTo(path: string) {
    act(() => history.push(path))
    await waitFor(() => expect(currentLocation()).toBe(locationOf(path)))
  }

  async function goBack(expectedPath: string) {
    act(() => window.history.back())
    await waitFor(() =>
      expect(currentLocation()).toBe(locationOf(expectedPath)),
    )
  }

  async function goForward(expectedPath: string) {
    act(() => window.history.forward())
    await waitFor(() =>
      expect(currentLocation()).toBe(locationOf(expectedPath)),
    )
  }

  function createContainer() {
    const container = document.createElement('div')
    document.body.appendChild(container)
    return container
  }

  beforeAll(() => {
    window.history.replaceState(null, '', '/Home:0')
    const container = createContainer()
    act(() => {
      history = startSWCApp(container, {
        isEditingStore: {
          subscribe: () => () => {},
          getSnapshot: () => isEditing,
          setIsEditing: value => {
            isEditing = value
          },
        },
        confirmDiscard: () => {
          confirmCalls++
          return confirmResult
        },
      })
    })
    history.listen((path, isNewOwner) => changes.push([path, isNewOwner]))
    // What a GWT page showing the dashboard renders
    act(() =>
      createPortalRoot(createContainer()).render(
        <GwtHostedRoutes basePath={DASHBOARD} routes={dashboardRoutes} />,
      ),
    )
  })

  beforeEach(async () => {
    isEditing = false
    confirmResult = false
    confirmCalls = 0
    await goTo('/Home:0')
    changes = []
  })

  it('does not tell GWT about its own navigation', async () => {
    await goTo('/Synapse:syn1')
    await goTo(`${DASHBOARD}/Submissions`)
    expect(changes).toEqual([])
  })

  it('tells GWT a Back within the dashboard is not a new owner, and a Back out of it is', async () => {
    await goTo('/Synapse:syn1')
    await goTo(`${DASHBOARD}/Submissions`)
    await goTo(`${DASHBOARD}/FormTemplates`)

    await goBack(`${DASHBOARD}/Submissions`)
    await goBack('/Synapse:syn1')

    expect(changes).toEqual([
      [`${DASHBOARD}/Submissions`, false],
      ['/Synapse:syn1', true],
    ])
  })

  it('blocks Back while editing, restores the URL on Cancel, and keeps Forward history', async () => {
    await goTo('/Synapse:syn1')
    await goTo(`${DASHBOARD}/Submissions`)
    await goTo(`${DASHBOARD}/FormTemplates`)
    const lengthBefore = window.history.length
    isEditing = true
    confirmResult = false

    act(() => window.history.back())
    await waitFor(() => expect(confirmCalls).toBe(1))
    await waitFor(() =>
      expect(currentLocation()).toBe(`${DASHBOARD}/FormTemplates`),
    )
    expect(window.history).toHaveLength(lengthBefore)
    expect(changes).toEqual([])

    confirmResult = true
    act(() => window.history.back())
    await waitFor(() => expect(confirmCalls).toBe(2))
    await waitFor(() =>
      expect(currentLocation()).toBe(`${DASHBOARD}/Submissions`),
    )
    expect(isEditing).toBe(false)
    // Forward is still there
    await goForward(`${DASHBOARD}/FormTemplates`)
    expect(window.history).toHaveLength(lengthBefore)
  })

  it('keeps the URL and history when Forward is cancelled while editing', async () => {
    await goTo('/Synapse:syn1')
    await goTo('/Synapse:syn2')
    await goTo('/Synapse:syn3')
    await goBack('/Synapse:syn2')
    changes = []
    const lengthBefore = window.history.length
    isEditing = true
    confirmResult = false

    act(() => window.history.forward())
    await waitFor(() => expect(confirmCalls).toBe(1))
    await waitFor(() => expect(currentLocation()).toBe('/Synapse:syn2'))

    expect(window.history).toHaveLength(lengthBefore)
    expect(changes).toEqual([])
    expect(isEditing).toBe(true)
    // The Back entry is still the page before
    isEditing = false
    await goBack('/Synapse:syn1')
    expect(confirmCalls).toBe(1)
  })

  it('does not block GWT navigation, which already asked', async () => {
    isEditing = true
    await goTo('/Synapse:syn2')
    expect(confirmCalls).toBe(0)
  })

  it('adds a history entry for a fragment, and still reports Back/Forward to that page', async () => {
    await goTo('/Synapse:syn3')
    await goTo('/Synapse:syn4/tables')
    await goTo('/Synapse:syn4/tables#query/abc')
    expect(changes).toEqual([])

    await goBack('/Synapse:syn4/tables')
    await goBack('/Synapse:syn3')
    await goForward('/Synapse:syn4/tables')

    expect(changes).toEqual([
      ['/Synapse:syn3', true],
      ['/Synapse:syn4/tables', true],
    ])
  })

  it('adds no history entry and reports nothing for replace', async () => {
    await goTo('/Synapse:syn1')
    const lengthBefore = window.history.length

    act(() => history.replace('/Synapse:syn2'))
    await waitFor(() => expect(currentLocation()).toBe('/Synapse:syn2'))

    expect(window.history).toHaveLength(lengthBefore)
    expect(changes).toEqual([])
    await goBack('/Home:0')
  })

  describe('with several features mounted', () => {
    const NESTED = `${DASHBOARD}/Nested`
    let nested: ReturnType<typeof createPortalRoot>

    beforeEach(() => {
      nested = createPortalRoot(createContainer())
      act(() =>
        nested.render(
          <GwtHostedRoutes
            basePath={NESTED}
            routes={[{ path: 'a' }, { path: 'b' }]}
          />,
        ),
      )
    })

    afterEach(() => {
      act(() => nested.unmount())
    })

    it('gives a path to the feature with the longest matching base path', async () => {
      await goTo(`${NESTED}/a`)
      await goTo(`${NESTED}/b`)
      await goTo(`${DASHBOARD}/Submissions`)

      await goBack(`${NESTED}/b`)
      await goBack(`${NESTED}/a`)

      expect(changes).toEqual([
        [`${NESTED}/b`, true],
        [`${NESTED}/a`, false],
      ])
    })

    it('leaves a path that only shares a string prefix with a base path to GWT', async () => {
      await goTo(`${DASHBOARD}X`)
      await goTo(`${DASHBOARD}/Submissions`)

      await goBack(`${DASHBOARD}X`)
      await goForward(`${DASHBOARD}/Submissions`)

      expect(changes).toEqual([
        [`${DASHBOARD}X`, true],
        [`${DASHBOARD}/Submissions`, true],
      ])
    })
  })

  it('accepts a base path with a trailing slash, as GWT builds them', async () => {
    const base = '/Synapse:syn123/metadata'
    const feature = createPortalRoot(createContainer())
    act(() =>
      feature.render(
        <GwtHostedRoutes
          basePath={`${base}/`}
          routes={[{ index: true }, { path: 'create' }]}
        />,
      ),
    )
    await goTo(base)
    await goTo(`${base}/create`)
    await goBack(base)
    expect(changes).toEqual([[base, false]])
    act(() => feature.unmount())
  })

  it('treats paths of a feature that unmounted as GWT-owned again', async () => {
    const temporaryBase = '/Temporary:1'
    const feature = createPortalRoot(createContainer())
    act(() =>
      feature.render(
        <GwtHostedRoutes
          basePath={temporaryBase}
          routes={[{ path: 'a' }, { path: 'b' }]}
        />,
      ),
    )
    await goTo(`${temporaryBase}/a`)
    await goTo(`${temporaryBase}/b`)
    await goBack(`${temporaryBase}/a`)
    expect(changes).toEqual([[`${temporaryBase}/a`, false]])

    act(() => feature.unmount())
    changes = []
    await goForward(`${temporaryBase}/b`)
    await goBack(`${temporaryBase}/a`)

    expect(changes).toEqual([
      [`${temporaryBase}/b`, true],
      [`${temporaryBase}/a`, true],
    ])
  })

  it('does not ask about a same-pathname navigation, but asks about leaving, while editing', async () => {
    const user = userEvent.setup()
    await goTo('/Synapse:syn1')
    const links = createPortalRoot(createContainer())
    act(() =>
      links.render(
        <>
          <Link to={{ hash: '#fragment' }}>Jump to fragment</Link>
          <Link to="/Synapse:syn2">Leave page</Link>
        </>,
      ),
    )
    isEditing = true

    await user.click(
      await screen.findByRole('link', { name: 'Jump to fragment' }),
    )
    await waitFor(() => expect(window.location.hash).toBe('#fragment'))
    expect(confirmCalls).toBe(0)

    await user.click(screen.getByRole('link', { name: 'Leave page' }))
    await waitFor(() => expect(confirmCalls).toBe(1))
    expect(window.location.pathname).toBe('/Synapse:syn1')
    act(() => links.unmount())
  })

  it('does not report GWT its own push of a path that needs percent-encoding, but reports Back to it', async () => {
    await goTo('/Synapse:syn1')
    await goTo('/TeamSearch:cancer research')
    expect(changes).toEqual([])
    expect(window.location.pathname).toBe('/TeamSearch:cancer%20research')

    await goTo('/Synapse:syn2')
    await goBack('/TeamSearch:cancer research')

    expect(changes).toEqual([['/TeamSearch:cancer%20research', true]])
  })

  describe('portal error boundary', () => {
    it('renders nothing for a portal that throws, keeps its siblings, and shows it again once rendered with a good element', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const brokenContainer = createContainer()
      const siblingContainer = createContainer()
      const broken = createPortalRoot(brokenContainer)
      const sibling = createPortalRoot(siblingContainer)

      act(() => {
        broken.render(<Thrower />)
        sibling.render(<p>Sibling widget</p>)
      })

      await waitFor(() =>
        expect(siblingContainer).toHaveTextContent('Sibling widget'),
      )
      expect(brokenContainer).toBeEmptyDOMElement()

      act(() => broken.render(<p>Recovered widget</p>))
      await waitFor(() =>
        expect(brokenContainer).toHaveTextContent('Recovered widget'),
      )
      expect(siblingContainer).toHaveTextContent('Sibling widget')
      act(() => {
        broken.unmount()
        sibling.unmount()
      })
    })
  })
})
