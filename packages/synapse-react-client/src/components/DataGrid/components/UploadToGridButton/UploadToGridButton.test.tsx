import { MOCK_GRID_SIZE } from '@/mocks/grid/mockGridSize'
import { UPLOAD_CSV_DIALOG_TITLE } from '@/components/DataGrid/components/UploadCsvToGridDialog'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { ENTITY_ID } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { Entity } from '@sage-bionetworks/synapse-client'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import UploadToGridButton, {
  SEND_FILES_TO_CURIE_DESCRIPTION,
  SEND_FILES_TO_CURIE_LABEL,
  UPLOAD_BUTTON_LABEL,
  UPLOAD_CSV_DESCRIPTION,
  UPLOAD_CSV_LABEL,
} from './UploadToGridButton'

const repoOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const GRID_SESSION_ID = 'grid-session-id'

const sourceEntities = {
  'record set': {
    id: 'syn111',
    name: 'my record set',
    concreteType: 'org.sagebionetworks.repo.model.RecordSet',
  },
  'entity view': {
    id: 'syn222',
    name: 'my entity view',
    concreteType: 'org.sagebionetworks.repo.model.table.EntityView',
  },
  table: {
    id: 'syn333',
    name: 'my table',
    concreteType: 'org.sagebionetworks.repo.model.table.TableEntity',
  },
} as const satisfies Record<string, Entity>

type SourceName = keyof typeof sourceEntities | 'no source'

function registerEntityHandler() {
  server.use(
    http.get(`${repoOrigin}${ENTITY_ID(':entityId')}`, ({ params }) => {
      const entity = Object.values(sourceEntities).find(
        e => e.id === params.entityId,
      )
      return entity
        ? HttpResponse.json(entity, { status: 200 })
        : HttpResponse.json({ reason: 'Not found' }, { status: 404 })
    }),
  )
}

function renderButton(source: SourceName, hasCurie: boolean) {
  const user = userEvent.setup()
  const onSendFilesToCurie = vi.fn()
  const { container } = render(
    <UploadToGridButton
      gridSessionId={GRID_SESSION_ID}
      gridSize={MOCK_GRID_SIZE}
      sourceEntityId={
        source === 'no source' ? undefined : sourceEntities[source].id
      }
      onSendFilesToCurie={hasCurie ? onSendFilesToCurie : undefined}
    />,
    { wrapper: createWrapper() },
  )
  return { user, onSendFilesToCurie, container }
}

function findUploadButton() {
  return screen.findByRole('button', { name: UPLOAD_BUTTON_LABEL })
}

function queryMenu() {
  return screen.queryByRole('menu', { name: UPLOAD_BUTTON_LABEL })
}

function queryCsvDialog() {
  return screen.queryByRole('dialog', { name: UPLOAD_CSV_DIALOG_TITLE })
}

async function openMenu() {
  const { user, onSendFilesToCurie } = renderButton('record set', true)
  await user.click(await findUploadButton())
  return { user, onSendFilesToCurie }
}

describe('UploadToGridButton', () => {
  beforeEach(() => {
    registerEntityHandler()
  })

  // Only a record set takes a CSV upload; any grid can send files to Curie when the caller allows it
  it.each<{
    source: SourceName
    hasCurie: boolean
    opens: 'the menu' | 'the CSV dialog' | 'Send Files to Curie' | 'no button'
  }>([
    { source: 'record set', hasCurie: true, opens: 'the menu' },
    { source: 'record set', hasCurie: false, opens: 'the CSV dialog' },
    { source: 'entity view', hasCurie: true, opens: 'Send Files to Curie' },
    { source: 'entity view', hasCurie: false, opens: 'no button' },
    { source: 'table', hasCurie: true, opens: 'Send Files to Curie' },
    { source: 'table', hasCurie: false, opens: 'no button' },
    { source: 'no source', hasCurie: true, opens: 'Send Files to Curie' },
    { source: 'no source', hasCurie: false, opens: 'no button' },
  ])(
    'with a $source source and Curie available: $hasCurie, Upload opens $opens',
    async ({ source, hasCurie, opens }) => {
      const { user, onSendFilesToCurie, container } = renderButton(
        source,
        hasCurie,
      )

      if (opens === 'no button') {
        // Once the source entity loads, the loading placeholder gives way to nothing
        await waitFor(() => expect(container).toBeEmptyDOMElement())
        return
      }

      await user.click(await findUploadButton())

      expect(queryMenu() != null).toBe(opens === 'the menu')
      expect(queryCsvDialog() != null).toBe(opens === 'the CSV dialog')
      expect(onSendFilesToCurie).toHaveBeenCalledTimes(
        opens === 'Send Files to Curie' ? 1 : 0,
      )
    },
  )

  it('describes both options in its menu', async () => {
    await openMenu()

    const menu = queryMenu()!
    const uploadCsvOption = within(menu).getByRole('menuitem', {
      name: new RegExp(UPLOAD_CSV_LABEL),
    })
    expect(
      within(uploadCsvOption).getByText(UPLOAD_CSV_DESCRIPTION),
    ).toBeInTheDocument()
    const sendFilesOption = within(menu).getByRole('menuitem', {
      name: new RegExp(SEND_FILES_TO_CURIE_LABEL),
    })
    expect(
      within(sendFilesOption).getByText(SEND_FILES_TO_CURIE_DESCRIPTION),
    ).toBeInTheDocument()
  })

  it('opens the CSV dialog from "Upload a CSV", without sending files to Curie', async () => {
    const { user, onSendFilesToCurie } = await openMenu()

    await user.click(
      screen.getByRole('menuitem', { name: new RegExp(UPLOAD_CSV_LABEL) }),
    )

    expect(
      await screen.findByRole('dialog', { name: UPLOAD_CSV_DIALOG_TITLE }),
    ).toBeInTheDocument()
    expect(onSendFilesToCurie).not.toHaveBeenCalled()
  })

  it('sends files to Curie from "Send Files to Curie", without opening the CSV dialog', async () => {
    const { user, onSendFilesToCurie } = await openMenu()

    await user.click(
      screen.getByRole('menuitem', {
        name: new RegExp(SEND_FILES_TO_CURIE_LABEL),
      }),
    )

    expect(onSendFilesToCurie).toHaveBeenCalledTimes(1)
    expect(queryCsvDialog()).not.toBeInTheDocument()
  })
})
