import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { createRoutesStub, Link, Outlet } from 'react-router'
import { createSynapseWrapper } from './testing/createSynapseWrapper'
import { useGlobalIsEditingContext } from 'synapse-react-client/utils/context/GlobalIsEditingContext'
import {
  NAVIGATE_AWAY_CONFIRMATION,
  useUnsavedChangesPrompt,
} from './useUnsavedChangesPrompt'

function Host() {
  useUnsavedChangesPrompt()
  return <Outlet />
}

function Editor() {
  const { setIsEditing } = useGlobalIsEditingContext()
  useEffect(() => setIsEditing(true), [setIsEditing])
  return (
    <>
      <h1>Editor</h1>
      <Link to="/elsewhere">Leave</Link>
    </>
  )
}

const AppRoutes = createRoutesStub([
  {
    Component: Host,
    children: [
      { path: '/editor', Component: Editor },
      { path: '/elsewhere', Component: () => <h1>Elsewhere</h1> },
    ],
  },
])

function renderEditor() {
  render(<AppRoutes initialEntries={['/editor']} />, {
    wrapper: createSynapseWrapper(),
  })
}

describe('useUnsavedChangesPrompt', () => {
  it('stays on a page with unsaved changes when the user cancels leaving', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    renderEditor()

    await userEvent.click(await screen.findByRole('link', { name: 'Leave' }))

    expect(confirm).toHaveBeenCalledWith(NAVIGATE_AWAY_CONFIRMATION)
    expect(screen.getByRole('heading', { name: 'Editor' })).toBeVisible()
  })

  it('leaves a page with unsaved changes when the user confirms', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderEditor()

    await userEvent.click(await screen.findByRole('link', { name: 'Leave' }))

    expect(
      await screen.findByRole('heading', { name: 'Elsewhere' }),
    ).toBeVisible()
  })

  it('asks the browser to prompt before the site is closed or reloaded', async () => {
    renderEditor()
    await screen.findByRole('heading', { name: 'Editor' })

    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(true)
  })
})
