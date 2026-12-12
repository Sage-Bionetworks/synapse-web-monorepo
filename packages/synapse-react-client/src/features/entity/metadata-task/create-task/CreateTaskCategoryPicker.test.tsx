import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import CreateTaskCategoryPicker from './CreateTaskCategoryPicker'

describe('CreateTaskCategoryPicker', () => {
  it('calls onSelectCompute when the Compute Data card is clicked', async () => {
    const onSelectCompute = vi.fn()
    const user = userEvent.setup()
    render(
      <CreateTaskCategoryPicker
        onSelectCompute={onSelectCompute}
        onSelectCurate={vi.fn()}
        onSelectUpload={vi.fn()}
      />,
    )

    await user.click(screen.getByRole('button', { name: /compute data/i }))

    expect(onSelectCompute).toHaveBeenCalled()
  })

  it('calls onSelectCurate when the Curate Data card is clicked', async () => {
    const onSelectCurate = vi.fn()
    const user = userEvent.setup()
    render(
      <CreateTaskCategoryPicker
        onSelectCompute={vi.fn()}
        onSelectCurate={onSelectCurate}
        onSelectUpload={vi.fn()}
      />,
    )

    await user.click(screen.getByRole('button', { name: /curate data/i }))

    expect(onSelectCurate).toHaveBeenCalled()
  })

  it('calls onSelectUpload when the Upload Data card is clicked', async () => {
    const onSelectUpload = vi.fn()
    const user = userEvent.setup()
    render(
      <CreateTaskCategoryPicker
        onSelectCompute={vi.fn()}
        onSelectCurate={vi.fn()}
        onSelectUpload={onSelectUpload}
      />,
    )

    await user.click(screen.getByRole('button', { name: /upload data/i }))

    expect(onSelectUpload).toHaveBeenCalled()
  })

  it('leaves out the Upload Data card without onSelectUpload', () => {
    render(
      <CreateTaskCategoryPicker
        onSelectCompute={vi.fn()}
        onSelectCurate={vi.fn()}
      />,
    )

    expect(screen.getAllByRole('button')).toHaveLength(2)
    expect(
      screen.queryByRole('button', { name: /upload data/i }),
    ).not.toBeInTheDocument()
  })

  it('renders the Curate Data, Compute Data and Upload Data cards in that order', () => {
    render(
      <CreateTaskCategoryPicker
        onSelectCompute={vi.fn()}
        onSelectCurate={vi.fn()}
        onSelectUpload={vi.fn()}
      />,
    )

    const cards = screen.getAllByRole('button')
    expect(cards[0]).toHaveAccessibleName(/curate data/i)
    expect(cards[1]).toHaveAccessibleName(/compute data/i)
    expect(cards[2]).toHaveAccessibleName(/upload data/i)
  })
})
