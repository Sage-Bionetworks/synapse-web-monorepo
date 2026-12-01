import { createTestRouter } from '@/testutils/RouterTestUtils'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  createIsEditingStore,
  useGlobalIsEditingContext,
} from '@/utils/context/GlobalIsEditingContext'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, RouterProvider } from 'react-router'
import { DISCARD_CHANGES_MESSAGE } from './UnsavedChangesBlocker'

function Editor() {
  const { setIsEditing } = useGlobalIsEditingContext()
  return (
    <div>
      <h2>Editor page</h2>
      <button onClick={() => setIsEditing(true)}>Start editing</button>
      <Link to="/other">Go other</Link>
      <Link to="/?tab=2">Same page</Link>
    </div>
  )
}

const routes = [
  { index: true, element: <Editor /> },
  { path: 'other', element: <h2>Other page</h2> },
]

function renderEditor() {
  const isEditingStore = createIsEditingStore()
  const router = createTestRouter(routes)
  render(<RouterProvider router={router} />, {
    wrapper: createWrapper(undefined, isEditingStore),
  })
  return { router, isEditingStore }
}

async function startEditing() {
  await userEvent.click(
    await screen.findByRole('button', { name: 'Start editing' }),
  )
}

describe('UnsavedChangesBlocker', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('asks before leaving a page with unsaved changes, and stays when the user cancels', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const { router, isEditingStore } = renderEditor()
    await startEditing()
    await userEvent.click(screen.getByRole('link', { name: 'Go other' }))
    expect(confirm).toHaveBeenCalledWith(DISCARD_CHANGES_MESSAGE)
    expect(screen.getByText('Editor page')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
    expect(isEditingStore.getSnapshot()).toBe(true)
  })

  it('leaves and clears the editing state when the user discards', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const { isEditingStore } = renderEditor()
    await startEditing()
    await userEvent.click(screen.getByRole('link', { name: 'Go other' }))
    expect(await screen.findByText('Other page')).toBeInTheDocument()
    expect(isEditingStore.getSnapshot()).toBe(false)
  })

  it('does not ask when nothing is being edited', async () => {
    const confirm = vi.spyOn(window, 'confirm')
    renderEditor()
    await userEvent.click(await screen.findByRole('link', { name: 'Go other' }))
    expect(await screen.findByText('Other page')).toBeInTheDocument()
    expect(confirm).not.toHaveBeenCalled()
  })

  it('does not ask when only the search changes', async () => {
    const confirm = vi.spyOn(window, 'confirm')
    const { router } = renderEditor()
    await startEditing()
    await userEvent.click(screen.getByRole('link', { name: 'Same page' }))
    expect(router.state.location.search).toBe('?tab=2')
    expect(confirm).not.toHaveBeenCalled()
  })
})
