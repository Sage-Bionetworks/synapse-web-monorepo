import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SuggestedPrompts } from './SuggestedPrompts'

const PROMPTS = ['Summarize this document', 'Explain what each column means']

describe('SuggestedPrompts', () => {
  it.each([false, true])(
    'selects the prompt the user clicks, when refreshedDesign is %s',
    async refreshedDesign => {
      const user = userEvent.setup()
      const onSelect = vi.fn()
      render(
        <SuggestedPrompts
          prompts={PROMPTS}
          onSelect={onSelect}
          refreshedDesign={refreshedDesign}
        />,
      )

      await user.click(screen.getByRole('button', { name: PROMPTS[1] }))

      expect(onSelect).toHaveBeenCalledExactlyOnceWith(PROMPTS[1])
    },
  )

  it.each([false, true])(
    'disables every prompt, when refreshedDesign is %s',
    refreshedDesign => {
      render(
        <SuggestedPrompts
          prompts={PROMPTS}
          onSelect={vi.fn()}
          disabled
          refreshedDesign={refreshedDesign}
        />,
      )

      PROMPTS.forEach(prompt => {
        expect(screen.getByRole('button', { name: prompt })).toHaveAttribute(
          'aria-disabled',
          'true',
        )
      })
    },
  )

  it('shows a chevron on each prompt with the refreshed design', () => {
    render(
      <SuggestedPrompts prompts={PROMPTS} onSelect={vi.fn()} refreshedDesign />,
    )

    PROMPTS.forEach(prompt => {
      expect(
        within(screen.getByRole('button', { name: prompt })).getByTestId(
          'ChevronRightIcon',
        ),
      ).toBeInTheDocument()
    })
  })

  it('shows no chevrons without the refreshed design', () => {
    render(<SuggestedPrompts prompts={PROMPTS} onSelect={vi.fn()} />)

    expect(screen.queryByTestId('ChevronRightIcon')).not.toBeInTheDocument()
  })
})
