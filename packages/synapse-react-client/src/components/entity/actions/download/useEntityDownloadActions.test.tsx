import { displayToast } from '@/components/ToastMessage/ToastMessage'
import mockFileEntityData from '@/mocks/entity/mockFileEntity'
import mockProjectEntityData from '@/mocks/entity/mockProject'
import { mockUnmetControlledDataRestrictionInformationRestricted } from '@/mocks/mock_has_access_data'
import {
  mockExternalObjectStoreFileHandle,
  mockFileHandle,
} from '@/mocks/mock_file_handle'
import { getAddToDownloadListStatsHandlers } from '@/mocks/msw/handlers/addToDownloadListStatsHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { FILE_HANDLE_BATCH } from '@/utils/APIConstants'
import { SynapseClientError } from '@/utils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { SynapseContextType } from '@/utils/context/SynapseContext'
import {
  BatchFileResult,
  EntityBundle,
  EXTERNAL_FILE_HANDLE_CONCRETE_TYPE_VALUE,
  ExternalFileHandle,
  FileEntity,
  FileHandleAssociateType,
} from '@sage-bionetworks/synapse-types'
import { act, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { MouseEvent } from 'react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { DOWNLOAD_CART_PATH, LOGIN_PATH } from '../entityActionPaths'
import { getAccessRequirementsPath } from '@/utils/places/AccessRequirementPlaceToken'
import { RestrictableObjectType } from '@sage-bionetworks/synapse-client'
import { getPortalFileHandleServletUrl } from '@/synapse-client/SynapseClient'
import {
  CONTAINER_PROGRAMMATIC_OPTIONS_TITLE,
  FILE_PROGRAMMATIC_OPTIONS_TITLE,
} from '@/components/ProgrammaticInstructionsModal/programmaticDownloadCode'
import { S3_LOGIN_TITLE } from './S3DirectDownloadDialog'
import {
  EntityDownloadActions,
  getAddedToDownloadListMessage,
  SIGN_IN_TO_ADD_TO_DOWNLOAD_LIST_MESSAGE,
  useEntityDownloadActions,
  UseEntityDownloadActionsOptions,
  VIEW_DOWNLOAD_LIST_BUTTON_TEXT,
} from './useEntityDownloadActions'

vi.mock(
  import('@/components/ToastMessage/ToastMessage'),
  async importOriginal => ({
    ...(await importOriginal()),
    displayToast: vi.fn(),
  }),
)
const mockDisplayToast = vi.mocked(displayToast)
// The real Download List confirmation measures download speed against a file the mock server does not have
vi.mock(import('@/utils/functions/testDownloadSpeed'), () => ({
  testDownloadSpeed: vi.fn(() => Promise.resolve(20)),
}))

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const fileBundle = mockFileEntityData.bundle
const fileEntity = fileBundle.entity as FileEntity
const FILE_ID = fileEntity.id!
const START_PATH = `/Synapse:${FILE_ID}`
const CURRENT_LOCATION_LABEL = 'Current location'

function fileBundleWith(overrides: Partial<EntityBundle>): EntityBundle {
  return { ...fileBundle, ...overrides }
}

function fileBundleWithDataFileHandle(
  dataFileHandle: EntityBundle['fileHandles'][number],
): EntityBundle {
  const entity: FileEntity = {
    ...fileEntity,
    dataFileHandleId: dataFileHandle.id,
  }
  return fileBundleWith({ entity, fileHandles: [dataFileHandle] })
}

const externalFileHandle: ExternalFileHandle = {
  ...mockFileHandle,
  concreteType: EXTERNAL_FILE_HANDLE_CONCRETE_TYPE_VALUE,
  externalURL: 'https://example.org/data/file.txt',
}

/** The options useEntityActions derives from a bundle that includes its restriction information */
function optionsFor(
  bundle: EntityBundle | undefined,
): UseEntityDownloadActionsOptions {
  const entity = bundle?.entity as FileEntity | undefined
  return {
    bundle,
    restrictionInformation: bundle?.restrictionInformation,
    isLoadingRestrictionInformation: false,
    dataFileHandle: bundle?.fileHandles.find(
      fh => fh.id === entity?.dataFileHandleId,
    ),
  }
}

function CurrentLocation() {
  const location = useLocation()
  return (
    <span role="status" aria-label={CURRENT_LOCATION_LABEL}>
      {location.pathname + location.search}
    </span>
  )
}

function renderDownloadActions(
  options: UseEntityDownloadActionsOptions,
  context?: Partial<SynapseContextType>,
) {
  const result: { current?: EntityDownloadActions } = {}
  function Harness() {
    const downloadActions = useEntityDownloadActions(options)
    result.current = downloadActions
    return (
      <>
        {downloadActions.dialogs}
        {downloadActions.addToDownloadListConfirmation}
      </>
    )
  }
  render(
    <MemoryRouter initialEntries={[START_PATH]}>
      <Routes>
        <Route
          path="*"
          element={
            <>
              <Harness />
              <CurrentLocation />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
    { wrapper: createWrapper(context) },
  )
  return result as { current: EntityDownloadActions }
}

function expectLocation(path: string) {
  expect(
    screen.getByRole('status', { name: CURRENT_LOCATION_LABEL }),
  ).toHaveTextContent(path)
}

/** Invokes an action's click handler; returns the event's preventDefault */
function click(onClick: ((e: MouseEvent) => void) | undefined) {
  const preventDefault = vi.fn()
  act(() => onClick!({ preventDefault } as unknown as MouseEvent))
  return preventDefault
}

function useFileHandleBatchHandler(preSignedURL: string) {
  const onBatch = vi.fn()
  server.use(
    http.post(`${REPO_ENDPOINT}${FILE_HANDLE_BATCH}`, async ({ request }) => {
      onBatch(await request.json())
      return HttpResponse.json<BatchFileResult>({
        requestedFiles: [{ fileHandleId: mockFileHandle.id, preSignedURL }],
      })
    }),
  )
  return onBatch
}

describe('useEntityDownloadActions', () => {
  beforeEach(() => vi.clearAllMocks())
  afterEach(() => vi.restoreAllMocks())

  describe('download file', () => {
    it('downloads a file Synapse stores through Synapse, from a presigned URL for the file entity', async () => {
      const preSignedURL = 'https://s3.example.org/presigned'
      const onBatch = useFileHandleBatchHandler(preSignedURL)
      const windowOpen = vi.spyOn(window, 'open').mockReturnValue(null)
      const result = renderDownloadActions(optionsFor(fileBundle))

      expect(result.current.isLoading).toBe(false)
      expect(result.current.actions.OPEN_EXTERNAL_FILE?.href).toBeUndefined()
      click(result.current.actions.DOWNLOAD_FILE?.onClick)

      await waitFor(() => expect(windowOpen).toHaveBeenCalledWith(preSignedURL))
      expect(onBatch).toHaveBeenCalledWith(
        expect.objectContaining({
          requestedFiles: [
            {
              fileHandleId: (fileBundle.entity as FileEntity).dataFileHandleId,
              associateObjectId: FILE_ID,
              associateObjectType: FileHandleAssociateType.FileEntity,
            },
          ],
        }),
      )
    })

    it('links downloading and opening an external file to the Synapse file handle servlet', () => {
      const result = renderDownloadActions(
        optionsFor(fileBundleWithDataFileHandle(externalFileHandle)),
      )
      const servletUrl = getPortalFileHandleServletUrl(
        externalFileHandle.id,
        FILE_ID,
        FileHandleAssociateType.FileEntity,
      )
      expect(result.current.actions.DOWNLOAD_FILE?.href).toBe(servletUrl)
      expect(result.current.actions.OPEN_EXTERNAL_FILE?.href).toBe(servletUrl)
    })

    it('disables downloading a file with an unmet access requirement, and links opening it to the access requirements', () => {
      const result = renderDownloadActions(
        optionsFor(
          fileBundleWith({
            restrictionInformation:
              mockUnmetControlledDataRestrictionInformationRestricted,
          }),
        ),
      )

      expect(result.current.actions.DOWNLOAD_FILE).toEqual({ disabled: true })
      const openExternalFile = result.current.actions.OPEN_EXTERNAL_FILE!
      const accessRequirementsPath = getAccessRequirementsPath({
        id: FILE_ID,
        type: RestrictableObjectType.ENTITY,
      })
      expect(openExternalFile.href).toBe(accessRequirementsPath)
      const preventDefault = click(openExternalFile.onClick)
      expect(preventDefault).toHaveBeenCalled()
      expectLocation(accessRequirementsPath)
    })

    it('asks for keys to the bucket of a file in an external object store', async () => {
      const result = renderDownloadActions(
        optionsFor(
          fileBundleWithDataFileHandle(mockExternalObjectStoreFileHandle),
        ),
      )
      expect(
        screen.queryByRole('dialog', { name: S3_LOGIN_TITLE }),
      ).not.toBeInTheDocument()

      click(result.current.actions.DOWNLOAD_FILE?.onClick)

      expect(
        await screen.findByRole('dialog', { name: S3_LOGIN_TITLE }),
      ).toBeVisible()
    })

    it('sends an anonymous user who cannot see the file handle to log in', () => {
      const result = renderDownloadActions(
        optionsFor(fileBundleWith({ fileHandles: [] })),
        { accessToken: undefined },
      )
      expectLocation(START_PATH)

      expect(result.current.actions.DOWNLOAD_FILE?.href).toBe(LOGIN_PATH)
      click(result.current.actions.DOWNLOAD_FILE?.onClick)
      expectLocation(LOGIN_PATH)
    })

    it('has no download handler while the restriction information loads', () => {
      const result = renderDownloadActions({
        ...optionsFor(fileBundleWith({ restrictionInformation: undefined })),
        isLoadingRestrictionInformation: true,
      })

      expect(result.current.isLoading).toBe(true)
      expect(result.current.actions.DOWNLOAD_FILE).toBeUndefined()
    })

    it('disables downloading, with the reason, when the restriction information cannot be fetched', () => {
      const reason = 'The restriction information could not be fetched'
      const result = renderDownloadActions({
        ...optionsFor(fileBundleWith({ restrictionInformation: undefined })),
        restrictionInformationError: new SynapseClientError(
          500,
          reason,
          expect.getState().currentTestName!,
        ),
      })

      expect(result.current.isLoading).toBe(false)
      expect(result.current.actions.DOWNLOAD_FILE).toEqual({
        disabled: true,
        tooltipText: reason,
      })
    })
  })

  describe('add a file to the Download List', () => {
    it('adds the shown version and links to the Download List', async () => {
      const onAdd = vi.fn()
      server.use(
        http.post(
          `${REPO_ENDPOINT}/repo/v1/download/list/add`,
          async ({ request }) => {
            onAdd(await request.json())
            return HttpResponse.json({ numberOfFilesAdded: 1 })
          },
        ),
      )
      const result = renderDownloadActions(optionsFor(fileBundle))

      click(result.current.actions.ADD_TO_DOWNLOAD_CART?.onClick)

      await waitFor(() =>
        expect(mockDisplayToast).toHaveBeenCalledWith(
          getAddedToDownloadListMessage(fileEntity.name),
          'info',
          {
            primaryButtonConfig: {
              text: VIEW_DOWNLOAD_LIST_BUTTON_TEXT,
              onClick: expect.any(Function),
            },
          },
        ),
      )
      expect(onAdd).toHaveBeenCalledWith({
        batchToAdd: [
          { fileEntityId: FILE_ID, versionNumber: fileEntity.versionNumber },
        ],
      })
      const viewDownloadList =
        mockDisplayToast.mock.lastCall![2]!.primaryButtonConfig!
      if (!('onClick' in viewDownloadList)) {
        throw new Error('Expected the toast to have a button')
      }
      act(() => viewDownloadList.onClick!({} as MouseEvent<HTMLButtonElement>))
      expectLocation(DOWNLOAD_CART_PATH)
    })

    it('sends an anonymous user to log in', () => {
      const result = renderDownloadActions(optionsFor(fileBundle), {
        accessToken: undefined,
      })
      expectLocation(START_PATH)

      click(result.current.actions.ADD_TO_DOWNLOAD_CART?.onClick)

      expect(mockDisplayToast).toHaveBeenCalledWith(
        SIGN_IN_TO_ADD_TO_DOWNLOAD_LIST_MESSAGE,
        'danger',
      )
      expectLocation(LOGIN_PATH)
    })
  })

  describe('programmatic options', () => {
    it('shows code for the latest version of a file without a version', async () => {
      const result = renderDownloadActions(optionsFor(fileBundle))

      click(result.current.actions.SHOW_PROGRAMMATIC_OPTIONS?.onClick)

      const dialog = await screen.findByRole('dialog', {
        name: FILE_PROGRAMMATIC_OPTIONS_TITLE,
      })
      expect(dialog).toHaveTextContent(`synapse get ${FILE_ID}`)
      expect(dialog).not.toHaveTextContent('--version')
    })

    it('shows code for an older version of a file with its version', async () => {
      const olderVersion: FileEntity = {
        ...fileEntity,
        isLatestVersion: false,
        versionNumber: 2,
      }
      const result = renderDownloadActions(
        optionsFor(fileBundleWith({ entity: olderVersion })),
      )

      click(result.current.actions.SHOW_PROGRAMMATIC_OPTIONS?.onClick)

      expect(
        await screen.findByRole('dialog', {
          name: FILE_PROGRAMMATIC_OPTIONS_TITLE,
        }),
      ).toHaveTextContent(`synapse get ${FILE_ID} --version 2`)
    })
  })

  describe('containers', () => {
    const projectBundle = mockProjectEntityData.bundle
    const PROJECT_ID = projectBundle.entity.id!

    it('confirms adding every file in the container to the Download List', async () => {
      server.use(...getAddToDownloadListStatsHandlers(REPO_ENDPOINT, 3))
      const result = renderDownloadActions(optionsFor(projectBundle))
      expect(result.current.actions.DOWNLOAD_FILE).toBeUndefined()
      expect(
        screen.queryByText(
          'Would you like to add these files to the download list?',
        ),
      ).not.toBeInTheDocument()

      click(result.current.actions.ADD_TO_DOWNLOAD_CART?.onClick)

      expect(
        await screen.findByText(
          'Would you like to add these files to the download list?',
        ),
      ).toBeVisible()
      expect(await screen.findByText(/3 files/)).toBeVisible()
    })

    it('shows code that syncs the container', async () => {
      const result = renderDownloadActions(optionsFor(projectBundle))

      click(result.current.actions.SHOW_PROGRAMMATIC_OPTIONS?.onClick)

      expect(
        await screen.findByRole('dialog', {
          name: CONTAINER_PROGRAMMATIC_OPTIONS_TITLE,
        }),
      ).toHaveTextContent(`synapse get -r ${PROJECT_ID}`)
    })
  })

  it('has no download actions before the bundle loads', () => {
    const result = renderDownloadActions(optionsFor(undefined))

    expect(result.current.actions).toEqual({})
    expect(result.current.isLoading).toBe(false)
  })
})
