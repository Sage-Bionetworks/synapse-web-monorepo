import { CREATE_STABLE_VERSION_TITLE } from '@/components/entity/actions/dialogs/CreateTableVersionDialog'
import { DEFAULT_ENTITY_ACTION_TEXT } from '@/components/entity/actions/defaultActionConfigurations'
import EntityPageActionMenu from '@/components/entity/actions/EntityPageActionMenu'
import { ReadyEntityPageTarget } from '@/components/entity/page/areas/EntityAreaProps'
import { useEntityPageActionHost } from '@/components/entity/page/header/useEntityPageActionHost'
import type { DatasetItemsEditorProps } from '@/components/SynapseTable/datasets/DatasetItemsEditor'
import { SynapseToastContainer } from '@/components/ToastMessage/ToastMessage'
import {
  getMockEntityActionBundle,
  MOCK_ENTITY_ACTIONS_PROJECT_ID,
} from '@/mocks/entity/mockEntityActionBundles'
import { getNoChallengeHandler } from '@/mocks/msw/handlers/challengeHandlers'
import {
  getEntityBundleHandler,
  getEntityVersionsHandler,
} from '@/mocks/msw/handlers/entityHandlers'
import { getCurrentUserCertifiedValidatedHandler } from '@/mocks/msw/handlers/userProfileHandlers'
import { server } from '@/mocks/msw/server'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import * as QueryFilterUtilsModule from '@/synapse-queries/QueryFilterUtils'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { createIsEditingStore } from '@/utils/context/GlobalIsEditingContext'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { EntityType } from '@sage-bionetworks/synapse-client'
import {
  EntityBundle,
  EntityRef,
  UserEntityPermissions,
} from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'react-hot-toast'
import { MemoryRouter } from 'react-router'
import { getVersionHistoryButtonText } from './DatasetVersionAlert'
import {
  DATASET_SAVED_CREATE_STABLE_VERSION,
  DATASET_SAVED_MESSAGE,
  DATASET_SAVED_TITLE,
  useDatasetItemsFeature,
} from './useDatasetItemsFeature'
import { SHOW_SCHEMA_TEXT } from './useTableSchemaFeature'
import { useTableHeaderControls } from './useTableHeaderControls'

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const ITEMS_EDITOR = { name: 'Items editor' }
const QUERY_RESULTS = 'Query results'
const ITEMS: EntityRef[] = [{ entityId: 'syn1', versionNumber: 1 }]

// The editor's own behaviour is tested with it; here it only reports what its user does
vi.mock('@/components/SynapseTable/datasets/DatasetItemsEditor', () => ({
  default: ({
    onSave,
    onClose,
    onUnsavedChangesChange,
  }: DatasetItemsEditorProps) => (
    <section aria-label="Items editor">
      <button onClick={() => onUnsavedChangesChange?.(true)}>
        Change items
      </button>
      <button onClick={onSave}>Save items</button>
      <button onClick={onClose}>Close editor</button>
    </section>
  ),
}))

function getTarget(options: {
  entityType?: EntityType
  items?: EntityRef[]
  permissions?: Partial<UserEntityPermissions>
  isCurrentVersion?: boolean
}): ReadyEntityPageTarget {
  const {
    entityType = EntityType.dataset,
    items = [],
    permissions,
    isCurrentVersion = true,
  } = options
  const bundle = getMockEntityActionBundle(entityType)
  return {
    status: 'ready',
    bundle: {
      ...bundle,
      entity: {
        ...bundle.entity,
        items,
        isLatestVersion: isCurrentVersion,
      } as EntityBundle['entity'],
      permissions: { ...bundle.permissions, ...permissions },
    },
    versionNumber: isCurrentVersion ? undefined : 1,
    isCurrentVersion,
    project: { id: MOCK_ENTITY_ACTIONS_PROJECT_ID, name: 'Project' },
  }
}

/** What a Datasets tab composes of the feature, with a schema toggle standing in for the schema feature */
function DatasetTab({
  target,
  toggleSchema,
}: {
  target: ReadyEntityPageTarget
  toggleSchema: () => void
}) {
  const header = useTableHeaderControls(target.isCurrentVersion)
  const { hostActions, alert, panel, replacesQuery } = useDatasetItemsFeature(
    target,
    header,
  )
  const host = useEntityPageActionHost(target.project.id)
  return (
    <>
      <EntityPageActionMenu
        entityId={target.bundle.entity.id!}
        versionNumber={target.versionNumber}
        isCurrentVersion={target.isCurrentVersion}
        host={host}
        hostActions={{
          ...hostActions,
          SHOW_TABLE_SCHEMA: { onClick: toggleSchema },
        }}
        actionRequest={header.headerControls.actionRequest}
      />
      {alert}
      {panel}
      {!replacesQuery && <p>{QUERY_RESULTS}</p>}
    </>
  )
}

function renderDatasetTab(target: ReadyEntityPageTarget) {
  const isEditingStore = createIsEditingStore()
  server.use(
    getEntityBundleHandler(REPO_ENDPOINT, target.bundle),
    getCurrentUserCertifiedValidatedHandler(REPO_ENDPOINT, true, true),
    getNoChallengeHandler(REPO_ENDPOINT),
    getEntityVersionsHandler(REPO_ENDPOINT, []),
  )
  const toggleSchema = vi.fn()
  const Wrapper = createWrapper(undefined, isEditingStore)
  render(
    <Wrapper>
      <SynapseToastContainer />
      <MemoryRouter>
        <DatasetTab target={target} toggleSchema={toggleSchema} />
      </MemoryRouter>
    </Wrapper>,
  )
  return { toggleSchema, isEditingStore }
}

async function waitForMenu() {
  expect(
    await screen.findByRole('button', { name: 'Tools' }, { timeout: 5000 }),
  ).toBeInTheDocument()
}

function getEditItemsButton() {
  return screen.queryByRole('button', {
    name: DEFAULT_ENTITY_ACTION_TEXT.EDIT_ENTITYREF_COLLECTION_ITEMS,
  })
}

const invalidateEntity = vi.spyOn(
  QueryFilterUtilsModule,
  'invalidateAllQueriesForEntity',
)

beforeEach(() => {
  invalidateEntity.mockClear()
  // The toast container reads the reduced-motion preference, which jsdom lacks
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
  // Toasts live in a module-level store, so one test's toast would otherwise show in the next
  toast.remove()
})

describe('useDatasetItemsFeature', () => {
  it('opens the items editor of an empty draft dataset its editor opens, in place of the query', async () => {
    renderDatasetTab(getTarget({}))
    await waitForMenu()

    expect(screen.getByRole('region', ITEMS_EDITOR)).toBeInTheDocument()
    expect(screen.queryByText(QUERY_RESULTS)).not.toBeInTheDocument()
    expect(getEditItemsButton()).not.toBeInTheDocument()
  })

  it.each([
    { shown: 'a dataset with items', options: { items: ITEMS } },
    {
      shown: 'an empty dataset collection',
      options: { entityType: EntityType.datasetcollection },
    },
  ])(
    'shows the query of $shown until Edit Items opens its editor',
    async ({ options }) => {
      renderDatasetTab(getTarget(options))
      await waitForMenu()
      expect(screen.queryByRole('region', ITEMS_EDITOR)).not.toBeInTheDocument()
      expect(screen.getByText(QUERY_RESULTS)).toBeInTheDocument()

      await userEvent.click(getEditItemsButton()!)
      expect(screen.getByRole('region', ITEMS_EDITOR)).toBeInTheDocument()
      expect(screen.queryByText(QUERY_RESULTS)).not.toBeInTheDocument()
      expect(getEditItemsButton()).not.toBeInTheDocument()

      await userEvent.click(
        screen.getByRole('button', { name: 'Close editor' }),
      )
      expect(screen.queryByRole('region', ITEMS_EDITOR)).not.toBeInTheDocument()
      expect(screen.getByText(QUERY_RESULTS)).toBeInTheDocument()
      expect(getEditItemsButton()).toBeInTheDocument()
    },
  )

  it.each([
    {
      when: 'the user can edit only once certified',
      options: { permissions: { canCertifiedUserEdit: false } },
    },
    { when: 'a stable version is shown', options: { isCurrentVersion: false } },
  ])(
    'leaves an empty dataset’s editor closed when $when',
    async ({ options }) => {
      renderDatasetTab(getTarget(options))
      // Whether the editor opens is decided when the tab opens
      expect(await screen.findByText(QUERY_RESULTS)).toBeInTheDocument()
      expect(screen.queryByRole('region', ITEMS_EDITOR)).not.toBeInTheDocument()
    },
  )

  it('tells the app while the items have unsaved changes', async () => {
    const { isEditingStore } = renderDatasetTab(getTarget({}))
    await userEvent.click(
      await screen.findByRole('button', { name: 'Change items' }),
    )
    expect(isEditingStore.getSnapshot()).toBe(true)
  })

  it('closes the editor once the items are saved, offering the schema and a stable version', async () => {
    const target = getTarget({})
    const { toggleSchema, isEditingStore } = renderDatasetTab(target)
    await waitForMenu()
    await userEvent.click(
      await screen.findByRole('button', { name: 'Change items' }),
    )

    await userEvent.click(screen.getByRole('button', { name: 'Save items' }))

    expect(screen.queryByRole('region', ITEMS_EDITOR)).not.toBeInTheDocument()
    expect(isEditingStore.getSnapshot()).toBe(false)
    expect(invalidateEntity).toHaveBeenCalledWith(
      expect.anything(),
      MOCK_CONTEXT_VALUE.keyFactory,
      target.bundle.entity.id,
    )
    const savedToast = (
      await screen.findByText(DATASET_SAVED_MESSAGE)
    ).closest<HTMLElement>('[role="alert"], [role="status"]')!
    expect(
      within(savedToast).getByText(DATASET_SAVED_TITLE),
    ).toBeInTheDocument()

    await userEvent.click(
      within(savedToast).getByRole('button', { name: SHOW_SCHEMA_TEXT }),
    )
    await waitFor(() => expect(toggleSchema).toHaveBeenCalledTimes(1))

    await userEvent.click(
      within(savedToast).getByRole('button', {
        name: DATASET_SAVED_CREATE_STABLE_VERSION,
      }),
    )
    expect(
      await screen.findByRole('dialog', { name: CREATE_STABLE_VERSION_TITLE }),
    ).toBeInTheDocument()
  })

  it('shows the version alert of a dataset, which toggles the version history', async () => {
    function VersionHistoryState({
      target,
    }: {
      target: ReadyEntityPageTarget
    }) {
      const header = useTableHeaderControls(target.isCurrentVersion)
      const { alert } = useDatasetItemsFeature(target, header)
      return (
        <>
          {alert}
          <button onClick={header.headerControls.onToggleVersionHistory}>
            Toggle from the header
          </button>
        </>
      )
    }
    const target = getTarget({ items: ITEMS })
    server.use(getEntityVersionsHandler(REPO_ENDPOINT, []))
    const Wrapper = createWrapper()
    render(
      <Wrapper>
        <MemoryRouter>
          <VersionHistoryState target={target} />
        </MemoryRouter>
      </Wrapper>,
    )

    await userEvent.click(
      await screen.findByRole('button', {
        name: getVersionHistoryButtonText(false),
      }),
    )
    expect(
      screen.getByRole('button', { name: getVersionHistoryButtonText(true) }),
    ).toBeInTheDocument()

    await userEvent.click(
      screen.getByRole('button', { name: 'Toggle from the header' }),
    )
    expect(
      screen.getByRole('button', { name: getVersionHistoryButtonText(false) }),
    ).toBeInTheDocument()
  })
})
