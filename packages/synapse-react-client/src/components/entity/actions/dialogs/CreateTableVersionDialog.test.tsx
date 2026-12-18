import { displayToast } from '@/components/ToastMessage/ToastMessage'
import {
  getCreateTableVersionHandlers,
  MOCK_SNAPSHOT_VERSION_NUMBER,
} from '@/mocks/msw/handlers/entityMetadataHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { ENTITY_ID } from '@/utils/APIConstants'
import { convertToConcreteEntityType } from '@/utils/functions/EntityTypeUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { Entity } from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import CreateTableVersionDialog, {
  CREATE_NEW_DATASET_COLLECTION_VERSION_PROMPT_BODY,
  CREATE_NEW_DATASET_VERSION_PROMPT_BODY,
  CREATE_NEW_TABLE_ENTITY_VERSION_PROMPT_BODY,
  CREATE_NEW_VIEW_VERSION_PROMPT_BODY,
  CREATE_SNAPSHOT_TITLE,
  CREATE_STABLE_VERSION_TITLE,
  CREATE_TABLE_VERSION_CONFIRM_TEXT,
  CREATING_A_NEW_VIEW_VERSION_MESSAGE,
  getCreateTableVersionCopy,
  getUnsupportedSnapshotTypeError,
  SNAPSHOT_CREATED,
  SNAPSHOT_CREATED_DETAILS_TABLE,
  SNAPSHOT_CREATED_DETAILS_VIEW,
  STABLE_VERSION_CREATED,
  STABLE_VERSION_CREATED_DETAILS,
  VERSION_COMMENT_LABEL,
  VERSION_LABEL_LABEL,
} from './CreateTableVersionDialog'

vi.mock(
  import('@/components/ToastMessage/ToastMessage'),
  async importOriginal => ({
    ...(await importOriginal()),
    displayToast: vi.fn(),
  }),
)
const mockDisplayToast = vi.mocked(displayToast)

const backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

function entityOfType(entityType: EntityType): Entity {
  return {
    id: 'syn20',
    name: 'Versioned',
    parentId: 'syn1',
    concreteType: convertToConcreteEntityType(entityType),
  }
}

function setUp(
  entityType: EntityType,
  handlerOptions: Parameters<typeof getCreateTableVersionHandlers>[1] = {},
) {
  const onClose = vi.fn()
  const onVersionCreated = vi.fn()
  const onSnapshotRequest = vi.fn()
  const onTransactionRequest = vi.fn()
  server.use(
    ...getCreateTableVersionHandlers(backendOrigin, {
      onSnapshotRequest,
      onTransactionRequest,
      ...handlerOptions,
    }),
  )
  render(
    <CreateTableVersionDialog
      open
      onClose={onClose}
      entity={entityOfType(entityType)}
      onVersionCreated={onVersionCreated}
    />,
    { wrapper: createWrapper() },
  )
  return { onClose, onVersionCreated, onSnapshotRequest, onTransactionRequest }
}

async function fillAndConfirm() {
  await userEvent.type(screen.getByLabelText(VERSION_LABEL_LABEL), 'v1')
  await userEvent.type(screen.getByLabelText(VERSION_COMMENT_LABEL), 'First')
  await userEvent.click(
    screen.getByRole('button', { name: CREATE_TABLE_VERSION_CONFIRM_TEXT }),
  )
}

describe('getCreateTableVersionCopy', () => {
  const versionableTypes = new Set<EntityType>([
    EntityType.table,
    EntityType.entityview,
    EntityType.dataset,
    EntityType.datasetcollection,
  ])

  it.each(Object.values(EntityType))(
    'supports %s only if it is a table, entity view, dataset or dataset collection',
    entityType => {
      expect(getCreateTableVersionCopy(entityType) !== undefined).toBe(
        versionableTypes.has(entityType),
      )
    },
  )

  it.each([
    {
      entityType: EntityType.table,
      title: CREATE_SNAPSHOT_TITLE,
      body: CREATE_NEW_TABLE_ENTITY_VERSION_PROMPT_BODY,
      successTitle: SNAPSHOT_CREATED,
      successMessage: SNAPSHOT_CREATED_DETAILS_TABLE,
      creationMethod: 'snapshot',
    },
    {
      entityType: EntityType.entityview,
      title: CREATE_SNAPSHOT_TITLE,
      body: CREATE_NEW_VIEW_VERSION_PROMPT_BODY,
      successTitle: SNAPSHOT_CREATED,
      successMessage: SNAPSHOT_CREATED_DETAILS_VIEW,
      creationMethod: 'transaction',
    },
    {
      entityType: EntityType.dataset,
      title: CREATE_STABLE_VERSION_TITLE,
      body: CREATE_NEW_DATASET_VERSION_PROMPT_BODY,
      successTitle: STABLE_VERSION_CREATED,
      successMessage: STABLE_VERSION_CREATED_DETAILS,
      creationMethod: 'transaction',
    },
    {
      entityType: EntityType.datasetcollection,
      title: CREATE_SNAPSHOT_TITLE,
      body: CREATE_NEW_DATASET_COLLECTION_VERSION_PROMPT_BODY,
      successTitle: STABLE_VERSION_CREATED,
      successMessage: STABLE_VERSION_CREATED_DETAILS,
      creationMethod: 'transaction',
    },
  ])('uses the $entityType copy', ({ entityType, ...expected }) => {
    expect(getCreateTableVersionCopy(entityType)).toEqual(
      expect.objectContaining(expected),
    )
  })
})

describe('CreateTableVersionDialog', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows the copy for the entity type', () => {
    setUp(EntityType.dataset)
    expect(
      screen.getByRole('heading', { name: CREATE_STABLE_VERSION_TITLE }),
    ).toBeVisible()
    expect(
      screen.getByText(CREATE_NEW_DATASET_VERSION_PROMPT_BODY),
    ).toBeVisible()
  })

  it('creates a snapshot of a table', async () => {
    const {
      onClose,
      onVersionCreated,
      onSnapshotRequest,
      onTransactionRequest,
    } = setUp(EntityType.table)
    await fillAndConfirm()

    await waitFor(() =>
      expect(onVersionCreated).toHaveBeenCalledWith(
        MOCK_SNAPSHOT_VERSION_NUMBER,
      ),
    )
    expect(onSnapshotRequest).toHaveBeenCalledWith({
      snapshotLabel: 'v1',
      snapshotComment: 'First',
    })
    expect(onTransactionRequest).not.toHaveBeenCalled()
    expect(mockDisplayToast).toHaveBeenCalledWith(
      SNAPSHOT_CREATED_DETAILS_TABLE,
      'success',
      { title: SNAPSHOT_CREATED },
    )
    expect(onClose).toHaveBeenCalled()
  })

  it.each([EntityType.entityview, EntityType.dataset])(
    'creates a version of a %s with a table update transaction',
    async entityType => {
      const { onVersionCreated, onSnapshotRequest, onTransactionRequest } =
        setUp(entityType)
      await fillAndConfirm()

      await waitFor(() =>
        expect(onVersionCreated).toHaveBeenCalledWith(
          MOCK_SNAPSHOT_VERSION_NUMBER,
        ),
      )
      expect(onTransactionRequest).toHaveBeenCalledWith({
        concreteType:
          'org.sagebionetworks.repo.model.table.TableUpdateTransactionRequest',
        entityId: 'syn20',
        changes: [],
        createSnapshot: true,
        snapshotOptions: { snapshotLabel: 'v1', snapshotComment: 'First' },
      })
      expect(onSnapshotRequest).not.toHaveBeenCalled()
      const copy = getCreateTableVersionCopy(entityType)!
      expect(mockDisplayToast).toHaveBeenCalledWith(
        copy.successMessage,
        'success',
        { title: copy.successTitle },
      )
    },
  )

  it('shows progress and cannot be closed while the version is created', async () => {
    const { onClose } = setUp(EntityType.entityview, { pending: true })
    await fillAndConfirm()

    await screen.findByText(CREATING_A_NEW_VIEW_VERSION_MESSAGE)
    screen.getByRole('progressbar', {
      name: CREATING_A_NEW_VIEW_VERSION_MESSAGE,
    })
    await userEvent.keyboard('{Escape}')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('shows the error and stays open when the version cannot be created', async () => {
    const { onClose, onVersionCreated } = setUp(EntityType.table)
    server.use(
      http.post(
        `${backendOrigin}${ENTITY_ID(':entityId')}/table/snapshot`,
        () =>
          HttpResponse.json(
            { reason: 'Snapshots are not allowed.' },
            { status: 403 },
          ),
      ),
    )
    await fillAndConfirm()

    await screen.findByText('Snapshots are not allowed.')
    expect(onVersionCreated).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('shows the error and stays open when the versioning transaction fails', async () => {
    const { onClose, onVersionCreated } = setUp(EntityType.dataset)
    server.use(
      http.post(
        `${backendOrigin}${ENTITY_ID(':entityId')}/table/transaction/async/start`,
        () =>
          HttpResponse.json(
            { reason: 'Versions are not allowed.' },
            { status: 403 },
          ),
      ),
    )
    await fillAndConfirm()

    await screen.findByText('Versions are not allowed.')
    expect(onVersionCreated).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('explains that other entity types cannot be versioned this way', () => {
    setUp(EntityType.submissionview)
    screen.getByText(getUnsupportedSnapshotTypeError(EntityType.submissionview))
    expect(
      screen.getByRole('button', { name: CREATE_TABLE_VERSION_CONFIRM_TEXT }),
    ).toBeDisabled()
  })
})
