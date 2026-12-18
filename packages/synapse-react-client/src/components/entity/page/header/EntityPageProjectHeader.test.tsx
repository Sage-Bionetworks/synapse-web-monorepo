import * as EntityCitationModule from '@/components/EntityCitation/EntityCitation'
import * as ProjectInfoModule from '@/components/ProjectInfo/ProjectInfo'
import * as ProjectVisibilityChipModule from '@/components/ProjectVisibilityChip/ProjectVisibilityChip'
import { getMockEntityActionBundle } from '@/mocks/entity/mockEntityActionBundles'
import { getNoChallengeHandler } from '@/mocks/msw/handlers/challengeHandlers'
import { getEntityBundleHandler } from '@/mocks/msw/handlers/entityHandlers'
import { getFeatureFlagsOverride } from '@/mocks/msw/handlers/featureFlagHandlers'
import { getCurrentUserCertifiedValidatedHandler } from '@/mocks/msw/handlers/userProfileHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import EntityPageProjectHeader, {
  SYNAPSE_SUPPORT_URL,
} from './EntityPageProjectHeader'

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const PORTAL_ENDPOINT = getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT)

vi.spyOn(EntityCitationModule, 'default').mockImplementation(() => (
  <button>Cite Project</button>
))
vi.spyOn(ProjectInfoModule, 'default').mockImplementation(() => (
  <button>Project Info</button>
))
vi.spyOn(ProjectVisibilityChipModule, 'default').mockImplementation(() => (
  <span>Visibility</span>
))

const projectBundle = getMockEntityActionBundle(EntityType.project)
const projectId = projectBundle.entity.id!

function renderHeader(
  entityId?: string,
  showsVisibility = true,
  isAuthenticated = true,
) {
  server.use(
    getFeatureFlagsOverride({
      portalOrigin: PORTAL_ENDPOINT,
      overrides: {
        [FeatureFlagEnum.PROJECT_VISIBILITY_CHIP]: showsVisibility,
      },
    }),
    getEntityBundleHandler(REPO_ENDPOINT, projectBundle),
    getCurrentUserCertifiedValidatedHandler(REPO_ENDPOINT, true, true),
    getNoChallengeHandler(REPO_ENDPOINT),
  )
  // A signed-out visitor still holds the anonymous user's access token
  const { wrapperFn: Wrapper, queryClient } = createWrapperAndQueryClient(
    isAuthenticated ? undefined : { isAuthenticated: false },
  )
  render(
    <Wrapper>
      <MemoryRouter>
        <EntityPageProjectHeader projectId={projectId} entityId={entityId} />
      </MemoryRouter>
    </Wrapper>,
  )
  return { queryClient }
}

describe('EntityPageProjectHeader', () => {
  it('shows the project title, tools and menu', async () => {
    renderHeader()
    expect(
      await screen.findByRole('heading', {
        level: 3,
        name: projectBundle.entity.name,
      }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Support' })).toHaveAttribute(
      'href',
      SYNAPSE_SUPPORT_URL,
    )
    expect(await screen.findByText('Visibility')).toBeInTheDocument()
    expect(ProjectInfoModule.default).toHaveBeenRenderedWithProps({
      projectId,
    })
    expect(EntityCitationModule.default).toHaveBeenRenderedWithProps({
      projectId,
      entityId: projectId,
      versionNumber: undefined,
    })
    expect(
      await screen.findByRole('button', { name: /project tools/i }),
    ).toBeInTheDocument()
  })

  it("orders the project's tools as SynapseWebClient does, with the project menu last", async () => {
    renderHeader()
    const tools = [
      await screen.findByRole('link', { name: 'Support' }),
      screen.getByRole('button', { name: 'Project Info' }),
      screen.getByRole('button', { name: 'Cite Project' }),
      await screen.findByRole('button', { name: /project tools/i }),
    ]
    for (const [index, tool] of tools.slice(1).entries()) {
      expect(
        tools[index].compareDocumentPosition(tool) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
    }
  })

  it('cites the entity shown in a tab', async () => {
    renderHeader('syn42')
    await screen.findByRole('heading', { level: 3 })
    expect(EntityCitationModule.default).toHaveBeenRenderedWithProps({
      projectId,
      entityId: 'syn42',
      versionNumber: undefined,
    })
  })

  it('hides the project visibility while its feature flag is off', async () => {
    const { queryClient } = renderHeader(undefined, false)
    await screen.findByRole('heading', {
      level: 3,
      name: projectBundle.entity.name,
    })
    await screen.findByRole('button', { name: /project tools/i })
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(screen.queryByText('Visibility')).not.toBeInTheDocument()
  })

  it('shows the favorite star to a signed-in user', async () => {
    renderHeader()
    expect(
      await screen.findByRole('button', { name: /favorites/i }),
    ).toBeInTheDocument()
  })

  it('hides the favorite star from a signed-out user', async () => {
    const { queryClient } = renderHeader(undefined, true, false)
    await screen.findByRole('heading', {
      level: 3,
      name: projectBundle.entity.name,
    })
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(
      screen.queryByRole('button', { name: /favorites/i }),
    ).not.toBeInTheDocument()
  })
})
