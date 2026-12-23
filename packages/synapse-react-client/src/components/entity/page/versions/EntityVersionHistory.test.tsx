import { getDoiAssociationHandler } from '@/mocks/msw/handlers/doiHandlers'
import {
  getEntityVersionsHandler,
  getVersionsPage,
} from '@/mocks/msw/handlers/entityHandlers'
import { server } from '@/mocks/msw/server'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { ENTITY_ID_VERSIONS } from '@/utils/APIConstants'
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
  VersionableEntity,
  VersionInfo,
} from '@sage-bionetworks/synapse-types'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import dayjs from 'dayjs'
import { http, HttpHandler, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router'
import EntityVersionHistory, {
  CLOSE_VERSION_HISTORY_LABEL,
  DOI_ORG,
  EntityVersionHistoryProps,
  GO_TO_CURRENT_VERSION,
  GO_TO_DRAFT_VERSION,
  MORE_VERSIONS_BUTTON_TEXT,
  NO_VERSIONS_FOUND,
  VERSION_HISTORY_PAGE_SIZE,
} from './EntityVersionHistory'

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const ENTITY_ID_VALUE = 'syn100'
const ENTITY_NAME = 'My Entity'
const LATEST_VERSION = 3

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
    <MemoryRouter>
      <EntityVersionHistory
        entity={
          getEntityAtVersion(entityType, shownVersion) as VersionableEntity
        }
        entityType={entityType}
        isCurrentVersion={shownVersion === LATEST_VERSION}
        {...props}
      />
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

  it('does not take the newest version of a table to be the one the page shows', async () => {
    renderHistory({ entityType: EntityType.table })

    const newest = await findVersionRow(3)
    expect(newest).not.toHaveAttribute('aria-current')
    expect(within(newest).getByRole('link', { name: '3' })).toHaveAttribute(
      'href',
      '/Synapse:syn100.3/tables/',
    )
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
