import { server } from '@/mocks/msw/server'
import {
  createWrapper,
  createWrapperAndQueryClient,
} from '@/testutils/TestingLibraryUtils'
import { ENTITY_BUNDLE_V2, ENTITY_ID } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  DATASET_CONCRETE_TYPE_VALUE,
  EntityHeader,
  EntityRefCollectionView,
} from '@sage-bionetworks/synapse-types'
import { CellContext } from '@tanstack/react-table'
import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { mockAllIsIntersecting } from 'react-intersection-observer/test-utils'
import * as UserBadgeModule from '../../UserCard/UserBadge'
import { EntityBundleRow } from '../EntityTreeTable'
import { CreatedByCell } from './CreatedByCell'
import { EntityTypeNameCell } from './EntityTypeNameCell'
import { ItemCountCell } from './ItemCountCell'

const BACKEND = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const DATASET_ID = 'syn42'
const CREATOR_ID = '3350396'

const userBadge = vi
  .spyOn(UserBadgeModule, 'UserBadge')
  .mockImplementation(({ userId }) => <span>{`User ${userId}`}</span>)

const DRAFT_VERSION = 3

function getCellContext(
  header: Partial<EntityHeader>,
): CellContext<EntityBundleRow, unknown> {
  const row: EntityBundleRow = {
    entityId: DATASET_ID,
    entityHeader: {
      id: DATASET_ID,
      name: 'My dataset',
      type: DATASET_CONCRETE_TYPE_VALUE,
      createdBy: CREATOR_ID,
      ...header,
    } as EntityHeader,
    depth: 0,
    isLeaf: true,
    // A child's header names its current version, which is the draft
    versionNumber: DRAFT_VERSION,
  }
  return { row: { original: row } } as CellContext<EntityBundleRow, unknown>
}

function mockDataset(items: EntityRefCollectionView['items']) {
  const bundleRequests: string[] = []
  const entityRequests: string[] = []
  server.use(
    http.post(
      `${BACKEND}${ENTITY_BUNDLE_V2(':id', ':version')}`,
      ({ params, request }) => {
        bundleRequests.push(request.url)
        return params.id === DATASET_ID &&
          params.version === String(DRAFT_VERSION)
          ? HttpResponse.json({
              entity: {
                id: DATASET_ID,
                concreteType: DATASET_CONCRETE_TYPE_VALUE,
                items,
              },
            })
          : HttpResponse.json({ reason: 'Not found' }, { status: 404 })
      },
    ),
    http.get(`${BACKEND}${ENTITY_ID(':id')}`, ({ request }) => {
      entityRequests.push(request.url)
      return HttpResponse.json({ reason: 'Not found' }, { status: 404 })
    }),
  )
  return { bundleRequests, entityRequests }
}

describe('EntityTreeTable table cells', () => {
  it("shows the dataset's number of items, grouped for the locale", async () => {
    const { entityRequests } = mockDataset(
      Array.from({ length: 1234 }, (_, i) => ({
        entityId: `syn${i}`,
        versionNumber: 1,
      })),
    )

    render(<ItemCountCell {...getCellContext({})} />, {
      wrapper: createWrapper(),
    })
    mockAllIsIntersecting(true)

    expect(await screen.findByText((1234).toLocaleString())).toBeVisible()
    // The count comes from the bundle the row's badges already request
    expect(entityRequests).toEqual([])
  })

  it('shows no items for a new dataset, which has no item list', async () => {
    mockDataset(undefined)

    render(<ItemCountCell {...getCellContext({})} />, {
      wrapper: createWrapper(),
    })
    mockAllIsIntersecting(true)

    expect(await screen.findByText('0')).toBeVisible()
  })

  it('requests no bundle until the row is on screen', async () => {
    const { bundleRequests } = mockDataset([
      { entityId: 'syn1', versionNumber: 1 },
    ])
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()

    render(<ItemCountCell {...getCellContext({})} />, { wrapper: wrapperFn })

    expect(queryClient.isFetching()).toBe(0)
    expect(bundleRequests).toEqual([])

    mockAllIsIntersecting(true)

    expect(await screen.findByText('1')).toBeVisible()
    expect(bundleRequests).toHaveLength(1)
  })

  it.each<[EntityHeader['type'], string]>([
    [
      'org.sagebionetworks.repo.model.table.MaterializedView',
      'Materialized View',
    ],
    [
      'org.sagebionetworks.repo.model.table.DatasetCollection',
      'Dataset Collection',
    ],
    ['org.sagebionetworks.repo.model.table.EntityView', 'View'],
  ])('names the type of a %s', (type, name) => {
    render(<EntityTypeNameCell {...getCellContext({ type })} />)

    expect(screen.getByText(name)).toBeVisible()
  })

  it('shows the user who created the entity', () => {
    render(<CreatedByCell {...getCellContext({})} />)

    expect(screen.getByText(`User ${CREATOR_ID}`)).toBeVisible()
    expect(userBadge).toHaveBeenRenderedWithProps(
      expect.objectContaining({ userId: CREATOR_ID }),
    )
  })
})
