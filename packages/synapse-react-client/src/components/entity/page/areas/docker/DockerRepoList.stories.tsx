import { getEntityByIdHandlers } from '@/mocks/msw/handlers/entityBundleByIdHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Meta, StoryObj } from '@storybook/react-vite'
import {
  DOCKER_REPOSITORY_CONCRETE_TYPE_VALUE,
  EntityHeader,
} from '@sage-bionetworks/synapse-types'
import { http, HttpHandler, HttpResponse } from 'msw'
import DockerRepoList from './DockerRepoList'

const REPOSITORY_IDS = ['syn8194001', 'syn8194002']

const repositoryHeaders = REPOSITORY_IDS.map(
  (id, index) =>
    ({
      id,
      name: id,
      type: DOCKER_REPOSITORY_CONCRETE_TYPE_VALUE,
      modifiedOn: `2026-0${index + 1}-01T10:00:00.000Z`,
    }) as EntityHeader,
)

const entities = getEntityByIdHandlers(
  MOCK_REPO_ORIGIN,
  Object.fromEntries(
    REPOSITORY_IDS.map(id => [
      id,
      {
        bundle: {
          entity: {
            id,
            name: id,
            repositoryName: `docker.synapse.org/${id}/analysis`,
            concreteType: DOCKER_REPOSITORY_CONCRETE_TYPE_VALUE,
          },
        },
      },
    ]),
  ),
)

function childrenHandler(page: EntityHeader[]) {
  return http.post(`${MOCK_REPO_ORIGIN}/repo/v1/entity/children`, () =>
    HttpResponse.json({ page }),
  )
}

const handlers: Record<string, HttpHandler[]> = {
  entities,
  children: [childrenHandler(repositoryHeaders)],
}

const meta = {
  title: 'Synapse/Entity/DockerRepoList',
  component: DockerRepoList,
  parameters: { stack: 'mock', withRouter: true, msw: { handlers } },
  args: { projectId: 'syn8194000' },
} satisfies Meta<typeof DockerRepoList>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Empty: Story = {
  parameters: {
    msw: { handlers: { ...handlers, children: [childrenHandler([])] } },
  },
}
