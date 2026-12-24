import { MOCK_FILE_ENTITY_ID } from '@/mocks/entity/mockFileEntity'
import { server } from '@/mocks/msw/server'
import type { WikiPageReference } from '@/synapse-queries/wiki/WikiPageReference'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { ObjectType } from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import {
  OldWikiVersionAlert,
  OldWikiVersionAlertProps,
} from './OldWikiVersionAlert'
import { RESTORE_WIKI_VERSION_TITLE } from './RestoreWikiVersion'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const RESTORE_URL = `${REPO}/repo/v1/entity/:ownerId/wiki2/:wikiId/:wikiVersion`

const wikiPage: WikiPageReference = {
  ownerObjectType: ObjectType.ENTITY,
  ownerObjectId: MOCK_FILE_ENTITY_ID,
  wikiPageId: '127',
}

function renderComponent(props?: Partial<OldWikiVersionAlertProps>) {
  const onViewCurrent = vi.fn()
  render(
    <OldWikiVersionAlert
      wikiPage={wikiPage}
      version="3"
      onViewCurrent={onViewCurrent}
      {...props}
    />,
    { wrapper: createWrapper() },
  )
  return { onViewCurrent }
}

/** The paths of the restorations requested, each answered with `status`. */
function serveRestorations(status = 200) {
  const paths: string[] = []
  server.use(
    http.put(RESTORE_URL, ({ request, params }) => {
      paths.push(new URL(request.url).pathname)
      return status === 200
        ? HttpResponse.json({ id: params.wikiId })
        : HttpResponse.json(
            { reason: 'The version could not be restored' },
            { status },
          )
    }),
  )
  return paths
}

describe('OldWikiVersionAlert', () => {
  it('warns about the old version and leads back to the current one', async () => {
    const { onViewCurrent } = renderComponent()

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

  it('offers no restoration to a reader who cannot edit the wiki', () => {
    renderComponent()

    expect(
      screen.queryByRole('button', { name: 'Restore' }),
    ).not.toBeInTheDocument()
  })

  it('restores the version once the editor confirms, then returns to the current version', async () => {
    const restorations = serveRestorations()
    const { onViewCurrent } = renderComponent({ canEdit: true })

    await userEvent.click(screen.getByRole('button', { name: 'Restore' }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent(RESTORE_WIKI_VERSION_TITLE)
    expect(restorations).toEqual([])
    await userEvent.click(within(dialog).getByRole('button', { name: 'OK' }))

    await waitFor(() => expect(onViewCurrent).toHaveBeenCalledOnce())
    expect(restorations).toEqual([
      `/repo/v1/entity/${MOCK_FILE_ENTITY_ID}/wiki2/${wikiPage.wikiPageId}/3`,
    ])
  })

  it('restores nothing when the editor cancels', async () => {
    const restorations = serveRestorations()
    const { onViewCurrent } = renderComponent({ canEdit: true })

    await userEvent.click(screen.getByRole('button', { name: 'Restore' }))
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'Cancel',
      }),
    )

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(restorations).toEqual([])
    expect(onViewCurrent).not.toHaveBeenCalled()
  })

  it('shows why the version could not be restored, staying on it', async () => {
    serveRestorations(500)
    const { onViewCurrent } = renderComponent({ canEdit: true })

    await userEvent.click(screen.getByRole('button', { name: 'Restore' }))
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'OK',
      }),
    )

    expect(
      await screen.findByText('The version could not be restored'),
    ).toBeInTheDocument()
    expect(onViewCurrent).not.toHaveBeenCalled()
  })
})
