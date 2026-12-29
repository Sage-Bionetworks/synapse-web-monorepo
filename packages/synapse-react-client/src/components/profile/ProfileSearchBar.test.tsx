import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import ProfileSearchBar from './ProfileSearchBar'

const onSearch = vi.fn<(value: string) => void>()

function ControlledSearchBar() {
  const [value, setValue] = useState('')
  return (
    <ProfileSearchBar
      label="Team name"
      buttonText="Search All Teams"
      value={value}
      onChange={setValue}
      onSearch={onSearch}
    />
  )
}

describe('ProfileSearchBar', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('is a search landmark with a named box and button', () => {
    render(<ControlledSearchBar />)

    const search = screen.getByRole('search')
    expect(screen.getByRole('textbox', { name: 'Team name' })).toHaveAttribute(
      'placeholder',
      'Team name',
    )
    expect(search).toContainElement(
      screen.getByRole('button', { name: 'Search All Teams' }),
    )
  })

  it.each(['button', 'Enter'])(
    'searches for the typed text with %s',
    async submitWith => {
      const user = userEvent.setup()
      render(<ControlledSearchBar />)

      await user.type(screen.getByRole('textbox', { name: 'Team name' }), 'a b')
      if (submitWith === 'Enter') {
        await user.keyboard('{Enter}')
      } else {
        await user.click(
          screen.getByRole('button', { name: 'Search All Teams' }),
        )
      }

      expect(onSearch).toHaveBeenCalledExactlyOnceWith('a b')
    },
  )
})
