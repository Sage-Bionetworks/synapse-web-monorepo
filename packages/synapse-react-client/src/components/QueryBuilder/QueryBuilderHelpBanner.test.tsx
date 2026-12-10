import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { UserEvent } from '@testing-library/user-event'
import {
  HOW_TO_USE_QUERY_BUILDER_CONFIRM_TEXT,
  QueryBuilderHelpBanner,
} from './QueryBuilderHelpBanner'

const TITLE = 'Metadata Query'
const DESCRIPTION = 'Filter the metadata you need.'
const HOW_TO_USE_TITLE = 'How to Use This Query'

function renderBanner() {
  render(
    <QueryBuilderHelpBanner
      title={TITLE}
      description={DESCRIPTION}
      howToUseTitle={HOW_TO_USE_TITLE}
    />,
    { wrapper: createWrapper() },
  )
  return userEvent.setup()
}

async function openInstructions(user: UserEvent) {
  await user.click(screen.getByRole('button', { name: HOW_TO_USE_TITLE }))
  return screen.findByRole('dialog', { name: HOW_TO_USE_TITLE })
}

describe('QueryBuilderHelpBanner', () => {
  it('shows the title and description it is given', () => {
    renderBanner()

    expect(screen.getByText(TITLE)).toBeVisible()
    expect(screen.getByText(DESCRIPTION)).toBeVisible()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('opens the instructions titled with howToUseTitle and closes them with the confirm button', async () => {
    const user = renderBanner()

    const dialog = await openInstructions(user)
    expect(within(dialog).getByText('Condition groups')).toBeVisible()

    await user.click(
      within(dialog).getByRole('button', {
        name: HOW_TO_USE_QUERY_BUILDER_CONFIRM_TEXT,
      }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('closes the instructions with Escape', async () => {
    const user = renderBanner()

    await openInstructions(user)
    await user.keyboard('{Escape}')

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })
})
