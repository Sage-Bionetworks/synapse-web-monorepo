import EntityPageActionMenu from '@/components/entity/actions/EntityPageActionMenu'
import { getEntityTypeDisplayName } from '@/components/entity/actions/entityActionStates'
import { ReadyEntityPageTarget } from '@/components/entity/page/areas/EntityAreaProps'
import { useEntityPageActionHost } from '@/components/entity/page/header/useEntityPageActionHost'
import {
  getMockEntityActionBundle,
  MOCK_ENTITY_ACTIONS_PROJECT_ID,
} from '@/mocks/entity/mockEntityActionBundles'
import { getNoChallengeHandler } from '@/mocks/msw/handlers/challengeHandlers'
import { mockFolderEntityHeaders } from '@/mocks/entity/mockEntity'
import { mockNamedEvaluationQueues } from '@/mocks/entity/mockEvaluationQueue'
import {
  getEntityBundleHandler,
  getEntityHeadersHandler,
} from '@/mocks/msw/handlers/entityHandlers'
import { getUpdateEntityHandler } from '@/mocks/msw/handlers/entityMetadataHandlers'
import { getEvaluationsHandler } from '@/mocks/msw/handlers/evaluationHandlers'
import { getCurrentUserCertifiedValidatedHandler } from '@/mocks/msw/handlers/userProfileHandlers'
import { server } from '@/mocks/msw/server'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import * as QueryFilterUtilsModule from '@/synapse-queries/QueryFilterUtils'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { ENTITY_HEADERS, ENTITY_ID, EVALUATION } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { EntityType } from '@sage-bionetworks/synapse-client'
import {
  ENTITY_VIEW_TYPE_MASK_FILE,
  Evaluation,
  EntityBundle,
  UserEntityPermissions,
} from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router'
import {
  getViewScopeActionText,
  useViewScopeFeature,
} from './useViewScopeFeature'
import {
  CLOSE_SCOPE_LABEL,
  EDIT_SCOPE_TEXT,
  EMPTY_SCOPE_TEXT,
  VIEW_SCOPE_TITLE,
} from './ViewScopePanel'

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const SCOPE_FOLDERS = mockFolderEntityHeaders
const SCOPE_QUEUES = mockNamedEvaluationQueues
const SHOW_FILE_VIEW_SCOPE = getViewScopeActionText(
  false,
  getEntityTypeDisplayName(EntityType.entityview, ENTITY_VIEW_TYPE_MASK_FILE),
)
const SHOW_SUBMISSION_VIEW_SCOPE = getViewScopeActionText(
  false,
  getEntityTypeDisplayName(EntityType.submissionview),
)
const SCOPE_ERROR_REASON = 'The scope could not be read'
const invalidateEntity = vi.spyOn(
  QueryFilterUtilsModule,
  'invalidateAllQueriesForEntity',
)

function getViewBundle(
  entityType: typeof EntityType.entityview | typeof EntityType.submissionview,
  scopeIds: string[],
  permissions?: Partial<UserEntityPermissions>,
): EntityBundle {
  const bundle = getMockEntityActionBundle(entityType)
  return {
    ...bundle,
    entity: {
      ...bundle.entity,
      scopeIds,
      viewTypeMask: ENTITY_VIEW_TYPE_MASK_FILE,
    } as EntityBundle['entity'],
    permissions: { ...bundle.permissions, ...permissions },
  }
}

function getTarget(
  bundle: EntityBundle,
  isCurrentVersion = true,
): ReadyEntityPageTarget {
  return {
    status: 'ready',
    bundle,
    versionNumber: isCurrentVersion ? undefined : 1,
    isCurrentVersion,
    project: { id: MOCK_ENTITY_ACTIONS_PROJECT_ID, name: 'Project' },
  }
}

/** What a table's tab composes of the feature: its menu actions, its panel and its dialogs */
function ScopeTab({ target }: { target: ReadyEntityPageTarget }) {
  const { hostActions, panel, dialogs } = useViewScopeFeature(target)
  const host = useEntityPageActionHost(target.project.id)
  return (
    <>
      <EntityPageActionMenu
        entityId={target.bundle.entity.id!}
        isCurrentVersion={target.isCurrentVersion}
        host={host}
        hostActions={hostActions}
      />
      {panel}
      {dialogs}
    </>
  )
}

function renderScopeTab(
  target: ReadyEntityPageTarget,
  scopeQueues: Evaluation[] = SCOPE_QUEUES,
) {
  server.use(
    getEntityBundleHandler(REPO_ENDPOINT, target.bundle),
    getCurrentUserCertifiedValidatedHandler(REPO_ENDPOINT, true, true),
    getNoChallengeHandler(REPO_ENDPOINT),
    getEntityHeadersHandler(REPO_ENDPOINT, SCOPE_FOLDERS),
    getEvaluationsHandler(REPO_ENDPOINT, scopeQueues),
    http.get(`${REPO_ENDPOINT}${ENTITY_ID(':entityId')}`, () =>
      HttpResponse.json(target.bundle.entity),
    ),
    getUpdateEntityHandler(REPO_ENDPOINT),
  )
  const Wrapper = createWrapper()
  render(
    <Wrapper>
      <MemoryRouter>
        <ScopeTab target={target} />
      </MemoryRouter>
    </Wrapper>,
  )
}

function getScopeErrorHandler(method: 'get' | 'post', path: string) {
  return http[method](`${REPO_ENDPOINT}${path}`, () =>
    HttpResponse.json(
      { reason: SCOPE_ERROR_REASON },
      { status: 500, statusText: 'Internal Server Error' },
    ),
  )
}

async function chooseFromTools(name: string) {
  await userEvent.click(
    await screen.findByRole('button', { name: 'Tools' }, { timeout: 5000 }),
  )
  await userEvent.click(await screen.findByRole('menuitem', { name }))
}

beforeEach(() => {
  invalidateEntity.mockClear()
})

describe('useViewScopeFeature', () => {
  it("shows and hides an entity view's containers from the menu", async () => {
    renderScopeTab(
      getTarget(
        getViewBundle(
          EntityType.entityview,
          SCOPE_FOLDERS.map(folder => folder.id),
        ),
      ),
    )
    expect(
      screen.queryByRole('region', { name: VIEW_SCOPE_TITLE }),
    ).not.toBeInTheDocument()

    await chooseFromTools(SHOW_FILE_VIEW_SCOPE)
    const panel = await screen.findByRole('region', { name: VIEW_SCOPE_TITLE })
    expect(await within(panel).findAllByRole('link')).toHaveLength(
      SCOPE_FOLDERS.length,
    )
    for (const folder of SCOPE_FOLDERS) {
      const link = within(panel).getByRole('link', { name: folder.name })
      expect(link).toHaveAttribute('href', `/Synapse:${folder.id}`)
      expect(link).toHaveAttribute('target', '_blank')
      expect(within(panel).getByText(`(${folder.id})`)).toBeInTheDocument()
    }

    await chooseFromTools(
      getViewScopeActionText(
        true,
        getEntityTypeDisplayName(
          EntityType.entityview,
          ENTITY_VIEW_TYPE_MASK_FILE,
        ),
      ),
    )
    await waitFor(() =>
      expect(
        screen.queryByRole('region', { name: VIEW_SCOPE_TITLE }),
      ).not.toBeInTheDocument(),
    )
  })

  it('closes the scope with its close button', async () => {
    renderScopeTab(getTarget(getViewBundle(EntityType.entityview, [])))
    await chooseFromTools(SHOW_FILE_VIEW_SCOPE)
    const panel = await screen.findByRole('region', { name: VIEW_SCOPE_TITLE })
    expect(within(panel).getByText(EMPTY_SCOPE_TEXT)).toBeInTheDocument()

    await userEvent.click(
      within(panel).getByRole('button', { name: CLOSE_SCOPE_LABEL }),
    )

    expect(
      screen.queryByRole('region', { name: VIEW_SCOPE_TITLE }),
    ).not.toBeInTheDocument()
  })

  it("lists a submission view's evaluation queues", async () => {
    renderScopeTab(
      getTarget(
        getViewBundle(
          EntityType.submissionview,
          SCOPE_QUEUES.map(queue => queue.id!),
        ),
      ),
    )
    await chooseFromTools(SHOW_SUBMISSION_VIEW_SCOPE)
    const panel = await screen.findByRole('region', { name: VIEW_SCOPE_TITLE })
    expect(
      await within(panel).findByText(SCOPE_QUEUES[0].name!),
    ).toBeInTheDocument()
    for (const queue of SCOPE_QUEUES) {
      expect(within(panel).getByText(queue.name!)).toBeInTheDocument()
    }
  })

  it('shows an error when the containers of the scope cannot be read', async () => {
    renderScopeTab(
      getTarget(getViewBundle(EntityType.entityview, [SCOPE_FOLDERS[0].id])),
    )
    server.use(getScopeErrorHandler('post', ENTITY_HEADERS))
    await chooseFromTools(SHOW_FILE_VIEW_SCOPE)
    const panel = await screen.findByRole('region', { name: VIEW_SCOPE_TITLE })
    expect(
      await within(panel).findByText(SCOPE_ERROR_REASON, { exact: false }),
    ).toBeInTheDocument()
    expect(within(panel).queryByRole('link')).not.toBeInTheDocument()
  })

  it('shows an error when the evaluation queues of the scope cannot be read', async () => {
    renderScopeTab(
      getTarget(
        getViewBundle(
          EntityType.submissionview,
          SCOPE_QUEUES.map(queue => queue.id!),
        ),
      ),
    )
    server.use(getScopeErrorHandler('get', EVALUATION))
    await chooseFromTools(SHOW_SUBMISSION_VIEW_SCOPE)
    const panel = await screen.findByRole('region', { name: VIEW_SCOPE_TITLE })
    expect(
      await within(panel).findByText(SCOPE_ERROR_REASON, { exact: false }),
    ).toBeInTheDocument()
    expect(within(panel).queryByText(SCOPE_QUEUES[0].name!)).toBeNull()
  })

  it('lists every evaluation queue of a scope too long for one page', async () => {
    const queues = Array.from(
      { length: 51 },
      (_, i) => ({ id: `${9700000 + i}`, name: `Queue ${i}` }) as Evaluation,
    )
    const evaluationOffsets: (string | null)[] = []
    const recordEvaluationRequest = ({ request }: { request: Request }) => {
      const url = new URL(request.url)
      if (url.pathname.endsWith(EVALUATION)) {
        evaluationOffsets.push(url.searchParams.get('offset'))
      }
    }
    server.events.on('request:start', recordEvaluationRequest)
    try {
      renderScopeTab(
        getTarget(
          getViewBundle(
            EntityType.submissionview,
            queues.map(queue => queue.id!),
          ),
        ),
        queues,
      )
      await chooseFromTools(SHOW_SUBMISSION_VIEW_SCOPE)
      const panel = await screen.findByRole('region', {
        name: VIEW_SCOPE_TITLE,
      })
      expect(
        await within(panel).findByText(queues.at(-1)!.name!),
      ).toBeInTheDocument()
      for (const queue of queues) {
        expect(within(panel).getByText(queue.name!)).toBeInTheDocument()
      }
      expect(evaluationOffsets).toEqual(['0', '50'])
    } finally {
      server.events.removeListener('request:start', recordEvaluationRequest)
    }
  })

  it('opens the scope editor for an editor, and reloads the view once the scope is saved', async () => {
    const bundle = getViewBundle(EntityType.entityview, [SCOPE_FOLDERS[0].id])
    renderScopeTab(getTarget(bundle))
    await chooseFromTools(SHOW_FILE_VIEW_SCOPE)
    const panel = await screen.findByRole('region', { name: VIEW_SCOPE_TITLE })

    await userEvent.click(
      within(panel).getByRole('button', { name: EDIT_SCOPE_TEXT }),
    )
    await userEvent.click(
      within(
        await screen.findByRole('dialog', { name: EDIT_SCOPE_TEXT }),
      ).getByRole('button', { name: 'Cancel' }),
    )
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: EDIT_SCOPE_TEXT }),
      ).not.toBeInTheDocument(),
    )
    expect(invalidateEntity).not.toHaveBeenCalled()

    await userEvent.click(
      within(panel).getByRole('button', { name: EDIT_SCOPE_TEXT }),
    )
    const editor = await screen.findByRole('dialog', { name: EDIT_SCOPE_TEXT })
    const save = within(editor).getByRole('button', { name: 'Save' })
    await waitFor(() => expect(save).toBeEnabled())
    await userEvent.click(save)

    // The editor's save reloads what it changed; the page then reloads everything shown of the view
    await waitFor(() => expect(invalidateEntity).toHaveBeenCalledTimes(2))
    expect(invalidateEntity).toHaveBeenLastCalledWith(
      expect.anything(),
      MOCK_CONTEXT_VALUE.keyFactory,
      bundle.entity.id,
    )
    expect(
      screen.queryByRole('dialog', { name: EDIT_SCOPE_TEXT }),
    ).not.toBeInTheDocument()
  })

  it.each([
    {
      when: 'the user can edit only once certified',
      permissions: { canCertifiedUserEdit: false },
      isCurrentVersion: true,
    },
    {
      when: 'an old version is shown',
      permissions: {},
      isCurrentVersion: false,
    },
  ])(
    'offers no Edit Scope when $when',
    async ({ permissions, isCurrentVersion }) => {
      renderScopeTab(
        getTarget(
          getViewBundle(EntityType.entityview, [], permissions),
          isCurrentVersion,
        ),
      )
      await chooseFromTools(SHOW_FILE_VIEW_SCOPE)
      const panel = await screen.findByRole('region', {
        name: VIEW_SCOPE_TITLE,
      })
      expect(
        within(panel).queryByRole('button', { name: EDIT_SCOPE_TEXT }),
      ).not.toBeInTheDocument()
    },
  )
})
