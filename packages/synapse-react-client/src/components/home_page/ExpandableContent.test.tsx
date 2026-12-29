import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ExpandableContent from './ExpandableContent'

describe('ExpandableContent', () => {
  it('shows the content only while expanded', async () => {
    render(<ExpandableContent title="Details" content="Hidden details" />)
    const content = screen.getByText('Hidden details')
    expect(content).not.toBeVisible()

    await userEvent.click(screen.getByRole('button', { name: 'Details' }))
    expect(content).toBeVisible()

    await userEvent.click(screen.getByRole('button', { name: 'Details' }))
    expect(content).not.toBeVisible()
  })
})
