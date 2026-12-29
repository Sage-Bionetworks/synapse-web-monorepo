import { MOCK_FILE_ENTITY_ID } from '@/mocks/entity/mockFileEntity'
import '@/mocks/msw/server'
import { mockEntityRootWikiPage } from '@/mocks/mockWiki'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { formatDate } from '@/utils/functions/DateFormatter'
import { ObjectType } from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import dayjs from 'dayjs'
import { WikiModifiedFooter } from './WikiModifiedFooter'

function renderComponent() {
  render(
    <WikiModifiedFooter
      createdOn={mockEntityRootWikiPage.createdOn}
      modifiedOn={mockEntityRootWikiPage.modifiedOn}
      wikiPage={{
        ownerObjectType: ObjectType.ENTITY,
        ownerObjectId: MOCK_FILE_ENTITY_ID,
        wikiPageId: mockEntityRootWikiPage.id,
      }}
      onSelectVersion={vi.fn()}
    />,
    { wrapper: createWrapper() },
  )
}

describe('WikiModifiedFooter', () => {
  it('shows when the wiki was created and last modified', () => {
    renderComponent()

    expect(
      screen.getByText(
        `Wiki created on ${formatDate(
          dayjs(mockEntityRootWikiPage.createdOn),
        )} and last modified on ${formatDate(
          dayjs(mockEntityRootWikiPage.modifiedOn),
        )}`,
      ),
    ).toBeInTheDocument()
  })

  it('shows and hides the revision history', async () => {
    renderComponent()
    const toggle = screen.getByRole('button', { name: 'Wiki Revision History' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()

    await userEvent.click(toggle)

    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(await screen.findByRole('table')).toBeInTheDocument()

    await userEvent.click(toggle)

    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await waitFor(() =>
      expect(screen.queryByRole('table')).not.toBeInTheDocument(),
    )
  })
})
