import * as ProvenanceEditorDialogModule from '@/components/ProvenanceEditor/ProvenanceEditorDialog'
import { EDIT_PROVENANCE_TEXT } from '@/components/ProvenanceGraph/ProvenanceGraph'
import mockFileEntityData, {
  MOCK_FILE_ENTITY_ID,
} from '@/mocks/entity/mockFileEntity'
import { getActivityHandlers } from '@/mocks/msw/handlers/activityHandlers'
import { server } from '@/mocks/msw/server'
import { mockActivity } from '@/mocks/provenance/mockActivity'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { ACTIVITY_FOR_ENTITY } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { EntityBundle } from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import EntityProvenance from './EntityProvenance'
import ExpandableSection, {
  CLOSE_EXPANDED_SECTION_TEXT,
  getExpandSectionLabel,
} from './ExpandableSection'

const TITLE = 'File Provenance'
const SAVE_PROVENANCE_TEXT = 'Save provenance'
const FILE_BUNDLE: EntityBundle = mockFileEntityData.bundle
const REPO_ORIGIN = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const GENERATED_BY_URL = `${REPO_ORIGIN}${ACTIVITY_FOR_ENTITY(
  MOCK_FILE_ENTITY_ID,
  `${mockFileEntityData.entity.versionNumber}`,
)}`

// The editor saves through Synapse, then reports the change; it has its own tests
vi.spyOn(ProvenanceEditorDialogModule, 'default').mockImplementation(props => (
  <button
    onClick={() => {
      props.onEntityUpdated?.(props.entityId)
      props.onClose()
    }}
  >
    {SAVE_PROVENANCE_TEXT}
  </button>
))

/** The requests sent, as `METHOD URL`, counted as they are sent */
function recordRequests() {
  const requests: string[] = []
  const onRequestStart = ({ request }: { request: Request }) => {
    requests.push(`${request.method} ${request.url}`)
  }
  server.events.on('request:start', onRequestStart)
  onTestFinished(() => {
    server.events.removeListener('request:start', onRequestStart)
  })
  return requests
}

function FileProvenanceSection({ bundle }: { bundle: EntityBundle }) {
  return (
    <ExpandableSection title={TITLE}>
      {expanded => (
        <EntityProvenance
          bundle={bundle}
          projectId="syn1"
          isCurrentVersion
          height={expanded ? '600px' : '200px'}
          title={null}
        />
      )}
    </ExpandableSection>
  )
}

describe('EntityProvenance', () => {
  beforeEach(() => {
    server.use(...getActivityHandlers(REPO_ORIGIN))
  })

  it('loads the provenance once, however often it is shown full screen and closed', async () => {
    const requests = recordRequests()
    render(<FileProvenanceSection bundle={FILE_BUNDLE} />, {
      wrapper: createWrapper(),
    })
    expect(await screen.findByText(mockActivity.name)).toBeInTheDocument()
    const firstLoad = [...requests]

    await userEvent.click(
      screen.getByRole('button', { name: getExpandSectionLabel(TITLE) }),
    )
    const dialog = screen.getByRole('dialog', { name: TITLE })
    expect(
      await within(dialog).findByText(mockActivity.name),
    ).toBeInTheDocument()
    await userEvent.click(
      within(dialog).getByRole('button', {
        name: CLOSE_EXPANDED_SECTION_TEXT,
      }),
    )
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )

    expect(await screen.findByText(mockActivity.name)).toBeInTheDocument()
    expect(requests).toEqual(firstLoad)
  })

  it("loads the provenance once after the first edit, which also changes the entity's etag", async () => {
    let isSaved = false
    server.use(
      http.get(GENERATED_BY_URL, () =>
        isSaved
          ? HttpResponse.json(mockActivity)
          : HttpResponse.json({ reason: 'No activity' }, { status: 404 }),
      ),
    )
    const requests = recordRequests()
    const getActivityLoads = () =>
      requests.filter(request => request === `GET ${GENERATED_BY_URL}`).length
    const { rerender } = render(
      <FileProvenanceSection bundle={FILE_BUNDLE} />,
      { wrapper: createWrapper() },
    )

    await userEvent.click(
      await screen.findByRole('button', { name: EDIT_PROVENANCE_TEXT }),
    )
    isSaved = true
    await userEvent.click(
      screen.getByRole('button', { name: SAVE_PROVENANCE_TEXT }),
    )

    expect(await screen.findByText(mockActivity.name)).toBeInTheDocument()
    expect(getActivityLoads()).toBe(2)

    rerender(
      <FileProvenanceSection
        bundle={{
          ...FILE_BUNDLE,
          entity: { ...FILE_BUNDLE.entity, etag: 'etag-after-save' },
        }}
      />,
    )

    expect(await screen.findByText(mockActivity.name)).toBeInTheDocument()
    expect(getActivityLoads()).toBe(2)
  })
})
