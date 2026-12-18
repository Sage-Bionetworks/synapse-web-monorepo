import { resetMockWikiData } from '@/mocks/msw/handlers/wikiHandlers'
import { server } from '@/mocks/msw/server'
import {
  mockACTAccessRequirement,
  mockToUAccessRequirementWithWiki,
} from '@/mocks/accessRequirement/mockAccessRequirements'
import { mockToUAccessRequirementWikiPage } from '@/mocks/mockWiki'
import { WIKI_PAGE, WIKI_PAGE_ID } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { ObjectType } from '@sage-bionetworks/synapse-types'
import {
  confirmMarkdownSynapseTextContent,
  confirmMarkdownSynapseIsShown,
} from '@/testutils/MarkdownSynapseUtils'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http } from 'msw'
import { NO_WIKI_CONTENT } from '../Markdown/MarkdownSynapse'
import {
  AccessRequirementWikiInstructions,
  AccessRequirementWikiInstructionsProps,
} from './AccessRequirementWikiInstructions'

type WikiPageSaveRequest = { method: string; path: string; body: unknown }

/** Records each wiki page an access requirement's owner creates or updates, letting the default handlers save it. */
function recordWikiPageSaveRequests() {
  const requests: WikiPageSaveRequest[] = []
  const record = async ({ request }: { request: Request }) => {
    requests.push({
      method: request.method,
      path: new URL(request.url).pathname,
      body: await request.clone().json(),
    })
  }
  const repo = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
  server.use(
    http.post(
      `${repo}${WIKI_PAGE(ObjectType.ACCESS_REQUIREMENT, ':ownerObjectId')}`,
      record,
    ),
    http.put(
      `${repo}${WIKI_PAGE_ID(
        ObjectType.ACCESS_REQUIREMENT,
        ':ownerObjectId',
        ':wikiPageId',
      )}`,
      record,
    ),
  )
  return requests
}

function renderComponent(props: AccessRequirementWikiInstructionsProps) {
  return render(<AccessRequirementWikiInstructions {...props} />, {
    wrapper: createWrapper(),
  })
}

function setUp(props: AccessRequirementWikiInstructionsProps) {
  const user = userEvent.setup()
  const component = renderComponent(props)

  const editBtn = screen.getByRole('button', { name: 'Edit Instructions' })

  return { component, user, editBtn }
}

describe('AccessRequirementWikiInstructions', () => {
  beforeEach(() => vi.clearAllMocks())
  afterEach(() => resetMockWikiData())

  test('creates and edits new wiki when there is not an existing wiki', async () => {
    const props: AccessRequirementWikiInstructionsProps = {
      accessRequirement: mockACTAccessRequirement,
    }
    const saveRequests = recordWikiPageSaveRequests()
    const { user, editBtn } = setUp(props)

    await confirmMarkdownSynapseTextContent(NO_WIKI_CONTENT)
    expect(editBtn).not.toBeDisabled()

    await user.click(editBtn)

    await waitFor(() =>
      expect(saveRequests).toEqual([
        {
          method: 'POST',
          path: `/repo/v1/access_requirement/${mockACTAccessRequirement.id}/wiki`,
          body: expect.objectContaining({ markdown: '' }),
        },
      ]),
    )

    const editDialog = await screen.findByRole('dialog', {
      name: 'Edit Wiki Markdown',
    })
    const markdownField = await within(editDialog).findByRole('textbox', {
      name: 'markdown',
    })
    expect(markdownField).toHaveValue('')

    const newMarkdown = 'Some new markdown AR instructions'
    await user.type(markdownField, newMarkdown)
    expect(markdownField).toHaveValue(newMarkdown)
    const saveBtn = within(editDialog).getByRole('button', { name: 'Save' })
    await user.click(saveBtn)

    await waitFor(() => {
      expect(editDialog).not.toBeInTheDocument()
    })
    expect(saveRequests).toEqual([
      expect.objectContaining({ method: 'POST' }),
      expect.objectContaining({
        method: 'PUT',
        body: expect.objectContaining({ markdown: newMarkdown }),
      }),
    ])

    await confirmMarkdownSynapseIsShown(1)
    await confirmMarkdownSynapseTextContent(newMarkdown)
  })

  test('edits an existing wiki', async () => {
    const props: AccessRequirementWikiInstructionsProps = {
      accessRequirement: mockToUAccessRequirementWithWiki,
    }
    const saveRequests = recordWikiPageSaveRequests()
    const { user, editBtn } = setUp(props)

    await confirmMarkdownSynapseIsShown()
    await waitFor(() => {
      expect(screen.queryByText(NO_WIKI_CONTENT)).toBeNull()
      expect(editBtn).not.toBeDisabled()
    })

    await confirmMarkdownSynapseTextContent(
      mockToUAccessRequirementWikiPage.markdown,
    )

    await user.click(editBtn)

    const editDialog = await screen.findByRole('dialog', {
      name: 'Edit Wiki Markdown',
    })
    const markdownField = await within(editDialog).findByRole('textbox', {
      name: 'markdown',
    })
    expect(markdownField).toHaveValue(mockToUAccessRequirementWikiPage.markdown)

    const newMarkdown = 'Some new markdown AR instructions'
    await user.clear(markdownField)
    await user.type(markdownField, newMarkdown)
    expect(markdownField).toHaveValue(newMarkdown)

    const saveBtn = within(editDialog).getByRole('button', { name: 'Save' })
    await user.click(saveBtn)

    // Verify the update call is made and the edit dialog disappears
    await waitFor(() => {
      expect(saveRequests).toEqual([
        {
          method: 'PUT',
          path: `/repo/v1/access_requirement/${mockToUAccessRequirementWithWiki.id}/wiki/${mockToUAccessRequirementWikiPage.id}`,
          body: expect.objectContaining({ markdown: newMarkdown }),
        },
      ])
      expect(editDialog).not.toBeInTheDocument()
    })

    // Verify that the data is refreshed and the new markdown is displayed
    await confirmMarkdownSynapseTextContent(newMarkdown)

    // Verify no wiki page was ever created
    expect(saveRequests.map(request => request.method)).not.toContain('POST')
  })
})
