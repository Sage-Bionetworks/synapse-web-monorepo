import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { mockUnmetControlledDataRestrictionInformationRestricted } from '@/mocks/mock_has_access_data'
import {
  mockExternalObjectStoreFileHandle,
  mockFileHandle,
} from '@/mocks/mock_file_handle'
import { SynapseClientError } from '@/utils'
import { getPortalFileHandleServletUrl } from '@/synapse-client/SynapseClient'
import {
  EXTERNAL_FILE_HANDLE_CONCRETE_TYPE_VALUE,
  ExternalFileHandle,
  FileHandleAssociateType,
  RestrictionInformationResponse,
  RestrictionLevel,
} from '@sage-bionetworks/synapse-types'
import { getAccessRequirementsPath } from '@/utils/places/AccessRequirementPlaceToken'
import { RestrictableObjectType } from '@sage-bionetworks/synapse-client'
import { LOGIN_PATH } from '../entityActionPaths'
import {
  FileLinkActionCallbacks,
  FileLinkActionsInput,
  getFileLinkActions,
  SFTP_DOWNLOAD_ERROR_MESSAGE,
  SFTP_DOWNLOAD_ERROR_TITLE,
} from './getFileLinkActions'

vi.mock(
  import('@/components/ToastMessage/ToastMessage'),
  async importOriginal => ({
    ...(await importOriginal()),
    displayToast: vi.fn(),
  }),
)

const FILE_ID = 'syn123'
const openRestrictionInformation: RestrictionInformationResponse = {
  objectId: 123,
  restrictionLevel: RestrictionLevel.OPEN,
  hasUnmetAccessRequirement: false,
  restrictionDetails: [],
}
const sftpFileHandle: ExternalFileHandle = {
  ...mockFileHandle,
  concreteType: EXTERNAL_FILE_HANDLE_CONCRETE_TYPE_VALUE,
  externalURL: 'SFTP://sftp.example.org/data/file.txt',
}
const externalFileHandle: ExternalFileHandle = {
  ...sftpFileHandle,
  externalURL: 'https://example.org/data/file.txt',
}

function getActions(input: Partial<FileLinkActionsInput>) {
  const callbacks: FileLinkActionCallbacks = {
    linkTo: vi.fn((path: string) => ({ href: path })),
    downloadFile: vi.fn(),
    showS3DirectDownload: vi.fn(),
  }
  const actions = getFileLinkActions(
    {
      fileEntityId: FILE_ID,
      isLoggedIn: true,
      restrictionInformation: openRestrictionInformation,
      dataFileHandle: mockFileHandle,
      ...input,
    },
    callbacks,
  )
  return { actions, callbacks }
}

describe('getFileLinkActions', () => {
  beforeEach(() => vi.clearAllMocks())

  it('has no actions until the restriction information is known', () => {
    expect(getActions({ restrictionInformation: undefined }).actions).toEqual(
      {},
    )
  })

  it('disables both actions with the reason when the restriction information cannot be fetched', () => {
    const unavailable = { disabled: true, tooltipText: 'Server error' }
    const { actions } = getActions({
      restrictionInformation: undefined,
      restrictionInformationError: new SynapseClientError(
        500,
        'Server error',
        '/restrictionInformation',
      ),
    })
    expect(actions).toEqual({
      DOWNLOAD_FILE: unavailable,
      OPEN_EXTERNAL_FILE: unavailable,
    })
  })

  it('disables downloading and links opening to the access requirements when one is unmet', () => {
    const { actions } = getActions({
      restrictionInformation:
        mockUnmetControlledDataRestrictionInformationRestricted,
    })
    expect(actions).toEqual({
      DOWNLOAD_FILE: { disabled: true },
      OPEN_EXTERNAL_FILE: {
        href: getAccessRequirementsPath({
          id: FILE_ID,
          type: RestrictableObjectType.ENTITY,
        }),
      },
    })
  })

  it('asks for the keys to an external object store', () => {
    const { actions, callbacks } = getActions({
      dataFileHandle: mockExternalObjectStoreFileHandle,
    })
    expect(Object.keys(actions)).toEqual(['DOWNLOAD_FILE'])
    actions.DOWNLOAD_FILE!.onClick!({} as never)
    expect(callbacks.showS3DirectDownload).toHaveBeenCalled()
    expect(callbacks.downloadFile).not.toHaveBeenCalled()
  })

  it('explains that a file on an SFTP server needs an SFTP client', () => {
    const { actions, callbacks } = getActions({
      dataFileHandle: sftpFileHandle,
    })
    actions.OPEN_EXTERNAL_FILE!.onClick!({} as never)
    expect(displayToast).toHaveBeenCalledWith(
      SFTP_DOWNLOAD_ERROR_MESSAGE,
      'danger',
      { title: SFTP_DOWNLOAD_ERROR_TITLE },
    )
    expect(callbacks.downloadFile).not.toHaveBeenCalled()
  })

  it('downloads a file Synapse stores through Synapse from both actions', () => {
    const { actions, callbacks } = getActions({
      dataFileHandle: mockFileHandle,
    })
    expect(actions.DOWNLOAD_FILE?.href).toBeUndefined()
    actions.DOWNLOAD_FILE!.onClick!({} as never)
    actions.OPEN_EXTERNAL_FILE!.onClick!({} as never)
    expect(callbacks.downloadFile).toHaveBeenCalledTimes(2)
  })

  it('links both actions for an external file to the Synapse file handle servlet', () => {
    const { actions, callbacks } = getActions({
      dataFileHandle: externalFileHandle,
    })
    const externalLink = {
      href: getPortalFileHandleServletUrl(
        externalFileHandle.id,
        FILE_ID,
        FileHandleAssociateType.FileEntity,
      ),
    }
    expect(actions).toEqual({
      DOWNLOAD_FILE: externalLink,
      OPEN_EXTERNAL_FILE: externalLink,
    })
    expect(callbacks.downloadFile).not.toHaveBeenCalled()
  })

  it('sends an anonymous user who cannot see the file handle to log in', () => {
    const { actions } = getActions({
      dataFileHandle: undefined,
      isLoggedIn: false,
    })
    expect(actions).toEqual({
      DOWNLOAD_FILE: { href: LOGIN_PATH },
      OPEN_EXTERNAL_FILE: { href: LOGIN_PATH },
    })
  })

  it('has no actions for a signed-in user who cannot see the file handle', () => {
    expect(getActions({ dataFileHandle: undefined }).actions).toEqual({})
  })
})
