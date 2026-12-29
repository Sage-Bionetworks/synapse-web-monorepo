import { WIKI_PAGE_ACTION_TEXT } from '@/components/Wiki/WikiPageActions/wikiPageActionStates'
import * as WikiPageModule from '@/components/Wiki/WikiPage/WikiPage'
import {
  ALL_ENTITY_ACTION_PERMISSIONS,
  getMockEntityActionBundle,
} from '@/mocks/entity/mockEntityActionBundles'
import { getNoChallengeHandler } from '@/mocks/msw/handlers/challengeHandlers'
import { getEntityBundleHandler } from '@/mocks/msw/handlers/entityHandlers'
import { getCurrentUserCertifiedValidatedHandler } from '@/mocks/msw/handlers/userProfileHandlers'
import { getWikiHeaderTreeHandler } from '@/mocks/msw/handlers/wikiHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { EntityBundle } from '@sage-bionetworks/synapse-types'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router'
import { ReadyEntityPageTarget } from './EntityAreaProps'
import WikiArea from './WikiArea'

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

const wikiPageSpy = vi
  .spyOn(WikiPageModule, 'default')
  .mockImplementation(() => <p>Wiki page</p>)

function getTarget(projectBundle: EntityBundle): ReadyEntityPageTarget {
  return {
    status: 'ready',
    bundle: projectBundle,
    isCurrentVersion: true,
    project: {
      id: projectBundle.entity.id!,
      name: projectBundle.entity.name,
      bundle: projectBundle,
    },
    area: 'wiki',
  }
}

function renderWikiArea(projectBundle: EntityBundle) {
  server.use(
    getEntityBundleHandler(REPO_ENDPOINT, projectBundle),
    getCurrentUserCertifiedValidatedHandler(REPO_ENDPOINT, true, true),
    getNoChallengeHandler(REPO_ENDPOINT),
    http.get(`${REPO_ENDPOINT}/repo/v1/entity/:id/wikikey`, ({ params }) =>
      HttpResponse.json({
        ownerObjectId: params.id,
        ownerObjectType: 'ENTITY',
        wikiPageId: '1',
      }),
    ),
    getWikiHeaderTreeHandler(REPO_ENDPOINT, [
      { id: '1', title: 'Root' },
      { id: '2', title: 'Methods', parentId: '1' },
    ]),
  )
  render(
    <MemoryRouter>
      <WikiArea target={getTarget(projectBundle)} />
    </MemoryRouter>,
    { wrapper: createWrapper() },
  )
}

describe('WikiArea', () => {
  it('reorders the wiki pages from Edit Wiki Page Order until the reordering is done', async () => {
    renderWikiArea(getMockEntityActionBundle(EntityType.project))
    expect(wikiPageSpy).toHaveBeenLastRenderedWithProps(
      expect.objectContaining({ canEdit: true, isReorderingPages: false }),
    )

    await userEvent.click(
      await screen.findByRole('button', { name: 'Tools' }, { timeout: 5000 }),
    )
    await userEvent.click(
      await screen.findByRole('menuitem', {
        name: WIKI_PAGE_ACTION_TEXT.REORDER_WIKI_SUBPAGES,
      }),
    )

    await waitFor(() =>
      expect(wikiPageSpy).toHaveBeenLastRenderedWithProps(
        expect.objectContaining({ isReorderingPages: true }),
      ),
    )

    act(() => wikiPageSpy.mock.lastCall![0].onReorderDone!())

    expect(wikiPageSpy).toHaveBeenLastRenderedWithProps(
      expect.objectContaining({ isReorderingPages: false }),
    )
  })

  it('does not let a user who may not edit the project edit its wiki', () => {
    renderWikiArea(
      getMockEntityActionBundle(EntityType.project, {
        permissions: {
          ...ALL_ENTITY_ACTION_PERMISSIONS,
          canEdit: false,
          canCertifiedUserEdit: false,
        },
      }),
    )

    expect(wikiPageSpy).toHaveBeenLastRenderedWithProps(
      expect.objectContaining({ canEdit: false }),
    )
  })
})
