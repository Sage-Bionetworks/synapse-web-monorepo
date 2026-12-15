import { getEntityAreaPath } from '@/components/entity/page/entityPageAreas'
import { getMockEntityActionBundle } from '@/mocks/entity/mockEntityActionBundles'
import { getEntityVersionsHandler } from '@/mocks/msw/handlers/entityHandlers'
import { server } from '@/mocks/msw/server'
import { getLocationTracker } from '@/testutils/LocationTracker'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { getSynapsePlacePath } from '@/utils/places/SynapsePlaceToken'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { EntityBundle, VersionInfo } from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import DatasetVersionAlert, {
  DatasetVersionAlertProps,
  DRAFT_DATASET_TITLE,
  getVersionHistoryButtonText,
  GO_TO_DRAFT_VERSION,
  GO_TO_LATEST_STABLE_VERSION,
  NO_STABLE_VERSIONS,
  OLD_STABLE_DATASET_TITLE,
  STABLE_DATASET_MESSAGE,
  STABLE_DATASET_TITLE,
} from './DatasetVersionAlert'

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const START_PATH = '/start'
const LATEST_STABLE_VERSION = 3
const STABLE_VERSIONS = [3, 2, 1].map(
  versionNumber => ({ versionNumber }) as VersionInfo,
)
const { getLocation, LocationTracker } = getLocationTracker()

function getDatasetBundle(
  isLatestVersion: boolean,
  canCertifiedUserEdit = true,
  entityType: EntityType = EntityType.dataset,
): EntityBundle {
  const bundle = getMockEntityActionBundle(entityType)
  return {
    ...bundle,
    entity: { ...bundle.entity, isLatestVersion } as EntityBundle['entity'],
    permissions: { ...bundle.permissions, canCertifiedUserEdit },
  }
}

function renderAlert(
  props: Partial<DatasetVersionAlertProps> & { bundle: EntityBundle },
  versions: VersionInfo[] = STABLE_VERSIONS,
) {
  server.use(getEntityVersionsHandler(REPO_ENDPOINT, versions))
  const onToggleVersionHistory = vi.fn()
  const { wrapperFn: Wrapper, queryClient } = createWrapperAndQueryClient()
  const result = render(
    <Wrapper>
      <MemoryRouter initialEntries={[START_PATH]}>
        <DatasetVersionAlert
          isVersionHistoryShown={false}
          onToggleVersionHistory={onToggleVersionHistory}
          {...props}
        />
        <LocationTracker />
      </MemoryRouter>
    </Wrapper>,
  )
  return { ...result, queryClient, onToggleVersionHistory }
}

describe('DatasetVersionAlert', () => {
  it('tells that the draft is shown, linking to the latest stable version', async () => {
    const bundle = getDatasetBundle(true)
    const { onToggleVersionHistory } = renderAlert({ bundle })

    expect(await screen.findByText(DRAFT_DATASET_TITLE)).toBeInTheDocument()
    await userEvent.click(
      screen.getByRole('button', { name: getVersionHistoryButtonText(false) }),
    )
    expect(onToggleVersionHistory).toHaveBeenCalledTimes(1)

    await userEvent.click(
      screen.getByRole('button', { name: GO_TO_LATEST_STABLE_VERSION }),
    )
    expect(getLocation().pathname).toBe(
      getEntityAreaPath({
        entityId: bundle.entity.id!,
        entityType: EntityType.dataset,
        versionNumber: LATEST_STABLE_VERSION,
        area: 'datasets',
      }),
    )
  })

  it('names the button that hides the version history while it is shown', async () => {
    renderAlert({ bundle: getDatasetBundle(true), isVersionHistoryShown: true })
    expect(
      await screen.findByRole('button', {
        name: getVersionHistoryButtonText(true),
      }),
    ).toBeInTheDocument()
  })

  it('disables the link to the latest stable version when there is none', async () => {
    renderAlert({ bundle: getDatasetBundle(true) }, [])
    const goToLatest = await screen.findByRole('button', {
      name: GO_TO_LATEST_STABLE_VERSION,
    })
    expect(goToLatest).toBeDisabled()
    await userEvent.hover(goToLatest.parentElement!)
    expect(await screen.findByText(NO_STABLE_VERSIONS)).toBeInTheDocument()
  })

  it('tells that a newer stable version exists when an older one is shown', async () => {
    renderAlert({ bundle: getDatasetBundle(false, false), versionNumber: 2 })
    expect(
      await screen.findByText(OLD_STABLE_DATASET_TITLE),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: getVersionHistoryButtonText(false) }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: GO_TO_LATEST_STABLE_VERSION }),
    ).not.toBeInTheDocument()
  })

  it('tells an editor that the latest stable version is shown, linking to the draft', async () => {
    const bundle = getDatasetBundle(false)
    renderAlert({ bundle, versionNumber: LATEST_STABLE_VERSION })

    expect(await screen.findByText(STABLE_DATASET_TITLE)).toBeInTheDocument()
    expect(screen.getByText(STABLE_DATASET_MESSAGE)).toBeInTheDocument()
    await userEvent.click(
      screen.getByRole('button', { name: GO_TO_DRAFT_VERSION }),
    )
    expect(getLocation().pathname).toBe(
      getSynapsePlacePath({
        entityId: bundle.entity.id!,
        isDraft: true,
        area: 'datasets',
      }),
    )
  })

  it.each([
    {
      shown: 'the latest stable version to a user who cannot edit it',
      bundle: getDatasetBundle(false, false),
      versionNumber: LATEST_STABLE_VERSION,
    },
    {
      shown: 'a dataset collection',
      bundle: getDatasetBundle(true, true, EntityType.datasetcollection),
      versionNumber: undefined,
    },
  ])('shows nothing for $shown', async ({ bundle, versionNumber }) => {
    const { container, queryClient } = renderAlert({ bundle, versionNumber })
    // Nothing could be shown before the stable versions are known
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(container).toBeEmptyDOMElement()
  })
})
