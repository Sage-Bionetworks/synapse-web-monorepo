import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OldWikiVersionAlert } from './OldWikiVersionAlert'

describe('OldWikiVersionAlert', () => {
  it('warns about the old version and leads back to the current one', async () => {
    const onViewCurrent = vi.fn()
    render(<OldWikiVersionAlert version="3" onViewCurrent={onViewCurrent} />)

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent(
      'You are viewing an old version of this page.',
    )
    expect(alert).toHaveTextContent('Version 3')

    await userEvent.click(
      screen.getByRole('button', { name: 'View the current version' }),
    )

    expect(onViewCurrent).toHaveBeenCalledOnce()
  })
})
