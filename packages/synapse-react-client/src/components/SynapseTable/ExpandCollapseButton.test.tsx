import { render, screen } from '@testing-library/react'
import ExpandCollapseButton from './ExpandCollapseButton'

describe('ExpandCollapseButton', () => {
  it('is named Expand while collapsed', () => {
    render(<ExpandCollapseButton isExpanded={false} />)

    expect(screen.getByRole('button', { name: 'Expand' })).toBeInTheDocument()
  })

  it('is named Collapse while expanded', () => {
    render(<ExpandCollapseButton isExpanded={true} />)

    expect(screen.getByRole('button', { name: 'Collapse' })).toBeInTheDocument()
  })
})
