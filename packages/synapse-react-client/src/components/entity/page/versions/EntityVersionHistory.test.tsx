import { CERTIFICATION_REQUIRED_TITLE } from '@/components/entity/actions/CertificationRequiredDialog'
import { DELETE_ENTITY_BUTTON_TEXT } from '@/components/entity/actions/dialogs/DeleteEntityDialog'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { ALL_ENTITY_ACTION_PERMISSIONS } from '@/mocks/entity/mockEntityActionBundles'
import { getDoiAssociationHandler } from '@/mocks/msw/handlers/doiHandlers'
import {
  getDeleteEntityVersionHandler,
  getEntityVersionsHandler,
  getVersionsPage,
} from '@/mocks/msw/handlers/entityHandlers'
import { getUpdateEntityHandler } from '@/mocks/msw/handlers/entityMetadataHandlers'
import { server } from '@/mocks/msw/server'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { ENTITY_ID, ENTITY_ID_VERSIONS } from '@/utils/APIConstants'
import { formatDate } from '@/utils/functions/DateFormatter'
import {
  convertToConcreteEntityType,
  isTableType,
  isVersionableEntityType,
} from '@/utils/functions/EntityTypeUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { EntityType } from '@sage-bionetworks/synapse-client'
import {
  Entity,
  UserEntityPermissions,
  VersionableEntity,
  VersionInfo,
} from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import dayjs from 'dayjs'
import { http, HttpHandler, HttpResponse } from 'msw'
import { MemoryRouter, useLocation } from 'react-router'
import {
  EDIT_VERSION_INFO_TITLE,
  getVersionInfoUpdatedMessage,
  VERSION_LABEL_LABEL,
} from './EditVersionInfoDialog'
import EntityVersionHistory, {
  CLOSE_VERSION_HISTORY_LABEL,
  CONFIRM_DELETE_VERSION_MESSAGE,
  DOI_ORG,
  EntityVersionHistoryProps,
  getDeleteVersionLabel,
  getVersionDeletedMessage,
  GO_TO_CURRENT_VERSION,
  GO_TO_DRAFT_VERSION,
  MORE_VERSIONS_BUTTON_TEXT,
  NO_VERSIONS_FOUND,
  VERSION_HISTORY_PAGE_SIZE,
} from './EntityVersionHistory'

vi.mock(
  import('@/components/ToastMessage/ToastMessage'),
  async importOriginal => ({
    ...(await importOriginal()),
    displayToast: vi.fn(),
  }),
)
const mockDisplayToast = vi.mocked(displayToast)

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const ENTITY_ID_VALUE = 'syn100'
const ENTITY_NAME = 'My Entity'
const LATEST_VERSION = 3
const START_PATH = '/start'

function getVersionInfo(versionNumber: number): VersionInfo {
  return {
    id: ENTITY_ID_VALUE,
    versionNumber,
    versionLabel: `label ${versionNumber}`,
    versionComment: `comment ${versionNumber}`,
    modifiedBy: String(MOCK_USER_ID),
    modifiedByPrincipalId: String(MOCK_USER_ID),
    modifiedOn: `2021-03-0${versionNumber}T11:31:24.521Z`,
    isLatestVersion: versionNumber === LATEST_VERSION,
    contentSize: String(1024 * versionNumber),
    contentMd5: `md5-of-version-${versionNumber}`,
  }
}

// Newest first, as Synapse lists them
const VERSIONS = [3, 2, 1].map(getVersionInfo)

function getEntityAtVersion(
  entityType: EntityType,
  versionNumber: number,
): Entity & Omit<VersionableEntity, 'concreteType'> {
  return {
    id: ENTITY_ID_VALUE,
    name: ENTITY_NAME,
    etag: 'etag',
    parentId: 'syn1',
    concreteType: convertToConcreteEntityType(entityType),
    versionNumber,
    versionLabel: `label ${versionNumber}`,
    versionComment: `comment ${versionNumber}`,
    isLatestVersion: versionNumber === LATEST_VERSION,
  }
}

// Edit Version Info reads the current entity before saving it
function registerCurrentEntityHandler() {
  server.use(
    http.get(`${REPO_ENDPOINT}${ENTITY_ID(':id')}`, () =>
      HttpResponse.json(getEntityAtVersion(EntityType.file, LATEST_VERSION)),
    ),
  )
}

function Location() {
  const location = useLocation()
  return <p>{`Location: ${location.pathname}`}</p>
}

function renderHistory(
  props: Partial<EntityVersionHistoryProps> = {},
  {
    versions = VERSIONS,
    pageSize,
    versionsHandler = getEntityVersionsHandler(
      REPO_ENDPOINT,
      versions,
      pageSize,
    ),
  }: {
    versions?: VersionInfo[]
    pageSize?: number
    versionsHandler?: HttpHandler
  } = {},
) {
  const entityType = props.entityType ?? EntityType.file
  const shownVersion = props.versionNumber ?? LATEST_VERSION
  server.use(versionsHandler)
  render(
    <MemoryRouter initialEntries={[START_PATH]}>
      <EntityVersionHistory
        entity={
          getEntityAtVersion(entityType, shownVersion) as VersionableEntity
        }
        entityType={entityType}
        isCurrentVersion={shownVersion === LATEST_VERSION}
        permissions={ALL_ENTITY_ACTION_PERMISSIONS}
        {...props}
      />
      <Location />
    </MemoryRouter>,
    { wrapper: createWrapper() },
  )
  return { user: userEvent.setup() }
}

async function findVersionRow(versionNumber: number) {
  const cell = await screen.findByRole('cell', {
    name: String(versionNumber),
  })
  return cell.closest('tr')!
}

describe('EntityVersionHistory', () => {
  it('lists the versions newest first, highlighting the current one without linking it', async () => {
    renderHistory()

    const rows = await screen.findAllByRole('row')
    expect(rows).toHaveLength(VERSIONS.length + 1)
    const [, current, second, first] = rows
    expect(current).toHaveAttribute('aria-current', 'true')
    for (const unlinked of ['3', 'label 3']) {
      expect(
        within(current).queryByRole('link', { name: unlinked }),
      ).not.toBeInTheDocument()
    }
    within(current).getByText('label 3')
    within(current).getByText('3 KB')
    within(current).getByText('comment 3')
    within(current).getByText(formatDate(dayjs(VERSIONS[0].modifiedOn), 'l'))
    within(current).getByLabelText('md5-of-version-3')

    expect(second).not.toHaveAttribute('aria-current')
    expect(within(second).getByRole('link', { name: '2' })).toHaveAttribute(
      'href',
      '/Synapse:syn100.2',
    )
    expect(
      within(second).getByRole('link', { name: 'label 2' }),
    ).toHaveAttribute('href', '/Synapse:syn100.2')
    within(first).getByRole('link', { name: '1' })
    expect(screen.queryByText(GO_TO_CURRENT_VERSION)).not.toBeInTheDocument()
  })

  it('highlights the version the page shows and links to the current version', async () => {
    renderHistory({ versionNumber: 1 })

    expect(await findVersionRow(1)).toHaveAttribute('aria-current', 'true')
    expect(
      await screen.findByRole('link', { name: GO_TO_CURRENT_VERSION }),
    ).toHaveAttribute('href', '/Synapse:syn100')
    const current = await screen.findByRole('link', { name: 'label 3' })
    expect(current.closest('tr')).not.toHaveAttribute('aria-current')
    // Only the current version's info can be edited
    expect(
      screen.queryByRole('button', { name: EDIT_VERSION_INFO_TITLE }),
    ).not.toBeInTheDocument()
  })

  it('links an older dataset version to the draft, and shows no file columns', async () => {
    renderHistory({ entityType: EntityType.dataset, versionNumber: 2 })

    expect(
      await screen.findByRole('link', { name: GO_TO_DRAFT_VERSION }),
    ).toHaveAttribute('href', '/Synapse:syn100.draft/datasets/')
    expect(
      await screen.findByRole('link', { name: 'label 3' }),
    ).toHaveAttribute('href', '/Synapse:syn100.3/datasets/')
    expect(
      screen.queryByRole('columnheader', { name: 'Size' }),
    ).not.toBeInTheDocument()
  })

  it('does not take the newest version of a table to be the one the page shows, nor edit its info', async () => {
    renderHistory({ entityType: EntityType.table })

    const newest = await findVersionRow(3)
    expect(newest).not.toHaveAttribute('aria-current')
    expect(within(newest).getByRole('link', { name: '3' })).toHaveAttribute(
      'href',
      '/Synapse:syn100.3/tables/',
    )
    await screen.findByRole('button', { name: getDeleteVersionLabel(3) })
    expect(
      screen.queryByRole('button', { name: EDIT_VERSION_INFO_TITLE }),
    ).not.toBeInTheDocument()
  })

  it.each(Object.values(EntityType).filter(isVersionableEntityType))(
    'shows size and md5 only for a version of a file-like %s',
    async entityType => {
      renderHistory({ entityType })

      await findVersionRow(2)
      for (const column of ['Size', 'md5']) {
        expect(
          screen.queryByRole('columnheader', { name: column }) != null,
        ).toBe(!isTableType(entityType))
      }
    },
  )

  it('loads more versions on request', async () => {
    const { user } = renderHistory({}, { pageSize: 2 })

    await findVersionRow(2)
    expect(screen.queryByRole('cell', { name: '1' })).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: MORE_VERSIONS_BUTTON_TEXT }),
    )

    await findVersionRow(1)
    expect(
      screen.queryByRole('button', { name: MORE_VERSIONS_BUTTON_TEXT }),
    ).not.toBeInTheDocument()
  })

  it(`fetches versions ${VERSION_HISTORY_PAGE_SIZE} at a time`, async () => {
    const requestedLimits: (string | null)[] = []
    const versionsHandler = http.get(
      `${REPO_ENDPOINT}${ENTITY_ID_VERSIONS(':entityId')}`,
      ({ request }) => {
        requestedLimits.push(new URL(request.url).searchParams.get('limit'))
        return HttpResponse.json(getVersionsPage(request, VERSIONS))
      },
    )
    renderHistory({}, { versionsHandler })

    await findVersionRow(1)
    expect(requestedLimits).toEqual([String(VERSION_HISTORY_PAGE_SIZE)])
  })

  it('says when there are no versions', async () => {
    renderHistory({}, { versions: [] })
    await screen.findByText(NO_VERSIONS_FOUND)
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it("shows a version's DOI", async () => {
    server.use(
      getDoiAssociationHandler(REPO_ENDPOINT, [
        {
          objectId: ENTITY_ID_VALUE,
          objectVersion: 2,
          doiUri: '10.7303/syn100.2',
        },
      ]),
    )
    renderHistory()

    const row = await findVersionRow(2)
    expect(
      await within(row).findByRole('link', {
        name: `${DOI_ORG}10.7303/syn100.2`,
      }),
    ).toHaveAttribute('href', `${DOI_ORG}10.7303/syn100.2`)
  })

  it('edits the label and comment of the current version', async () => {
    const updateRequest = vi.fn()
    server.use(getUpdateEntityHandler(REPO_ENDPOINT, updateRequest))
    registerCurrentEntityHandler()
    const { user } = renderHistory()

    await user.click(
      await screen.findByRole('button', { name: EDIT_VERSION_INFO_TITLE }),
    )
    const dialog = await screen.findByRole('dialog')
    const label = within(dialog).getByRole('textbox', {
      name: VERSION_LABEL_LABEL,
    })
    expect(label).toHaveValue('label 3')
    await user.clear(label)
    await user.type(label, 'release')
    await user.click(within(dialog).getByRole('button', { name: 'OK' }))

    await waitFor(() =>
      expect(updateRequest).toHaveBeenCalledWith(
        expect.objectContaining({
          id: ENTITY_ID_VALUE,
          versionLabel: 'release',
          versionComment: 'comment 3',
        }),
      ),
    )
    expect(mockDisplayToast).toHaveBeenCalledWith(
      getVersionInfoUpdatedMessage(ENTITY_NAME),
      'info',
    )
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
  })

  it('closes Edit Version Info without saving when nothing changed', async () => {
    const updateRequest = vi.fn()
    server.use(getUpdateEntityHandler(REPO_ENDPOINT, updateRequest))
    const { user } = renderHistory()

    await user.click(
      await screen.findByRole('button', { name: EDIT_VERSION_INFO_TITLE }),
    )
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'OK' }))

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(updateRequest).not.toHaveBeenCalled()
  })

  it('shows why updating the version info failed and stays open', async () => {
    const reason = 'The version label is taken'
    server.use(
      http.put(`${REPO_ENDPOINT}${ENTITY_ID(':id')}`, () =>
        HttpResponse.json({ reason }, { status: 409 }),
      ),
    )
    registerCurrentEntityHandler()
    const { user } = renderHistory()

    await user.click(
      await screen.findByRole('button', { name: EDIT_VERSION_INFO_TITLE }),
    )
    const dialog = await screen.findByRole('dialog')
    await user.type(
      within(dialog).getByRole('textbox', { name: VERSION_LABEL_LABEL }),
      ' renamed',
    )
    await user.click(within(dialog).getByRole('button', { name: 'OK' }))

    expect(await within(dialog).findByText(reason)).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(mockDisplayToast).not.toHaveBeenCalled()
  })

  it('asks an uncertified user to become certified before editing version info', async () => {
    const permissions: UserEntityPermissions = {
      ...ALL_ENTITY_ACTION_PERMISSIONS,
      isCertificationRequired: true,
      isCertifiedUser: false,
    }
    const { user } = renderHistory({ permissions })

    await user.click(
      await screen.findByRole('button', { name: EDIT_VERSION_INFO_TITLE }),
    )

    await screen.findByRole('heading', { name: CERTIFICATION_REQUIRED_TITLE })
    expect(
      screen.queryByRole('textbox', { name: VERSION_LABEL_LABEL }),
    ).not.toBeInTheDocument()
  })

  it('offers no edit or delete to a user who cannot edit', async () => {
    renderHistory({
      permissions: {
        ...ALL_ENTITY_ACTION_PERMISSIONS,
        canCertifiedUserEdit: false,
      },
    })

    await findVersionRow(2)
    expect(
      screen.queryByRole('button', { name: getDeleteVersionLabel(2) }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: EDIT_VERSION_INFO_TITLE }),
    ).not.toBeInTheDocument()
  })

  it('deletes a version the page does not show and stays on the page', async () => {
    const deleteRequest = vi.fn()
    server.use(
      getDeleteEntityVersionHandler(REPO_ENDPOINT, {
        onRequest: deleteRequest,
      }),
    )
    const { user } = renderHistory()

    await user.click(
      await screen.findByRole('button', { name: getDeleteVersionLabel(2) }),
    )
    const dialog = await screen.findByRole('dialog')
    within(dialog).getByText(CONFIRM_DELETE_VERSION_MESSAGE)
    await user.click(
      within(dialog).getByRole('button', { name: DELETE_ENTITY_BUTTON_TEXT }),
    )

    await waitFor(() =>
      expect(mockDisplayToast).toHaveBeenCalledWith(
        getVersionDeletedMessage(2, ENTITY_ID_VALUE),
        'info',
      ),
    )
    expect(deleteRequest).toHaveBeenCalledWith(ENTITY_ID_VALUE, 2)
    screen.getByText(`Location: ${START_PATH}`)
  })

  it.each([
    {
      entityType: EntityType.file,
      versionNumber: 1,
      expectedPath: '/Synapse:syn100',
    },
    {
      entityType: EntityType.file,
      versionNumber: undefined,
      expectedPath: '/Synapse:syn100',
    },
    {
      entityType: EntityType.dataset,
      versionNumber: 1,
      expectedPath: '/Synapse:syn100.draft/datasets/',
    },
  ])(
    'goes to $expectedPath after deleting the version a $entityType page shows ($versionNumber)',
    async ({ entityType, versionNumber, expectedPath }) => {
      server.use(getDeleteEntityVersionHandler(REPO_ENDPOINT))
      const { user } = renderHistory({ entityType, versionNumber })
      const shownVersion = versionNumber ?? LATEST_VERSION

      await user.click(
        await screen.findByRole('button', {
          name: getDeleteVersionLabel(shownVersion),
        }),
      )
      await user.click(
        await screen.findByRole('button', { name: DELETE_ENTITY_BUTTON_TEXT }),
      )

      expect(
        await screen.findByText(`Location: ${expectedPath}`),
      ).toBeInTheDocument()
    },
  )

  it('cancels deleting a version', async () => {
    const deleteRequest = vi.fn()
    server.use(
      getDeleteEntityVersionHandler(REPO_ENDPOINT, {
        onRequest: deleteRequest,
      }),
    )
    const { user } = renderHistory()

    await user.click(
      await screen.findByRole('button', { name: getDeleteVersionLabel(2) }),
    )
    await user.click(await screen.findByRole('button', { name: 'Cancel' }))

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(deleteRequest).not.toHaveBeenCalled()
  })

  it('shows why deleting a version failed', async () => {
    server.use(
      getDeleteEntityVersionHandler(REPO_ENDPOINT, {
        status: 403,
        reason: 'Not allowed',
      }),
    )
    const { user } = renderHistory()

    await user.click(
      await screen.findByRole('button', { name: getDeleteVersionLabel(2) }),
    )
    await user.click(
      await screen.findByRole('button', { name: DELETE_ENTITY_BUTTON_TEXT }),
    )

    expect(await screen.findByText('Not allowed')).toBeInTheDocument()
    screen.getByText(`Location: ${START_PATH}`)
  })

  it('closes when the host lets it', async () => {
    const onClose = vi.fn()
    const { user } = renderHistory({ onClose })

    await user.click(
      screen.getByRole('button', { name: CLOSE_VERSION_HISTORY_LABEL }),
    )
    expect(onClose).toHaveBeenCalled()
  })

  it('has no close button without a host handler', async () => {
    renderHistory()
    await findVersionRow(2)
    expect(
      screen.queryByRole('button', { name: CLOSE_VERSION_HISTORY_LABEL }),
    ).not.toBeInTheDocument()
  })
})
