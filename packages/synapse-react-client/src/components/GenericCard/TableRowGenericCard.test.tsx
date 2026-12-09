import '@/mocks/msw/server'
import CroissantButton from '@/components/GenericCard/CroissantButton/CroissantButton'
import PortalDOI from '@/components/GenericCard/PortalDOI/PortalDOI'
import {
  getCandidateDoiId,
  useShowDoiCardLabel,
} from '@/components/GenericCard/PortalDOI/PortalDOIUtils'
import IconSvg, * as IconSvgModule from '@/components/IconSvg/IconSvg'
import { mockFileViewEntity } from '@/mocks/entity/mockFileView'
import mockTableEntityData, {
  mockTableEntity,
} from '@/mocks/entity/mockTableEntity'
import {
  mockQueryBundleRequest,
  mockQueryResultBundle,
} from '@/mocks/mockFileViewQuery'
import { registerTableQueryResult } from '@/mocks/msw/handlers/tableQueryService'
import { MOCK_USER_ID, MOCK_USER_NAME } from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  ColumnTypeEnum,
  FileHandleAssociateType,
} from '@sage-bionetworks/synapse-types'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { cloneDeep } from 'lodash-es'
import { mockAllIsIntersecting } from 'react-intersection-observer/test-utils'
import { beforeEach, describe, it, test, vi } from 'vitest'
import { ColumnIconConfigs } from '../CardContainerLogic'
import type { CardPrimaryActionProps } from '../CardContainer/CardConfiguration'
import { EntityDownloadConfirmation } from '../EntityDownloadConfirmation'
import { QueryVisualizationWrapper } from '../QueryVisualizationWrapper'
import { QueryWrapper } from '../QueryWrapper/QueryWrapper'
import { FileHandleLink } from '../widgets/FileHandleLink'
import { ImageFileHandle } from '../widgets/ImageFileHandle'
import { CARD_SHORT_DESCRIPTION_CSS } from './CollapsibleDescription'
import TableRowGenericCard, {
  TableRowGenericCardProps,
  TableToGenericCardMapping,
} from './TableRowGenericCard'

vi.mock('@/components/GenericCard/PortalDOI/PortalDOI')
vi.mock('@/components/GenericCard/PortalDOI/PortalDOIUtils')
vi.mock('@/components/GenericCard/CroissantButton/CroissantButton')
vi.mock('../widgets/FileHandleLink')
vi.mock('../widgets/ImageFileHandle')
vi.mock('../EntityDownloadConfirmation')
vi.mock('@/components/IconSvg/IconSvg', async importOriginal => ({
  ...(await importOriginal<typeof IconSvgModule>()),
  default: vi.fn(),
}))

// Set default mock return values (must be after imports so JSX is available)
vi.mocked(PortalDOI).mockReturnValue(<div data-testid="PortalDOI" />)
vi.mocked(CroissantButton).mockReturnValue(
  <div data-testid="CroissantButton" />,
)
vi.mocked(FileHandleLink).mockReturnValue(<div data-testid="FileHandleLink" />)
vi.mocked(ImageFileHandle).mockReturnValue(
  <img data-testid="ImageFileHandle" />,
)
vi.mocked(EntityDownloadConfirmation).mockReturnValue(
  <div data-testid="EntityDownloadConfirmation" />,
)
vi.mocked(IconSvg).mockReturnValue(<img data-testid="IconSvg" />)

const renderComponent = (
  props: TableRowGenericCardProps,
  tableType: 'TableEntity' | 'EntityView',
) => {
  const request = cloneDeep(mockQueryBundleRequest)
  if (tableType === 'TableEntity') {
    request.entityId = mockTableEntity.id
    request.query.sql = `SELECT * FROM ${mockTableEntity.id}`
  } else if (tableType === 'EntityView') {
    request.entityId = mockFileViewEntity.id
    request.query.sql = `SELECT * FROM ${mockFileViewEntity.id}`
  }

  return render(
    <QueryWrapper initQueryRequest={request}>
      <QueryVisualizationWrapper>
        <TableRowGenericCard {...props} />
      </QueryVisualizationWrapper>
    </QueryWrapper>,
    {
      wrapper: createWrapper(),
    },
  )
}

// mockAllIsIntersecting(true)
const mockFileHandleLink = vi.mocked(FileHandleLink)
const mockImageFileHandle = vi.mocked(ImageFileHandle)
const mockGetCandidateDoiId = vi.mocked(getCandidateDoiId)
const mockUseShowPortalDoi = vi.mocked(useShowDoiCardLabel)
const mockEntityDownloadConfirmation = vi.mocked(EntityDownloadConfirmation)
const mockIconSvg = vi.mocked(IconSvg)
const mockCroissantButton = vi.mocked(CroissantButton)

const iconOptions = {
  'AMP-AD': 'MOCKED_IMG_SVG_STRING',
}

const subTitleColumnName = 'subTitle'
const labelOneColumnName = 'labelOne'

const commonProps = {
  type: 'PROGRAM',
  title: 'title',
  subTitle: subTitleColumnName,
  description: 'description',
  icon: 'icon',
  link: 'link',
}
const genericCardSchema: TableToGenericCardMapping = {
  ...commonProps,
  secondaryLabels: [labelOneColumnName, 'labelTwo'],
}
const genericCardSchemaHeader: TableToGenericCardMapping = {
  ...commonProps,
  secondaryLabels: [labelOneColumnName],
}
const schema = {
  title: 0,
  subTitle: 1,
  description: 2,
  icon: 3,
  labelOne: 4,
  labelTwo: 5,
  link: 6,
  id: 7,
  image: 8,
  userIdList: 9,
  type: 10,
  datasetAlias: 11,
  externalLink: 12,
}

const MOCKED_TITLE = 'MOCKED TITLE'
const MOCKED_SUBTITLE = 'MOCKED SUBTITLE'
const MOCKED_DESCRIPTION = 'MOCKED DESCRIPTION'
const MOCKED_ICON = 'dataset'
const MOCKED_LABELONE = 'MOCKED_LABELONE'
const MOCKED_LABELTWO = 'MOCKED_LABELTWO'
const MOCKED_LINK = 'MOCKED_LINK'
const MOCKED_ID = 'MOCKED_ID'
const MOCKED_IMAGE_FILE_HANDLE_ID = 'MOCKED_IMAGE_FILE_HANDLE_ID'
const MOCKED_USER_ID = `[${MOCK_USER_ID}]`
const MOCKED_TYPE = 'folder'
const MOCKED_SYNAPSE_ID = 'syn52623570'
const MOCKED_INVALID_SYNAPSE_LINK = 'https://www.synapse.org/#!Synapse:1234560/'
const MOCKED_EXTERNAL_LINK = 'http://example.com'

const data = [
  MOCKED_TITLE,
  MOCKED_SUBTITLE,
  MOCKED_DESCRIPTION,
  MOCKED_ICON,
  MOCKED_LABELONE,
  MOCKED_LABELTWO,
  MOCKED_LINK,
  MOCKED_ID,
  MOCKED_IMAGE_FILE_HANDLE_ID,
  MOCKED_USER_ID,
  MOCKED_TYPE,
  MOCKED_SYNAPSE_ID,
  MOCKED_EXTERNAL_LINK,
]

const propsForNonHeaderMode: TableRowGenericCardProps = {
  data,
  genericCardSchema,
  schema,
  secondaryLabelLimit: 3,
  selectColumns: [],
  columnModels: [],
}

const propsForHeaderMode: TableRowGenericCardProps = {
  data,
  iconOptions,
  schema,
  genericCardSchema: genericCardSchemaHeader,
  isHeader: true,
  selectColumns: [],
  columnModels: [],
}

describe('TableRowGenericCard tests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    registerTableQueryResult(
      {
        ...mockQueryBundleRequest.query,
        sql: `SELECT * FROM ${mockTableEntity.id}`,
      },
      mockQueryResultBundle,
    )
    registerTableQueryResult(
      {
        ...mockQueryBundleRequest.query,
        sql: `SELECT * FROM ${mockFileViewEntity.id}`,
      },
      mockQueryResultBundle,
    )
  })

  test('renders the correct UI in non header mode', async () => {
    const { container } = renderComponent(propsForNonHeaderMode, 'TableEntity')
    await screen.findByRole('img')
    within(container.querySelector('div.SRC-type')!).getByText(commonProps.type)
    within(container.querySelector('a')!).getByText(data[0])
    within(
      container.querySelector(`.${CARD_SHORT_DESCRIPTION_CSS}`)!,
    ).getByText(MOCKED_DESCRIPTION)
    screen.getByTestId('CardFooter')
  })

  test('renders as a Header without crashing', () => {
    const { container } = renderComponent(propsForHeaderMode, 'TableEntity')
    within(container.querySelector('div.SRC-type')!).getByText(commonProps.type)
    within(container.querySelector('h3')!).getByText(data[0])
    expect(
      screen.queryByText('Show More', { exact: false }),
    ).not.toBeInTheDocument()
    within(container.querySelector('.SRC-font-size-base')!).getByText(data[2])
    screen.getByTestId('CardFooter')
  })

  test('labels the DUO row with the column display name so it matches the facet', async () => {
    // The card row for DUO tags must be labeled with the dataUseModifiers column's
    // display name (unCamelCase / any alias) — the same source the facet uses —
    // rather than a hardcoded string, so the two never diverge.
    renderComponent(
      {
        ...propsForNonHeaderMode,
        schema: { ...schema, dataUseModifiers: 13 },
        data: [...data, 'DUO:0000046'],
        genericCardSchema: {
          ...genericCardSchema,
          dataUseModifiersColumnName: 'dataUseModifiers',
        },
      },
      'TableEntity',
    )
    expect(await screen.findByText('Data Use Modifiers')).toBeInTheDocument()
  })

  describe('Renders UserCards when a UserId_List column is present', () => {
    const columnModelWithUserIdList = [
      {
        columnType: ColumnTypeEnum.USERID_LIST,
        id: 'MOCKID',
        name: 'userIdList',
      },
    ]
    test('Renders a UserCard with an EntityView associate type', async () => {
      renderComponent(
        {
          ...propsForNonHeaderMode,
          genericCardSchema: {
            ...genericCardSchema,
            secondaryLabels: ['userIdList'],
          },
          columnModels: columnModelWithUserIdList,
          titleLinkConfig: undefined,
        },
        'TableEntity',
      )

      await screen.findByText('@' + MOCK_USER_NAME)
    })
  })

  test('Renders expected entity type icon when useTypeColumnForIcon is set to true', () => {
    renderComponent(
      {
        ...propsForNonHeaderMode,
        useTypeColumnForIcon: true,
        titleLinkConfig: undefined,
      },
      'TableEntity',
    )
    screen.getByTestId('IconSvg')
    expect(mockIconSvg).toHaveBeenRenderedWithProps({ icon: 'folder' })
  })

  describe('Renders a FileHandleLink when the title is a file handle', () => {
    const columnModelWithFileHandleTitle = [
      {
        columnType: ColumnTypeEnum.FILEHANDLEID,
        id: 'MOCKID',
        name: 'link',
      },
    ]

    test('Renders a FileHandleLink with an EntityView associate type', async () => {
      renderComponent(
        {
          ...propsForNonHeaderMode,
          columnModels: columnModelWithFileHandleTitle,
          titleLinkConfig: undefined,
        },
        'EntityView',
      )
      await screen.findByTestId('FileHandleLink')
      expect(mockFileHandleLink).toHaveBeenRenderedWithProps({
        showDownloadIcon: true,
        fileHandleAssociation: {
          fileHandleId: MOCKED_LINK,
          associateObjectId: MOCKED_ID,
          associateObjectType: FileHandleAssociateType.FileEntity,
        },
        displayValue: MOCKED_TITLE,
      })
    })

    test('Renders a FileHandleLink with a table associate type', async () => {
      renderComponent(
        {
          ...propsForNonHeaderMode,
          columnModels: columnModelWithFileHandleTitle,
          titleLinkConfig: undefined,
        },
        'TableEntity',
      )
      await screen.findByTestId('FileHandleLink')
      expect(mockFileHandleLink).toHaveBeenRenderedWithProps({
        showDownloadIcon: true,
        fileHandleAssociation: {
          fileHandleId: MOCKED_LINK,
          associateObjectId: mockTableEntityData.id,
          associateObjectType: FileHandleAssociateType.TableEntity,
        },
        displayValue: MOCKED_TITLE,
      })
    })
  })

  describe('Renders a ImageFileHandle when imageFileHandleColumnName is set', () => {
    const FILE_HANDLE_COLUMN_TYPE = ColumnTypeEnum.FILEHANDLEID
    const columnModelWithFileHandle = [
      {
        columnType: FILE_HANDLE_COLUMN_TYPE,
        id: 'MOCKID',
        name: 'image',
      },
    ]
    test('Renders a ImageFileHandle with an EntityView associate type', async () => {
      renderComponent(
        {
          ...propsForNonHeaderMode,
          genericCardSchema: {
            ...genericCardSchema,
            imageFileHandleColumnName: 'image',
          },
          columnModels: columnModelWithFileHandle,
          titleLinkConfig: undefined,
        },
        'EntityView',
      )
      await screen.findByTestId('ImageFileHandle')
      expect(mockImageFileHandle).toHaveBeenRenderedWithProps({
        fileHandleAssociation: {
          fileHandleId: MOCKED_IMAGE_FILE_HANDLE_ID,
          associateObjectId: MOCKED_ID,
          associateObjectType: FileHandleAssociateType.FileEntity,
        },
      })
    })
    test('Renders a ImageFileHandle with a table associate type', async () => {
      renderComponent(
        {
          ...propsForNonHeaderMode,
          genericCardSchema: {
            ...genericCardSchema,
            imageFileHandleColumnName: 'image',
          },
          columnModels: columnModelWithFileHandle,
          titleLinkConfig: undefined,
        },
        'TableEntity',
      )
      await screen.findByTestId('ImageFileHandle')
      expect(mockImageFileHandle).toHaveBeenRenderedWithProps({
        fileHandleAssociation: {
          fileHandleId: MOCKED_IMAGE_FILE_HANDLE_ID,
          associateObjectId: mockTableEntityData.id,
          associateObjectType: FileHandleAssociateType.TableEntity,
        },
      })
    })
  })

  describe('creates a download cart button', () => {
    const props = {
      ...propsForNonHeaderMode,
      genericCardSchema: {
        ...genericCardSchema,
        downloadCartSynId: 'datasetAlias',
      },
    }

    it('renders the button', async () => {
      mockEntityDownloadConfirmation.mockImplementation(() => (
        <div data-testid="EntityDownloadConfirmation" />
      ))
      renderComponent(props, 'TableEntity')
      const button = await screen.findByRole('button', {
        name: /download/i,
      })
      fireEvent.click(button)
      expect(EntityDownloadConfirmation).toHaveBeenCalled()
    })

    it('does not render the button with invalid synID', () => {
      mockEntityDownloadConfirmation.mockImplementation(() => (
        <div data-testid="EntityDownloadConfirmation" />
      ))

      const dataForInvalidSynapseLink = cloneDeep(data)
      dataForInvalidSynapseLink[11] = MOCKED_INVALID_SYNAPSE_LINK

      renderComponent(
        {
          ...props,
          data: dataForInvalidSynapseLink,
          genericCardSchema: {
            ...genericCardSchema,
            downloadCartSynId: 'datasetAlias',
          },
        },
        'TableEntity',
      )
      const button = screen.queryByRole('button', {
        name: /download/i,
      })
      expect(button).not.toBeInTheDocument()
    })
  })

  describe('it creates a HOW TO DOWNLOAD label', () => {
    it('creates one label when downloadCartSynId is passed', async () => {
      renderComponent(
        {
          ...propsForNonHeaderMode,
          genericCardSchema: {
            ...genericCardSchema,
            downloadCartSynId: 'datasetAlias',
            customSecondaryLabelConfig: {
              key: 'How to Download',
              value: 'this text will be replaced',
              isVisible: (schema: Record<string, number>, data: string[]) => {
                return Boolean(
                  data[schema['externalLink']] || data[schema['datasetAlias']],
                )
              },
            },
          },
        },
        'TableEntity',
      )
      const howToDownloadLabel = await screen.findByText(/download list/i, {})
      expect(howToDownloadLabel).toBeVisible()
    })

    it('creates one label when both downloadCartSynId is not passed', async () => {
      renderComponent(
        {
          ...propsForNonHeaderMode,
          genericCardSchema: {
            ...genericCardSchema,
            customSecondaryLabelConfig: {
              key: 'How to Download',
              value: 'Explain how to add to download list',
              isVisible: (schema: Record<string, number>, data: string[]) => {
                return Boolean(
                  data[schema['externalLink']] || data[schema['datasetAlias']],
                )
              },
            },
          },
        },
        'TableEntity',
      )
      const howToDownloadLabel = await screen.findByText(
        /how to add to download list/i,
        {},
      )
      expect(howToDownloadLabel).toBeVisible()
    })
  })

  describe('hostingConfig', () => {
    const hostingSchema = {
      ...schema,
      downloadType: 13,
    }
    const hostingData = [...data.slice(0, 12), 'syn9999.2', 'Synapse Hosted']

    const propsWithHosting = (
      hostingValue: string,
      overrides: Partial<TableToGenericCardMapping> = {},
    ): TableRowGenericCardProps => {
      const rowData = [...hostingData]
      rowData[13] = hostingValue
      return {
        ...propsForNonHeaderMode,
        data: rowData,
        schema: hostingSchema,
        genericCardSchema: {
          ...genericCardSchema,
          downloadCartSynId: 'datasetAlias',
          hostingConfig: {
            hostingColumn: 'downloadType',
            hostingValueMap: {
              'Synapse Hosted': 'synapse',
              'Synapse Indexed': 'external-download',
              'Externally Hosted': 'external-access',
              'Not Available for Download': 'unavailable',
            },
          },
          ...overrides,
        },
      }
    }

    it('renders a hosting adornment chip with the canonical label for the row', async () => {
      renderComponent(propsWithHosting('Synapse Hosted'), 'TableEntity')
      expect(await screen.findByText('Synapse Hosted')).toBeVisible()
    })

    it('maps portal-specific values to canonical labels via hostingValueMap', async () => {
      renderComponent(propsWithHosting('Synapse Indexed'), 'TableEntity')
      expect(await screen.findByText('Synapse Indexed')).toBeVisible()
      renderComponent(propsWithHosting('Externally Hosted'), 'TableEntity')
      expect(await screen.findByText('Externally Hosted')).toBeVisible()
    })

    it('does not render the hosting adornment when the raw value is blank', async () => {
      renderComponent(propsWithHosting(''), 'TableEntity')
      // The card should still render, but no hosting chip should appear.
      await screen.findByTestId('CardFooter')
      expect(screen.queryByText('Synapse Hosted')).not.toBeInTheDocument()
      expect(screen.queryByText('Externally Hosted')).not.toBeInTheDocument()
      expect(screen.queryByText('Not Available')).not.toBeInTheDocument()
    })

    it('lets an explicit CardTypeAdornment prop override the auto adornment', async () => {
      renderComponent(
        {
          ...propsWithHosting('Synapse Hosted'),
          CardTypeAdornment: () => <div>CustomAdornment</div>,
        },
        'TableEntity',
      )
      expect(await screen.findByText('CustomAdornment')).toBeVisible()
      expect(screen.queryByText('Synapse Hosted')).not.toBeInTheDocument()
    })

    it('renders a CardPrimaryAction in place of the hosting-aware action, given the row', async () => {
      const CardPrimaryAction = vi.fn((_props: CardPrimaryActionProps) => (
        <button>Custom action</button>
      ))
      const props = propsWithHosting('Externally Hosted')
      renderComponent({ ...props, CardPrimaryAction }, 'TableEntity')

      expect(
        await screen.findByRole('button', { name: 'Custom action' }),
      ).toBeVisible()
      expect(
        screen.queryByRole('button', { name: /access externally/i }),
      ).not.toBeInTheDocument()
      expect(CardPrimaryAction.mock.calls[0]?.[0]).toMatchObject({
        schema: props.schema,
        data: props.data,
      })
    })

    it('renders the default hosting-aware action when CardPrimaryAction returns it', async () => {
      renderComponent(
        {
          ...propsWithHosting('Synapse Hosted'),
          CardPrimaryAction: ({ defaultAction }) => defaultAction,
        },
        'TableEntity',
      )

      expect(
        await screen.findByRole('button', { name: /download/i }),
      ).toBeVisible()
    })

    it('opens the download confirmation when the HOW TO DOWNLOAD link is clicked for a downloadable hosting type', async () => {
      // Regression: previously the "Click here to add to Synapse download list"
      // link toggled state whose EntityDownloadConfirmation render target was
      // gated behind !hostingConfig, so the link was visible but non-functional.
      mockEntityDownloadConfirmation.mockImplementation(() => (
        <div data-testid="EntityDownloadConfirmation" />
      ))
      const { container } = renderComponent(
        propsWithHosting('Synapse Hosted', {
          customSecondaryLabelConfig: {
            key: 'How to Download',
            value: 'placeholder',
            isVisible: () => true,
          },
        }),
        'TableEntity',
      )
      const collapse = container.querySelector('.MuiCollapse-root')
      expect(collapse).toHaveClass('MuiCollapse-hidden')

      const link = await screen.findByText(
        /Click here to add to Synapse download list/i,
      )
      await userEvent.click(link)
      expect(collapse).not.toHaveClass('MuiCollapse-hidden')
    })
  })

  describe('synapseEntityConfig', () => {
    it('derives entity identifiers from column sources', async () => {
      const entityIdColumnName = 'datasetEntityId'
      const entityVersionColumnName = 'datasetEntityVersion'
      const schemaWithEntityColumns = {
        ...schema,
        [entityIdColumnName]: data.length,
        [entityVersionColumnName]: data.length + 1,
      }
      const entityId = 'syn6000'
      const entityVersion = '4'
      const dataWithEntityColumns = [...data, entityId, entityVersion]

      renderComponent(
        {
          ...propsForNonHeaderMode,
          data: dataWithEntityColumns,
          schema: schemaWithEntityColumns,
          genericCardSchema: {
            ...genericCardSchema,
            synapseEntityConfig: {
              id: { source: 'column', columnName: entityIdColumnName },
              version: {
                source: 'column',
                columnName: entityVersionColumnName,
              },
            },
          },
        },
        'TableEntity',
      )

      await screen.findByTestId('CroissantButton')

      const croissantCall = mockCroissantButton.mock.calls[0]
      expect(croissantCall?.[0]).toMatchObject({
        datasetId: entityId,
        datasetVersionNumber: Number(entityVersion),
      })

      const downloadButton = await screen.findByRole('button', {
        name: /download/i,
      })
      await userEvent.click(downloadButton)

      await screen.findByTestId('EntityDownloadConfirmation')

      const downloadConfirmationCall =
        mockEntityDownloadConfirmation.mock.calls[0]
      expect(downloadConfirmationCall?.[0]).toMatchObject({
        entityId,
        versionNumber: Number(entityVersion),
      })
    })

    it('allows downloadCartSynId to override the download entity while keeping the Croissant entity unchanged', async () => {
      const entityIdColumnName = 'datasetEntityId'
      const entityVersionColumnName = 'datasetEntityVersion'
      const croissantEntityId = 'syn6000'
      const croissantEntityVersion = '4'
      const downloadCartSynId = 'syn9999.2'

      const dataWithOverrides = [...data]
      dataWithOverrides[schema.datasetAlias] = downloadCartSynId

      const entityIdColumnIndex = dataWithOverrides.length
      dataWithOverrides.push(croissantEntityId)
      const entityVersionColumnIndex = dataWithOverrides.length
      dataWithOverrides.push(croissantEntityVersion)

      const schemaWithEntityColumns = {
        ...schema,
        [entityIdColumnName]: entityIdColumnIndex,
        [entityVersionColumnName]: entityVersionColumnIndex,
      }

      renderComponent(
        {
          ...propsForNonHeaderMode,
          data: dataWithOverrides,
          schema: schemaWithEntityColumns,
          genericCardSchema: {
            ...genericCardSchema,
            downloadCartSynId: 'datasetAlias',
            synapseEntityConfig: {
              id: { source: 'column', columnName: entityIdColumnName },
              version: {
                source: 'column',
                columnName: entityVersionColumnName,
              },
            },
          },
        },
        'TableEntity',
      )

      await screen.findByTestId('CroissantButton')

      const croissantCall = mockCroissantButton.mock.calls[0]
      expect(croissantCall?.[0]).toMatchObject({
        datasetId: croissantEntityId,
        datasetVersionNumber: Number(croissantEntityVersion),
      })

      const downloadButton = await screen.findByRole('button', {
        name: /download/i,
      })
      await userEvent.click(downloadButton)

      await screen.findByTestId('EntityDownloadConfirmation')

      const downloadConfirmationCall =
        mockEntityDownloadConfirmation.mock.calls[0]
      expect(downloadConfirmationCall?.[0]).toMatchObject({
        entityId: 'syn9999',
        versionNumber: 2,
      })
    })
  })

  test('PortalDOI is shown based on hook result', async () => {
    mockGetCandidateDoiId.mockReturnValue('someDoiString')
    mockUseShowPortalDoi.mockReturnValue(true)

    renderComponent(
      {
        ...propsForNonHeaderMode,
        genericCardSchema: {
          ...genericCardSchema,
          portalDoiConfiguration: {
            resourceType: 'RESOURCE_TYPE',
            resourceIdKeyColumns: ['title', 'subTitle'],
            portalId: '12345',
            serializeDoiString: vi.fn(),
          },
        },
      },
      'TableEntity',
    )

    // Not shown until the intersection observer is triggered
    expect(screen.queryByText('DOI')).not.toBeInTheDocument()
    expect(screen.queryByTestId('PortalDOI')).not.toBeInTheDocument()

    act(() => {
      mockAllIsIntersecting(true)
    })

    await screen.findByText('DOI')
    await screen.findByTestId('PortalDOI')

    expect(PortalDOI).toHaveBeenRenderedWithProps({
      portalId: '12345',
      resourceId: 'someDoiString',
    })
  })

  test('PortalDOI is not shown when showDoiCardLabel is false', () => {
    mockGetCandidateDoiId.mockReturnValue('someDoiString')
    mockUseShowPortalDoi.mockReturnValue(false)

    renderComponent(
      {
        ...propsForNonHeaderMode,
        genericCardSchema: {
          ...genericCardSchema,
          portalDoiConfiguration: {
            resourceType: 'RESOURCE_TYPE',
            resourceIdKeyColumns: ['title', 'subTitle'],
            portalId: '12345',
            serializeDoiString: vi.fn(),
          },
        },
      },
      'TableEntity',
    )

    act(() => {
      mockAllIsIntersecting(true)
    })

    expect(screen.queryByText('DOI')).not.toBeInTheDocument()
    expect(screen.queryByTestId('PortalDOI')).not.toBeInTheDocument()

    expect(PortalDOI).not.toHaveBeenCalled()
  })

  test('renders column icons inline with secondary label values when columnIconOptions is configured', async () => {
    const columnIconOptions: ColumnIconConfigs = {
      columns: {
        [labelOneColumnName]: {
          [MOCKED_LABELONE]: { icon: 'data', sx: { color: '#28A745' } },
        },
      },
    }

    renderComponent(
      {
        ...propsForNonHeaderMode,
        columnIconOptions,
      },
      'TableEntity',
    )

    await screen.findByTestId('CardFooter')

    expect(mockIconSvg).toHaveBeenRenderedWithProps({
      icon: 'data',
      sx: { color: '#28A745' },
      wrap: false,
    })
  })

  test('does not render a column icon when the row value does not match any configured icon', async () => {
    const columnIconOptions: ColumnIconConfigs = {
      columns: {
        [labelOneColumnName]: {
          SOME_OTHER_VALUE: { icon: 'data', sx: { color: '#28A745' } },
        },
      },
    }

    renderComponent(
      {
        ...propsForNonHeaderMode,
        columnIconOptions,
      },
      'TableEntity',
    )

    await screen.findByTestId('CardFooter')

    expect(mockIconSvg).not.toHaveBeenRenderedWithProps({
      icon: 'data',
      sx: expect.objectContaining({ color: '#28A745' }),
      wrap: false,
    })
  })

  describe('titleAreaDetails', () => {
    test('renders detail labels from a static string array', async () => {
      renderComponent(
        {
          ...propsForNonHeaderMode,
          genericCardSchema: {
            ...genericCardSchema,
            titleAreaDetails: [labelOneColumnName, 'labelTwo'],
          },
        },
        'TableEntity',
      )

      await screen.findByTestId('CardFooter')
      expect(screen.getByText('Label One:')).toBeVisible()
      expect(screen.getByText('Label Two:')).toBeVisible()
    })

    test('renders detail labels from a function, calling it with schema and data', async () => {
      const titleAreaDetailsFn = vi.fn(
        (colSchema: Record<string, number>, rowData: string[]) => {
          return rowData[colSchema[labelOneColumnName]] === MOCKED_LABELONE
            ? [labelOneColumnName]
            : ['labelTwo']
        },
      )

      renderComponent(
        {
          ...propsForNonHeaderMode,
          genericCardSchema: {
            ...genericCardSchema,
            titleAreaDetails: titleAreaDetailsFn,
          },
        },
        'TableEntity',
      )

      await screen.findByTestId('CardFooter')
      expect(titleAreaDetailsFn).toHaveBeenCalledWith(schema, data)
      expect(screen.getByText('Label One:')).toBeVisible()
      expect(screen.queryByText('Label Two:')).not.toBeInTheDocument()
    })

    test('function form renders different columns based on row data', async () => {
      const altData = [...data]
      altData[schema[labelOneColumnName]] = '' // empty value → labelOne skipped

      renderComponent(
        {
          ...propsForNonHeaderMode,
          data: altData,
          genericCardSchema: {
            ...genericCardSchema,
            titleAreaDetails: (colSchema, rowData) =>
              rowData[colSchema[labelOneColumnName]]
                ? [labelOneColumnName]
                : ['labelTwo'],
          },
        },
        'TableEntity',
      )

      await screen.findByTestId('CardFooter')
      expect(screen.queryByText('Label One:')).not.toBeInTheDocument()
      expect(screen.getByText('Label Two:')).toBeVisible()
    })
  })

  describe('secondary label empty-array filtering', () => {
    test('does not render a secondary label when the value is undefined', async () => {
      const dataWithUndefined = [...data]
      dataWithUndefined[schema[labelOneColumnName]] =
        undefined as unknown as string

      renderComponent(
        {
          ...propsForNonHeaderMode,
          genericCardSchema: {
            ...genericCardSchema,
            secondaryLabels: [labelOneColumnName, 'labelTwo'],
          },
          data: dataWithUndefined,
        },
        'TableEntity',
      )

      // Wait for card to render (labelTwo is present)
      await screen.findByText(MOCKED_LABELTWO)
      expect(screen.queryByText(MOCKED_LABELONE)).not.toBeInTheDocument()
    })

    test('does not render a secondary label when the value is an empty JSON array ("[]")', async () => {
      const dataWithEmptyArray = [...data]
      dataWithEmptyArray[schema[labelOneColumnName]] = '[]'

      renderComponent(
        {
          ...propsForNonHeaderMode,
          genericCardSchema: {
            ...genericCardSchema,
            secondaryLabels: [labelOneColumnName, 'labelTwo'],
          },
          data: dataWithEmptyArray,
        },
        'TableEntity',
      )

      await screen.findByTestId('CardFooter')
      expect(screen.queryByText('[]')).not.toBeInTheDocument()
      expect(screen.queryByText(MOCKED_LABELONE)).not.toBeInTheDocument()
    })

    test('does not render a secondary label when the value is a JSON array containing a single empty string (\'[""]\')', async () => {
      const dataWithEmptyStringArray = [...data]
      dataWithEmptyStringArray[schema[labelOneColumnName]] = '[""]'

      renderComponent(
        {
          ...propsForNonHeaderMode,
          genericCardSchema: {
            ...genericCardSchema,
            secondaryLabels: [labelOneColumnName, 'labelTwo'],
          },
          data: dataWithEmptyStringArray,
        },
        'TableEntity',
      )

      await screen.findByTestId('CardFooter')
      expect(screen.queryByText('[""]')).not.toBeInTheDocument()
      expect(screen.queryByText(MOCKED_LABELONE)).not.toBeInTheDocument()
    })
  })
})
