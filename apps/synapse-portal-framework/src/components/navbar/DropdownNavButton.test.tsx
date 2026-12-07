import { useMediaQuery } from '@mui/material'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DropdownNavButton } from './DropdownNavButton'

vi.mock('@mui/material', async importOriginal => ({
  ...(await importOriginal<typeof import('@mui/material')>()),
  useMediaQuery: vi.fn(),
}))

const route = {
  name: 'Explore',
  path: '/Explore',
  children: [
    { name: 'Studies', path: '/Explore/Studies' },
    { name: 'Data', path: '/Explore/Data' },
  ],
}

function renderDropdownNavButton() {
  return render(
    <MemoryRouter>
      <DropdownNavButton route={route} onClickedNavLink={vi.fn()} />
    </MemoryRouter>,
  )
}

describe('DropdownNavButton', () => {
  beforeEach(() => {
    vi.mocked(useMediaQuery).mockReset()
  })

  // MUI v9 MenuItem throws when rendered outside a Menu or MenuList
  it('renders child routes as menu items in the small-viewport accordion', async () => {
    vi.mocked(useMediaQuery).mockReturnValue(true)

    renderDropdownNavButton()
    await userEvent.click(screen.getByRole('button', { name: 'Explore' }))

    expect(screen.getByRole('menu')).toBeInTheDocument()
    expect(screen.getAllByRole('menuitem')).toHaveLength(route.children.length)
    expect(screen.getByRole('link', { name: 'Studies' })).toBeInTheDocument()
  })

  it('renders child routes in a dropdown menu in the large-viewport view', async () => {
    vi.mocked(useMediaQuery).mockReturnValue(false)

    renderDropdownNavButton()
    expect(screen.queryByRole('menuitem')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Explore' }))

    expect(screen.getAllByRole('menuitem')).toHaveLength(route.children.length)
  })

  it('keeps menu items out of the tab order in the small-viewport accordion', async () => {
    vi.mocked(useMediaQuery).mockReturnValue(true)

    renderDropdownNavButton()
    await userEvent.click(screen.getByRole('button', { name: 'Explore' }))

    for (const item of screen.getAllByRole('menuitem')) {
      expect(item).toHaveAttribute('tabindex', '-1')
    }
  })
})
