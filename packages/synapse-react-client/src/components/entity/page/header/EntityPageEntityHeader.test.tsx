import * as EntityVersionHistoryModule from '@/components/entity/page/versions/EntityVersionHistory'
import * as EntitySidebarModule from '@/components/EntitySidebar/EntitySidebar'
import {
  getMockEntityActionBundle,
  MOCK_ENTITY_ACTIONS_PROJECT_ID,
} from '@/mocks/entity/mockEntityActionBundles'
import { getNoChallengeHandler } from '@/mocks/msw/handlers/challengeHandlers'
import { getEntityBundleHandler } from '@/mocks/msw/handlers/entityHandlers'
import { getCurrentUserCertifiedValidatedHandler } from '@/mocks/msw/handlers/userProfileHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { DEFAULT_ENTITY_ACTION_TEXT } from '@/components/entity/actions/defaultActionConfigurations'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { EntityBundle } from '@sage-bionetworks/synapse-types'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import EntityPageEntityHeader, {
  EntityPageEntityHeaderProps,
} from './EntityPageEntityHeader'

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const VERSION_HISTORY_REGION = { name: 'Version history' }

vi.spyOn(EntityVersionHistoryModule, 'default').mockImplementation(() => (
  <section aria-label={VERSION_HISTORY_REGION.name} />
))
vi.spyOn(EntitySidebarModule, 'default').mockImplementation(() => (
  <aside aria-label="Entity sidebar" />
))

function renderHeader(
  bundle: EntityBundle,
  props: Partial<EntityPageEntityHeaderProps> = {},
) {
  server.use(
    getEntityBundleHandler(REPO_ENDPOINT, bundle),
    getCurrentUserCertifiedValidatedHandler(REPO_ENDPOINT, true, true),
    getNoChallengeHandler(REPO_ENDPOINT),
  )
  const Wrapper = createWrapper()
  return render(
    <Wrapper>
      <MemoryRouter>
        <EntityPageEntityHeader
          bundle={bundle}
          projectId={MOCK_ENTITY_ACTIONS_PROJECT_ID}
          isCurrentVersion
          area="files"
          {...props}
        />
      </MemoryRouter>
    </Wrapper>,
  )
}

describe('EntityPageEntityHeader', () => {
  const fileBundle = getMockEntityActionBundle(EntityType.file)
  const folderBundle = getMockEntityActionBundle(EntityType.folder)

  it('shows the path, title and sidebar of a file', async () => {
    renderHeader(fileBundle)
    expect(
      await screen.findByRole('link', { name: 'Files' }),
    ).toBeInTheDocument()
    expect(await screen.findAllByText(fileBundle.entity.name)).not.toHaveLength(
      0,
    )
    expect(EntitySidebarModule.default).toHaveBeenRenderedWithProps({
      entityId: fileBundle.entity.id!,
      versionNumber: undefined,
    })
  })

  it("shows what the tab shows of the entity before the entity's sidebar", async () => {
    renderHeader(fileBundle, { children: <p>Tab content</p> })

    const tabContent = await screen.findByText('Tab content')
    expect(tabContent).toBeVisible()
    const sidebar = screen.getByRole('complementary', {
      name: 'Entity sidebar',
    })
    expect(
      tabContent.compareDocumentPosition(sidebar) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('hides the version history of the current version until toggled', async () => {
    renderHeader(fileBundle)
    const versionInfo = await screen.findByText('V1 (Current)')
    expect(screen.queryByRole('region', VERSION_HISTORY_REGION)).toBeNull()

    await userEvent.click(versionInfo)
    expect(EntityVersionHistoryModule.default).toHaveBeenRenderedWithProps(
      expect.objectContaining({
        entity: fileBundle.entity,
        entityType: EntityType.file,
        versionNumber: undefined,
        isCurrentVersion: true,
        permissions: fileBundle.permissions,
      }),
    )

    await userEvent.click(versionInfo)
    expect(screen.queryByRole('region', VERSION_HISTORY_REGION)).toBeNull()
  })

  it('shows the version history of an old version', async () => {
    const oldVersion = getMockEntityActionBundle(EntityType.file, {
      entity: {
        ...fileBundle.entity,
        isLatestVersion: false,
      } as EntityBundle['entity'],
    })
    renderHeader(oldVersion, { versionNumber: 1, isCurrentVersion: false })
    expect(
      await screen.findByRole('region', VERSION_HISTORY_REGION),
    ).toBeInTheDocument()
  })

  it('never shows version history for a folder', async () => {
    renderHeader(folderBundle, { isCurrentVersion: false })
    await screen.findByRole('link', { name: 'Files' })
    expect(screen.queryByRole('region', VERSION_HISTORY_REGION)).toBeNull()
  })

  it("toggles the version history from the menu's Version History item", async () => {
    renderHeader(fileBundle)
    await userEvent.click(
      await screen.findByRole('button', { name: 'Tools' }, { timeout: 5000 }),
    )
    await userEvent.click(
      await screen.findByRole('menuitem', {
        name: DEFAULT_ENTITY_ACTION_TEXT.SHOW_VERSION_HISTORY,
      }),
    )
    expect(
      await screen.findByRole('region', VERSION_HISTORY_REGION),
    ).toBeInTheDocument()
  })

  it('offers no Version History item for a folder', async () => {
    renderHeader(folderBundle)
    await userEvent.click(
      await screen.findByRole('button', { name: 'Tools' }, { timeout: 5000 }),
    )
    expect(await screen.findAllByRole('menuitem')).not.toHaveLength(0)
    expect(
      screen.queryByRole('menuitem', {
        name: DEFAULT_ENTITY_ACTION_TEXT.SHOW_VERSION_HISTORY,
      }),
    ).not.toBeInTheDocument()
  })

  it('shows the version history the page controls, asking the page to toggle it', async () => {
    const onToggleVersionHistory = vi.fn()
    renderHeader(fileBundle, {
      isVersionHistoryShown: true,
      onToggleVersionHistory,
    })
    expect(
      await screen.findByRole('region', VERSION_HISTORY_REGION),
    ).toBeInTheDocument()

    await userEvent.click(await screen.findByText('V1 (Current)'))
    expect(onToggleVersionHistory).toHaveBeenCalledTimes(1)
    // The page decides; until it does, the history stays shown
    expect(
      screen.getByRole('region', VERSION_HISTORY_REGION),
    ).toBeInTheDocument()

    act(() =>
      vi.mocked(EntityVersionHistoryModule.default).mock.lastCall![0]
        .onClose!(),
    )
    expect(onToggleVersionHistory).toHaveBeenCalledTimes(2)
  })

  it('hides the version history of an old version when the page says so', async () => {
    renderHeader(fileBundle, {
      versionNumber: 1,
      isCurrentVersion: false,
      isVersionHistoryShown: false,
      onToggleVersionHistory: vi.fn(),
    })
    await screen.findByRole('link', { name: 'Files' })
    expect(screen.queryByRole('region', VERSION_HISTORY_REGION)).toBeNull()
  })
})
