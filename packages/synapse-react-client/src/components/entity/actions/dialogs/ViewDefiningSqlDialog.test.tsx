import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ViewDefiningSqlDialog, {
  DEFINING_SQL_TITLE,
} from './ViewDefiningSqlDialog'

describe('ViewDefiningSqlDialog', () => {
  it('shows the defining SQL and closes', async () => {
    const onClose = vi.fn()
    render(
      <ViewDefiningSqlDialog
        open
        onClose={onClose}
        definingSQL="SELECT * FROM syn1"
      />,
    )
    screen.getByRole('heading', { name: DEFINING_SQL_TITLE })
    screen.getByText('SELECT * FROM syn1')
    await userEvent.click(screen.getByRole('button', { name: 'OK' }))
    expect(onClose).toHaveBeenCalled()
  })
})
