import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { createRoutesStub, Link, useNavigate } from 'react-router'
import 'synapse-react-client/mocks/msw/server'
import {
  NAVIGATE_AWAY_CONFIRMATION_MESSAGE,
  useGlobalIsEditingContext,
} from 'synapse-react-client/utils/context/GlobalIsEditingContext'
import Root, { loader as rootLoader } from './root'

function Editor() {
  const { setIsEditing } = useGlobalIsEditingContext()
  const navigate = useNavigate()
  useEffect(() => setIsEditing(true), [setIsEditing])
  return (
    <>
      <h1>Editor</h1>
      <button onClick={() => setIsEditing(false)}>Save</button>
      <button
        onClick={() => {
          // An editor that saves clears its unsaved changes and moves on in the same event
          setIsEditing(false)
          void navigate('/elsewhere')
        }}
      >
        Save and close
      </button>
      <Link to="/elsewhere">Leave</Link>
    </>
  )
}

function Viewer() {
  return (
    <>
      <h1>Viewer</h1>
      <Link to="/elsewhere">Leave</Link>
    </>
  )
}

// The app's own root, so the prompt runs with the editing state the app provides
const App = createRoutesStub([
  {
    Component: Root,
    loader: rootLoader,
    children: [
      { path: '/editor', Component: Editor },
      { path: '/viewer', Component: Viewer },
      { path: '/elsewhere', Component: () => <h1>Elsewhere</h1> },
    ],
  },
])

function dispatchBeforeUnload(): Event {
  const event = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(event)
  return event
}

describe('asking before leaving unsaved changes', () => {
  it('stays on a page with unsaved changes when the user cancels leaving', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<App initialEntries={['/editor']} />)

    await userEvent.click(await screen.findByRole('link', { name: 'Leave' }))

    expect(confirm).toHaveBeenCalledWith(NAVIGATE_AWAY_CONFIRMATION_MESSAGE)
    expect(screen.getByRole('heading', { name: 'Editor' })).toBeVisible()
  })

  it('leaves a page with unsaved changes when the user confirms', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<App initialEntries={['/editor']} />)

    await userEvent.click(await screen.findByRole('link', { name: 'Leave' }))

    expect(
      await screen.findByRole('heading', { name: 'Elsewhere' }),
    ).toBeVisible()
  })

  it('leaves a page without unsaved changes without asking', async () => {
    const confirm = vi.spyOn(window, 'confirm')
    render(<App initialEntries={['/viewer']} />)

    await userEvent.click(await screen.findByRole('link', { name: 'Leave' }))

    expect(
      await screen.findByRole('heading', { name: 'Elsewhere' }),
    ).toBeVisible()
    expect(confirm).not.toHaveBeenCalled()
  })

  it('leaves without asking when the page saves and navigates away in the same event', async () => {
    const confirm = vi.spyOn(window, 'confirm')
    render(<App initialEntries={['/editor']} />)

    await userEvent.click(
      await screen.findByRole('button', { name: 'Save and close' }),
    )

    expect(
      await screen.findByRole('heading', { name: 'Elsewhere' }),
    ).toBeVisible()
    expect(confirm).not.toHaveBeenCalled()
  })

  it('asks the browser to prompt before the site is closed or reloaded with unsaved changes, and stops once they are saved', async () => {
    render(<App initialEntries={['/editor']} />)
    await screen.findByRole('heading', { name: 'Editor' })

    // The editor reports its changes in an effect after it renders
    await waitFor(() =>
      expect(dispatchBeforeUnload().defaultPrevented).toBe(true),
    )

    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(dispatchBeforeUnload().defaultPrevented).toBe(false)
  })
})
