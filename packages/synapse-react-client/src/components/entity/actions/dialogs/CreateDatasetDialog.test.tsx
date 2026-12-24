import { getCreateEntityHandler } from '@/mocks/msw/handlers/entityMetadataHandlers'
import { server } from '@/mocks/msw/server'
import { getLocationTracker } from '@/testutils/LocationTracker'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { getSynapsePlacePath } from '@/utils/places/SynapsePlaceToken'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent, { UserEvent } from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router'
import CreateDatasetDialog, {
  CREATE_DATASET_CONFIG,
  CreateDatasetType,
  DEFAULT_COLUMNS_ERROR_PREFIX,
} from './CreateDatasetDialog'
import { NAME_LABEL, NAME_REQUIRED_ERROR } from './dialogText'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const DEFAULTS_URL = `${REPO}/repo/v1/column/tableview/defaults`
const PARENT_ID = 'syn20'
const NEW_ID = 'syn21'
const START_PATH = '/start'
const DEFAULT_COLUMNS = [
  { id: '1', name: 'id', columnType: 'ENTITYID' },
  { id: '2', name: 'name', columnType: 'STRING' },
]
const { getLocation, LocationTracker } = getLocationTracker()

function setUp(type: CreateDatasetType, defaultsError?: string) {
  const onClose = vi.fn()
  const createRequest = vi.fn()
  const defaultsRequest = vi.fn()
  server.use(
    http.get(DEFAULTS_URL, ({ request }) => {
      defaultsRequest(new URL(request.url).searchParams.get('viewEntityType'))
      return defaultsError
        ? HttpResponse.json(
            {
              concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
              reason: defaultsError,
            },
            { status: 500 },
          )
        : HttpResponse.json({ list: DEFAULT_COLUMNS })
    }),
    getCreateEntityHandler(REPO, { id: NEW_ID, onRequest: createRequest }),
  )
  render(
    <MemoryRouter initialEntries={[START_PATH]}>
      <CreateDatasetDialog
        open
        onClose={onClose}
        parentId={PARENT_ID}
        type={type}
      />
      <LocationTracker />
    </MemoryRouter>,
    { wrapper: createWrapper() },
  )
  return {
    user: userEvent.setup(),
    onClose,
    createRequest,
    defaultsRequest,
  }
}

async function clickOk(user: UserEvent) {
  const ok = screen.getByRole('button', { name: 'OK' })
  await waitFor(() => expect(ok).toBeEnabled())
  await user.click(ok)
}

describe('CreateDatasetDialog', () => {
  beforeEach(() => vi.clearAllMocks())

  it.each(Object.keys(CREATE_DATASET_CONFIG) as CreateDatasetType[])(
    'creates an empty %s with the default columns and opens it',
    async type => {
      const config = CREATE_DATASET_CONFIG[type]
      const { user, onClose, createRequest, defaultsRequest } = setUp(type)
      screen.getByRole('heading', { name: config.title })

      await user.type(
        screen.getByRole('textbox', { name: NAME_LABEL }),
        'My collection',
      )
      await clickOk(user)

      await waitFor(() =>
        expect(getLocation().pathname).toBe(
          getSynapsePlacePath({ entityId: NEW_ID }),
        ),
      )
      expect(defaultsRequest).toHaveBeenCalledWith(config.viewEntityType)
      expect(createRequest).toHaveBeenCalledWith({
        name: 'My collection',
        parentId: PARENT_ID,
        description: '',
        concreteType: config.concreteType,
        items: [],
        columnIds: ['1', '2'],
      })
      expect(onClose).toHaveBeenCalled()
    },
  )

  it('asks for a name when OK is clicked without one', async () => {
    const { user, createRequest } = setUp(EntityType.dataset)
    await clickOk(user)

    await screen.findByText(NAME_REQUIRED_ERROR)
    expect(createRequest).not.toHaveBeenCalled()
  })

  it('reports a failure to fetch the default columns but still creates the dataset', async () => {
    const { user, createRequest } = setUp(EntityType.dataset, 'boom')
    await screen.findByText(DEFAULT_COLUMNS_ERROR_PREFIX + 'boom')
    await user.type(screen.getByRole('textbox', { name: NAME_LABEL }), 'D')
    await clickOk(user)

    await waitFor(() =>
      expect(createRequest).toHaveBeenCalledWith(
        expect.objectContaining({ columnIds: [] }),
      ),
    )
  })

  it('shows the error and stays open when creation fails', async () => {
    const { user, onClose } = setUp(EntityType.dataset)
    server.use(
      getCreateEntityHandler(REPO, { status: 403, reason: 'Not allowed' }),
    )
    await user.type(screen.getByRole('textbox', { name: NAME_LABEL }), 'D')
    await clickOk(user)

    await screen.findByText('Not allowed')
    expect(onClose).not.toHaveBeenCalled()
    expect(getLocation().pathname).toBe(START_PATH)
  })
})
