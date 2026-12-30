import mockFileEntityData from '@/mocks/entity/mockFileEntity'
import {
  mockOpenRestrictionInformation,
  mockUnmetControlledDataRestrictionInformationACT,
  mockUnmetControlledDataRestrictionInformationRestricted,
} from '@/mocks/mock_has_access_data'
import { mockExternalObjectStoreFileHandle } from '@/mocks/mock_file_handle'
import {
  MOCK_ACCESS_TOKEN,
  MOCK_CONTEXT_VALUE,
} from '@/mocks/MockSynapseContext'
import { getEntityBundleHandler } from '@/mocks/msw/handlers/entityHandlers'
import { server } from '@/mocks/msw/server'
import SynapseClient from '@/synapse-client'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { SynapseContextType } from '@/utils/context/SynapseContext'
import {
  BackendDestinationEnum,
  getEndpoint,
  STACK_MAP,
} from '@/utils/functions/getEndpoint'
import { SRC_SIGN_IN_CLASS } from '@/utils/SynapseConstants'
import {
  EntityBundle,
  RestrictableObjectType,
  RestrictionInformationRequest,
  RestrictionInformationResponse,
} from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { HasAccessProps, HasAccessV2 } from './HasAccessV2'

const entityId = mockFileEntityData.id

const renderComponent = (
  props: HasAccessProps,
  wrapperProps?: Partial<SynapseContextType>,
) => {
  return render(<HasAccessV2 {...props} />, {
    wrapper: createWrapper(wrapperProps),
  })
}
const props: HasAccessProps = {
  entityId,
}

const expectIcon = async (iconName: string, tooltipText: string) => {
  const icon = await screen.findByRole('img')
  expect(icon).toHaveAccessibleName(tooltipText)
  expect(icon.dataset.svg).toEqual(iconName)
}
const expectSignInButton = async () => {
  const button = await screen.findByRole('button')
  expect(button).toHaveTextContent('')
  expect(button).toHaveClass(SRC_SIGN_IN_CLASS)
}
const expectArButton = async (linkText: string) => {
  const button = await screen.findByRole('button')
  expect(button).toHaveTextContent(linkText)
  expect(button).not.toHaveClass(SRC_SIGN_IN_CLASS)
}

const getRestrictionInformationSpy = vi.spyOn(
  SynapseClient,
  'getRestrictionInformation',
)

function useMswRestrictionInformation(
  restrictionInformation: RestrictionInformationResponse,
) {
  server.use(
    http.post(
      `${getEndpoint(
        BackendDestinationEnum.REPO_ENDPOINT,
      )}/repo/v1/restrictionInformation`,
      () => {
        return HttpResponse.json(restrictionInformation, { status: 200 })
      },
    ),
  )
}

describe('HasAccess tests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('User has all permissions on a standard FileEntity and any Access Requirements have been met', async () => {
    useMswRestrictionInformation({
      ...mockOpenRestrictionInformation,
      userEntityPermissions: {
        ...mockOpenRestrictionInformation.userEntityPermissions,
        canDownload: true,
      },
    })

    renderComponent(props)

    await expectIcon('accessOpen', 'You have access to this item.')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()

    const expectedRestrictionInformationRequest: RestrictionInformationRequest =
      {
        restrictableObjectType: RestrictableObjectType.ENTITY,
        objectId: entityId,
      }

    expect(getRestrictionInformationSpy).toHaveBeenLastCalledWith(
      expectedRestrictionInformationRequest,
      MOCK_ACCESS_TOKEN,
    )
  })

  describe('Authorization blocked by ACL', () => {
    it('Handles a file entity where download access is blocked because of missing DOWNLOAD permission, and the user is signed in', async () => {
      useMswRestrictionInformation({
        ...mockOpenRestrictionInformation,
        userEntityPermissions: {
          ...mockOpenRestrictionInformation.userEntityPermissions,
          canDownload: false,
        },
      })

      renderComponent(props)

      await expectIcon(
        'accessClosed',
        'You do not have download access for this item.',
      )
      expect(screen.queryByRole('button')).not.toBeInTheDocument()

      const expectedRestrictionInformationRequest: RestrictionInformationRequest =
        {
          restrictableObjectType: RestrictableObjectType.ENTITY,
          objectId: entityId,
        }

      expect(getRestrictionInformationSpy).toHaveBeenLastCalledWith(
        expectedRestrictionInformationRequest,
        MOCK_ACCESS_TOKEN,
      )
    })
    it('Handles a file entity where download access is blocked because of missing DOWNLOAD permission, and the user is not signed in', async () => {
      const wrapperProps: Partial<SynapseContextType> = {
        accessToken: 'anon-token',
        isAuthenticated: false,
      }

      useMswRestrictionInformation({
        ...mockOpenRestrictionInformation,
        userEntityPermissions: {
          ...mockOpenRestrictionInformation.userEntityPermissions,
          canDownload: false,
        },
      })

      renderComponent(props, wrapperProps)

      await expectIcon('accessClosed', 'You must sign in to access this item.')
      await expectSignInButton()

      const expectedRestrictionInformationRequest: RestrictionInformationRequest =
        {
          restrictableObjectType: RestrictableObjectType.ENTITY,
          objectId: entityId,
        }

      expect(getRestrictionInformationSpy).toHaveBeenLastCalledWith(
        expectedRestrictionInformationRequest,
        'anon-token',
      )
    })
  })

  describe('File is controlled by Access Requirements', () => {
    it('User has ACL permissions, has restriction by terms of use, but does not have unmet ARs', async () => {
      useMswRestrictionInformation({
        ...mockUnmetControlledDataRestrictionInformationRestricted,
        hasUnmetAccessRequirement: false,
        userEntityPermissions: {
          ...mockUnmetControlledDataRestrictionInformationRestricted.userEntityPermissions,
          canDownload: true,
        },
      })

      renderComponent(props)

      await expectIcon('accessOpen', 'View Terms')
      await expectArButton('View Terms')

      const expectedRestrictionInformationRequest: RestrictionInformationRequest =
        {
          restrictableObjectType: RestrictableObjectType.ENTITY,
          objectId: entityId,
        }

      expect(getRestrictionInformationSpy).toHaveBeenLastCalledWith(
        expectedRestrictionInformationRequest,
        MOCK_ACCESS_TOKEN,
      )
    })
    it('User has ACL permissions but not AR permissions', async () => {
      useMswRestrictionInformation({
        ...mockUnmetControlledDataRestrictionInformationACT,
        userEntityPermissions: {
          ...mockUnmetControlledDataRestrictionInformationACT.userEntityPermissions,
          canDownload: true,
        },
      })
      renderComponent(props)

      await expectIcon(
        'accessClosed',
        'You must request access to this restricted item.',
      )
      await expectArButton('Request Access')

      const expectedRestrictionInformationRequest: RestrictionInformationRequest =
        {
          restrictableObjectType: RestrictableObjectType.ENTITY,
          objectId: entityId,
        }

      expect(getRestrictionInformationSpy).toHaveBeenLastCalledWith(
        expectedRestrictionInformationRequest,
        MOCK_ACCESS_TOKEN,
      )
    })

    it('User has ACL permissions but not AR permissions, and is not signed in', async () => {
      const wrapperProps: SynapseContextType = {
        ...MOCK_CONTEXT_VALUE,
        accessToken: undefined,
      }

      useMswRestrictionInformation({
        ...mockUnmetControlledDataRestrictionInformationACT,
        userEntityPermissions: {
          ...mockUnmetControlledDataRestrictionInformationACT.userEntityPermissions,
          canDownload: true,
        },
      })

      renderComponent(props, wrapperProps)

      await expectIcon(
        'accessClosed',
        'You must request access to this restricted item.',
      )
      // User will be prompted to sign in in the AR modal
      await expectArButton('Request Access')

      const expectedRestrictionInformationRequest: RestrictionInformationRequest =
        {
          restrictableObjectType: RestrictableObjectType.ENTITY,
          objectId: entityId,
        }

      expect(getRestrictionInformationSpy).toHaveBeenLastCalledWith(
        expectedRestrictionInformationRequest,
        undefined,
      )
    })

    it('User does not have ACL permissions and does not have AR permissions', async () => {
      useMswRestrictionInformation({
        ...mockUnmetControlledDataRestrictionInformationACT,
        userEntityPermissions: {
          ...mockUnmetControlledDataRestrictionInformationACT.userEntityPermissions,
          canDownload: false,
        },
      })

      renderComponent(props)

      await expectIcon(
        'accessClosed',
        'You must request access to this restricted item.',
      )
      await expectArButton('Request Access')

      const expectedRestrictionInformationRequest: RestrictionInformationRequest =
        {
          restrictableObjectType: RestrictableObjectType.ENTITY,
          objectId: entityId,
        }

      expect(getRestrictionInformationSpy).toHaveBeenLastCalledWith(
        expectedRestrictionInformationRequest,
        MOCK_ACCESS_TOKEN,
      )
    })
    it('Can hide button text', async () => {
      useMswRestrictionInformation({
        ...mockUnmetControlledDataRestrictionInformationACT,
        userEntityPermissions: {
          ...mockUnmetControlledDataRestrictionInformationACT.userEntityPermissions,
          canDownload: false,
        },
      })

      renderComponent({ ...props, showButtonText: false })

      await expectIcon(
        'accessClosed',
        'You must request access to this restricted item.',
      )
      await expectArButton('')
    })
  })

  describe('External File Handle functionality', () => {
    it('Shows external file handle icon when showExternalAccessIcon is true and file is external', async () => {
      // Mock the entity bundle to return an external file handle with the correct ID
      const externalFileHandle = {
        ...mockExternalObjectStoreFileHandle,
        id: mockFileEntityData.entity.dataFileHandleId, // Make sure ID matches
      }
      const externalEntityBundle: EntityBundle = {
        ...mockFileEntityData.bundle,
        fileHandles: [externalFileHandle],
      }

      server.use(
        getEntityBundleHandler(
          getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
          externalEntityBundle,
        ),
      )

      useMswRestrictionInformation({
        ...mockOpenRestrictionInformation,
        userEntityPermissions: {
          ...mockOpenRestrictionInformation.userEntityPermissions,
          canDownload: true,
        },
      })

      renderComponent({ ...props, showExternalAccessIcon: true })

      await expectIcon(
        'linkOff',
        'Access may be controlled by an external system.',
      )
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
    })

    it('SWC-7501: Shows regular access logic when showExternalAccessIcon is false despite cached external data', async () => {
      // SWC-7501: This test specifically addresses the React Query caching issue we fixed
      // First render with external file and enabled=true to populate cache
      const externalFileHandle = {
        ...mockExternalObjectStoreFileHandle,
        id: mockFileEntityData.entity.dataFileHandleId,
      }
      const externalEntityBundle: EntityBundle = {
        ...mockFileEntityData.bundle,
        fileHandles: [externalFileHandle],
      }

      server.use(
        getEntityBundleHandler(
          getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
          externalEntityBundle,
        ),
      )

      useMswRestrictionInformation({
        ...mockOpenRestrictionInformation,
        userEntityPermissions: {
          ...mockOpenRestrictionInformation.userEntityPermissions,
          canDownload: true,
        },
      })

      // First render with enabled=true (should show external icon)
      const { rerender } = renderComponent({
        ...props,
        showExternalAccessIcon: true,
      })
      await expectIcon(
        'linkOff',
        'Access may be controlled by an external system.',
      )

      // Now rerender with enabled=false - should show regular logic despite cached external data
      rerender(<HasAccessV2 {...props} showExternalAccessIcon={false} />)

      // Should show regular open access icon, not external (because external check is disabled)
      await expectIcon('accessOpen', 'You have access to this item.')
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
    })

    it('Does not check for external file handle when showExternalAccessIcon is false', async () => {
      // Even if we have an external file handle in the bundle, it shouldn't be used
      const externalFileHandle = {
        ...mockExternalObjectStoreFileHandle,
        id: mockFileEntityData.entity.dataFileHandleId, // Make sure ID matches
      }
      const externalEntityBundle: EntityBundle = {
        ...mockFileEntityData.bundle,
        fileHandles: [externalFileHandle],
      }

      server.use(
        getEntityBundleHandler(
          getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
          externalEntityBundle,
        ),
      )

      useMswRestrictionInformation({
        ...mockOpenRestrictionInformation,
        userEntityPermissions: {
          ...mockOpenRestrictionInformation.userEntityPermissions,
          canDownload: true,
        },
      })

      renderComponent({ ...props, showExternalAccessIcon: false })

      // Should show regular open access icon, not external, because the feature is disabled
      await expectIcon('accessOpen', 'You have access to this item.')
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
    })

    it('Shows external file handle icon even when user has restrictions but file is external', async () => {
      // Mock the entity bundle to return an external file handle with the correct ID
      const externalFileHandle = {
        ...mockExternalObjectStoreFileHandle,
        id: mockFileEntityData.entity.dataFileHandleId, // Make sure ID matches
      }
      const externalEntityBundle: EntityBundle = {
        ...mockFileEntityData.bundle,
        fileHandles: [externalFileHandle],
      }

      server.use(
        getEntityBundleHandler(
          getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
          externalEntityBundle,
        ),
      )

      useMswRestrictionInformation({
        ...mockUnmetControlledDataRestrictionInformationACT,
        userEntityPermissions: {
          ...mockUnmetControlledDataRestrictionInformationACT.userEntityPermissions,
          canDownload: true,
        },
      })

      renderComponent({ ...props, showExternalAccessIcon: true })

      // Should show external file handle icon, but still show access requirements button
      await expectIcon(
        'linkOff',
        'Access may be controlled by an external system.',
      )
      await expectArButton('Request Access')
    })
  })

  describe('Opens the Access Requirements panel', () => {
    it.todo('Displays unmet access requirements')
    it.todo('Displays access requirements when all have been met')

    describe('on a stack other than production', () => {
      beforeEach(() => {
        // Another stack's portal; the repo stays the mocked one
        globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = {
          ...STACK_MAP.production,
          PORTAL: STACK_MAP.staging.PORTAL,
        }
      })
      afterEach(() => {
        globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = undefined
      })

      it("Opens SynapseWebClient's access requirements page on the current stack for unsupported access requirement types", async () => {
        const openSpy = vi.spyOn(window, 'open').mockReturnValue(null)
        useMswRestrictionInformation(
          mockUnmetControlledDataRestrictionInformationACT,
        )
        server.use(
          http.get(
            `${getEndpoint(
              BackendDestinationEnum.REPO_ENDPOINT,
            )}/repo/v1/entity/:entityId/accessRequirement`,
            () =>
              HttpResponse.json({
                results: [{ id: 1, concreteType: 'org.example.Unsupported' }],
                totalNumberOfResults: 1,
              }),
          ),
        )

        renderComponent(props)
        await userEvent.click(await screen.findByRole('button'))

        await waitFor(() =>
          expect(openSpy).toHaveBeenCalledWith(
            `https://staging.synapse.org/AccessRequirements:ID=${entityId}&TYPE=ENTITY`,
            '_blank',
          ),
        )
        openSpy.mockRestore()
      })
    })
  })
})
