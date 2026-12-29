import { mockEntityRootWikiPage } from '@/mocks/mockWiki'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { WIKI_PAGE_ID } from '@/utils/APIConstants'
import { BackendDestinationEnum, getEndpoint } from '@/utils/functions'
import { WIKI_ALIASES } from '@/utils/places/WikiPlaceToken'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import {
  FORMATTING_GUIDE_TITLE,
  WikiFormattingGuide,
} from './WikiFormattingGuide'

const guide = WIKI_ALIASES.FormattingGuide
const guidePageUrl = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${WIKI_PAGE_ID(
  guide.ownerObjectType,
  guide.ownerObjectId,
  guide.wikiPageId,
)}`

function renderGuide() {
  const onClose = vi.fn()
  const user = userEvent.setup()
  render(<WikiFormattingGuide onClose={onClose} />, {
    wrapper: createWrapper(),
  })
  const panel = screen.getByRole('complementary', {
    name: FORMATTING_GUIDE_TITLE,
  })
  return { onClose, user, panel }
}

describe('WikiFormattingGuide', () => {
  test('shows the FormattingGuide wiki and closes', async () => {
    server.use(
      http.get(guidePageUrl, () =>
        HttpResponse.json({
          ...mockEntityRootWikiPage,
          id: guide.wikiPageId,
          markdown: 'Headings start with a hash',
        }),
      ),
    )
    const { onClose, user, panel } = renderGuide()

    expect(
      await within(panel).findByText('Headings start with a hash'),
    ).toBeInTheDocument()

    await user.click(within(panel).getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('shows why the guide could not be loaded', async () => {
    server.use(
      http.get(guidePageUrl, () =>
        HttpResponse.json(
          { reason: 'The guide is unavailable' },
          { status: 404 },
        ),
      ),
    )
    const { panel } = renderGuide()

    expect(
      await within(panel).findByText('The guide is unavailable', {
        exact: false,
      }),
    ).toBeInTheDocument()
  })
})
