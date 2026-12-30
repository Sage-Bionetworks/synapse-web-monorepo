import mockFileEntityData from '@/mocks/entity/mockFileEntity'
import { MOCK_TABLE_ENTITY_ID } from '@/mocks/entity/mockTableEntity'
import { SynapseApiResponse } from '@/mocks/msw/handlers'
import { server } from '@/mocks/msw/server'
import { mockActivity } from '@/mocks/provenance/mockActivity'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { ACTIVITY_FOR_ENTITY } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { Activity } from '@sage-bionetworks/synapse-types'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import ProvenanceGraph, {
  ProvenanceProps,
  EDIT_PROVENANCE_TEXT,
  NO_PROVENANCE_TITLE,
} from './ProvenanceGraph'

const noProvenanceRefs = [
  {
    targetId: mockFileEntityData.id,
    targetVersionNumber: mockFileEntityData.entity.versionNumber,
  },
]

function useNoActivity() {
  server.use(
    http.get(
      `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${ACTIVITY_FOR_ENTITY(
        mockFileEntityData.id,
        `${mockFileEntityData.entity.versionNumber}`,
      )}`,
      () => {
        const response: SynapseApiResponse<Activity> = {
          concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
          reason: `No activity for ${mockFileEntityData.id}`,
        }
        return HttpResponse.json(response, { status: 404 })
      },
    ),
  )
}

function renderComponent(props: ProvenanceProps) {
  return render(<ProvenanceGraph {...props} />, { wrapper: createWrapper() })
}

describe('ProvenanceGraph', () => {
  beforeEach(() => {
    server.use(
      http.get(
        `${getEndpoint(
          BackendDestinationEnum.REPO_ENDPOINT,
        )}${ACTIVITY_FOR_ENTITY(
          mockFileEntityData.id,
          `${mockFileEntityData.entity.versionNumber}`,
        )}`,
        () => {
          return HttpResponse.json(mockActivity, { status: 200 })
        },
      ),
      http.get(
        `${getEndpoint(
          BackendDestinationEnum.REPO_ENDPOINT,
        )}${ACTIVITY_FOR_ENTITY(MOCK_TABLE_ENTITY_ID)}`,
        () => {
          const response: SynapseApiResponse<Activity> = {
            concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
            reason: `Mock Service worker was not configured to return an Activity for ${MOCK_TABLE_ENTITY_ID}`,
          }
          return HttpResponse.json(response, { status: 404 })
        },
      ),
      http.get(
        `${getEndpoint(
          BackendDestinationEnum.REPO_ENDPOINT,
        )}${ACTIVITY_FOR_ENTITY(MOCK_TABLE_ENTITY_ID, ':version')}`,
        ({ params }) => {
          const response: SynapseApiResponse<Activity> = {
            concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
            reason: `Mock Service worker was not configured to return an Activity for ${MOCK_TABLE_ENTITY_ID}.${params.version}`,
          }
          return HttpResponse.json(response, { status: 404 })
        },
      ),
    )
  })

  test('Shows a basic provenance graph successfully', async () => {
    renderComponent({
      entityRefs: [
        {
          targetId: mockFileEntityData.id,
          targetVersionNumber: mockFileEntityData.entity.versionNumber,
        },
      ],
      containerHeight: '500px',
    })
    console.log(
      `${JSON.stringify({
        targetId: mockFileEntityData.id,
        targetVersionNumber: mockFileEntityData.entity.versionNumber,
      })}`,
    )
    const provenanceGraph = await screen.findByRole('graphics-doc')
    expect(provenanceGraph).toBeDefined()
    const fileEntityNode = await screen.findByText(mockFileEntityData.name)
    expect(fileEntityNode).toBeDefined() // found entity node
    const activityNode = await screen.findByText(mockActivity.name)
    expect(activityNode).toBeDefined() // found activity node
  })

  test('shows the Edit Provenance button and fires the callback when the user can edit', async () => {
    useNoActivity()
    const onEditProvenanceClicked = vi.fn()
    renderComponent({
      entityRefs: noProvenanceRefs,
      containerHeight: '500px',
      onEditProvenanceClicked,
    })

    const button = await screen.findByRole('button', {
      name: EDIT_PROVENANCE_TEXT,
    })
    await userEvent.click(button)
    expect(onEditProvenanceClicked).toHaveBeenCalledTimes(1)
  })

  test('hides the Edit Provenance button when no edit callback is provided', async () => {
    useNoActivity()
    renderComponent({ entityRefs: noProvenanceRefs, containerHeight: '500px' })
    await screen.findByText(NO_PROVENANCE_TITLE)

    expect(
      screen.queryByRole('button', { name: EDIT_PROVENANCE_TEXT }),
    ).not.toBeInTheDocument()
  })

  test('loads nothing again when it is mounted again', async () => {
    const requests: string[] = []
    const onRequestStart = ({ request }: { request: Request }) => {
      requests.push(`${request.method} ${request.url}`)
    }
    server.events.on('request:start', onRequestStart)
    onTestFinished(() => {
      server.events.removeListener('request:start', onRequestStart)
    })
    const wrapper = createWrapper()
    const props: ProvenanceProps = {
      entityRefs: [
        {
          targetId: mockFileEntityData.id,
          targetVersionNumber: mockFileEntityData.entity.versionNumber,
        },
      ],
      containerHeight: '500px',
    }
    const { unmount } = render(<ProvenanceGraph {...props} />, { wrapper })
    expect(await screen.findByText(mockActivity.name)).toBeInTheDocument()
    const firstLoad = [...requests]
    expect(firstLoad.length).toBeGreaterThan(0)

    unmount()
    render(<ProvenanceGraph {...props} />, { wrapper })

    expect(await screen.findByText(mockActivity.name)).toBeInTheDocument()
    expect(requests).toEqual(firstLoad)
  })
})
