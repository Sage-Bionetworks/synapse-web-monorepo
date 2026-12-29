import { server } from '@/mocks/msw/server'
import { ENTITY_BUNDLE_V2 } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { Reference } from '@sage-bionetworks/synapse-types'
import { screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BIODALLIANCE_WIDGET_LABEL } from '../registry/advanced'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import BiodallianceWidgetDialog, {
  BIODALLIANCE_MESSAGES,
  classifyTrackFile,
  getUnreadableSourcesMessage,
} from './BiodallianceWidgetDialog'
import {
  FAKE_FINDER_CONFIRM_BUTTON_NAME,
  fakeEntityFinder,
  renderWikiWidgetDialog,
} from './wikiWidgetDialogTestUtils'

vi.mock(import('./WikiWidgetEntityFinder'), async importOriginal => ({
  ...(await importOriginal()),
  WikiWidgetEntityFinder: (await import('./wikiWidgetDialogTestUtils'))
    .FakeWikiWidgetEntityFinder,
}))

const FILE_ENTITY = 'org.sagebionetworks.repo.model.FileEntity' as const
const FOLDER = 'org.sagebionetworks.repo.model.Folder' as const

// Entity ID → what its bundle holds.
const FILES: Record<string, { concreteType: string; fileName?: string }> = {
  syn40: { concreteType: FILE_ENTITY, fileName: 'reads.vcf.gz' },
  syn41: { concreteType: FILE_ENTITY, fileName: 'reads.vcf.gz.tbi' },
  syn42: { concreteType: FILE_ENTITY, fileName: 'notes.txt' },
  syn43: { concreteType: FOLDER },
  syn44: { concreteType: FILE_ENTITY, fileName: 'coverage.bw' },
}

const BACKEND = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

function serveFileBundles() {
  const resolver = ({
    params,
  }: {
    params: Partial<Record<string, string | readonly string[]>>
  }) => {
    const entityId = params.entityId as string
    const version = Number(params.versionNumber ?? 7)
    return HttpResponse.json({
      entity: {
        id: entityId,
        versionNumber: version,
        concreteType: FILES[entityId].concreteType,
      },
      fileName: FILES[entityId].fileName,
    })
  }
  server.use(
    http.post(`${BACKEND}${ENTITY_BUNDLE_V2(':entityId')}`, resolver),
    http.post(
      `${BACKEND}${ENTITY_BUNDLE_V2(':entityId', ':versionNumber')}`,
      resolver,
    ),
  )
}

const renderDialog = (props?: Partial<WikiWidgetDialogProps>) =>
  renderWikiWidgetDialog(BiodallianceWidgetDialog, props)

async function chooseFile(
  user: UserEvent,
  buttonName: string,
  reference: Reference,
) {
  fakeEntityFinder.selection = [reference]
  await user.click(screen.getByRole('button', { name: buttonName }))
  await user.click(
    screen.getByRole('button', { name: FAKE_FINDER_CONFIRM_BUTTON_NAME }),
  )
}

const BIGWIG_SOURCE =
  '{"name":"Coverage", "entityId":"syn44", "entityVersion":"3", "styleType":"default", "styleGlyphType":"HISTOGRAM", "color":"#ff0000", "type":"BIGWIG", "height":"50"}'

describe('classifyTrackFile', () => {
  const file = (fileName: string) => ({
    entity: {
      id: 'syn9',
      versionNumber: 2,
      name: fileName,
      concreteType: FILE_ENTITY,
    },
    fileName,
  })

  it.each([
    ['a.bed', 'BED'],
    ['a.bed.gz', 'BED'],
    ['a.BED.GZ', 'BED'],
    ['a.vcf', 'VCF'],
    ['a.Vcf.Gz', 'VCF'],
    ['a.bw', 'BIGWIG'],
    ['a.bigwig', 'BIGWIG'],
    ['a.BigWig', 'BIGWIG'],
  ])('reads %s as a %s source', (fileName, sourceType) => {
    expect(classifyTrackFile('source', file(fileName))).toEqual({
      entityId: 'syn9',
      entityVersion: '2',
      sourceType,
    })
  })

  it.each(['a.txt', 'a.bed.tbi', 'a.gz'])(
    'refuses %s as a source',
    fileName => {
      expect(classifyTrackFile('source', file(fileName))).toEqual({
        error: BIODALLIANCE_MESSAGES.unsupportedSourceFile,
      })
    },
  )

  it.each(['a.vcf.gz.tbi', 'a.bed.gz.TBI'])(
    'reads %s as an index',
    fileName => {
      expect(classifyTrackFile('index', file(fileName))).toEqual({
        indexEntityId: 'syn9',
        indexEntityVersion: '2',
      })
    },
  )

  it('refuses an index that is not a .tbi file', () => {
    expect(classifyTrackFile('index', file('a.vcf.gz'))).toEqual({
      error: 'Unrecognized index file: a.vcf.gz',
    })
  })

  it.each(['source', 'index'] as const)(
    'refuses a folder as the %s',
    trackFile => {
      expect(
        classifyTrackFile(trackFile, {
          entity: { id: 'syn9', name: 'folder', concreteType: FOLDER },
        }),
      ).toEqual({ error: BIODALLIANCE_MESSAGES.notAFile })
    },
  )
})

describe('BiodallianceWidgetDialog', () => {
  beforeEach(() => {
    fakeEntityFinder.reset()
    serveFileBundles()
  })

  it('writes a genome browser with a tabix track', async () => {
    const { onApply, user } = renderDialog()
    expect(
      screen.getByRole('dialog', { name: BIODALLIANCE_WIDGET_LABEL }),
    ).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Add Track' }))
    await user.type(screen.getByLabelText('Track 1 source name'), 'Reads')
    await chooseFile(user, 'Find Track 1 file', {
      targetId: 'syn40',
      targetVersionNumber: 3,
    })
    expect(fakeEntityFinder.props).toMatchObject({
      title: 'Find Genome Browser File',
    })
    expect(await screen.findByDisplayValue('syn40.3')).toBeVisible()
    await chooseFile(user, 'Find Track 1 tabix file', { targetId: 'syn41' })
    expect(await screen.findByDisplayValue('syn41.7')).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${biodalliance13?chr=1&species=HUMAN&viewStart=3025001&viewEnd=3525001&source0=' +
        '%7B"name":"Reads"%2C "entityId":"syn40"%2C "entityVersion":"3"%2C "indexEntityId":"syn41"%2C ' +
        '"indexEntityVersion":"7"%2C "styleType":"default"%2C "styleGlyphType":"HISTOGRAM"%2C ' +
        '"color":"#808080"%2C "type":"VCF"%2C "height":"30"%7D}',
    )
  })

  it('edits a genome browser, showing its tracks and replacing other params', async () => {
    const { onApply, user } = renderDialog({
      initialParams: {
        chr: '2',
        species: 'mouse',
        viewStart: '10',
        viewEnd: '20',
        source0: BIGWIG_SOURCE,
        legacy: 'x',
      },
    })
    expect(screen.getByRole('button', { name: 'Mouse' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByLabelText('chr')).toHaveValue('2')
    expect(screen.getByLabelText('View start')).toHaveValue('10')
    expect(screen.getByLabelText('View end')).toHaveValue('20')
    expect(screen.getByLabelText('Track 1 source name')).toHaveValue('Coverage')
    expect(screen.getByLabelText('Track 1 file')).toHaveValue('syn44.3')
    expect(screen.getByLabelText('Track 1 height (px)')).toHaveValue('50')

    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${biodalliance13?chr=2&species=MOUSE&viewStart=10&viewEnd=20&source0=' +
        '%7B"name":"Coverage"%2C "entityId":"syn44"%2C "entityVersion":"3"%2C "styleType":"default"%2C ' +
        '"styleGlyphType":"HISTOGRAM"%2C "color":"#ff0000"%2C "type":"BIGWIG"%2C "height":"50"%7D}',
    )
  })

  it.each([
    [{ chr: '' }, BIODALLIANCE_MESSAGES.chrRequired],
    [{ viewStart: '' }, BIODALLIANCE_MESSAGES.viewStartRequired],
    [{ viewEnd: '' }, BIODALLIANCE_MESSAGES.viewEndRequired],
    [{ chr: 'X' }, BIODALLIANCE_MESSAGES.notIntegers],
    [{ viewEnd: '1.5' }, BIODALLIANCE_MESSAGES.notIntegers],
    [{ chr: '0' }, BIODALLIANCE_MESSAGES.chrTooSmall],
    [{ viewStart: '-1' }, BIODALLIANCE_MESSAGES.viewStartNegative],
    [
      { viewStart: '30', viewEnd: '20' },
      BIODALLIANCE_MESSAGES.viewEndBeforeStart,
    ],
  ])('refuses the location %o', async (location, message) => {
    const { onApply, user } = renderDialog({ initialParams: location })
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(onApply).not.toHaveBeenCalled()
  })

  it.each([
    ['abc', 'Invalid track height: For input string: "abc"'],
    ['0', BIODALLIANCE_MESSAGES.trackHeightTooSmall],
  ])('refuses a track height of %s', async (height, message) => {
    const { onApply, user } = renderDialog({
      initialParams: { source0: BIGWIG_SOURCE },
    })
    const input = screen.getByLabelText('Track 1 height (px)')
    await user.clear(input)
    await user.type(input, height)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(onApply).not.toHaveBeenCalled()
  })

  it('requires a source file for each track', async () => {
    const { onApply, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Add Track' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      BIODALLIANCE_MESSAGES.sourceFileRequired,
    )
    expect(onApply).not.toHaveBeenCalled()
  })

  it('requires an index file for a tabix track', async () => {
    const { onApply, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Add Track' }))
    await chooseFile(user, 'Find Track 1 file', { targetId: 'syn40' })
    expect(await screen.findByDisplayValue('syn40.7')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      BIODALLIANCE_MESSAGES.indexFileRequired,
    )
    expect(onApply).not.toHaveBeenCalled()
  })

  it.each([
    ['file', 'syn44', 'syn42', BIODALLIANCE_MESSAGES.unsupportedSourceFile],
    ['file', 'syn44', 'syn43', BIODALLIANCE_MESSAGES.notAFile],
    ['tabix file', 'syn41', 'syn42', 'Unrecognized index file: notes.txt'],
  ])(
    'clears the track %s chosen as %s when %s is refused: %s',
    async (field, acceptedId, refusedId, message) => {
      const { user } = renderDialog()
      await user.click(screen.getByRole('button', { name: 'Add Track' }))
      const fileField = screen.getByLabelText(`Track 1 ${field}`)
      await chooseFile(user, `Find Track 1 ${field}`, { targetId: acceptedId })
      expect(await screen.findByDisplayValue(`${acceptedId}.7`)).toBe(fileField)
      await chooseFile(user, `Find Track 1 ${field}`, { targetId: refusedId })
      expect(await screen.findByRole('alert')).toHaveTextContent(message)
      expect(fileField).toHaveValue('')
    },
  )

  it('reports tracks it cannot read and refuses to save without them', async () => {
    const { onApply, user } = renderDialog({
      initialParams: {
        source0: 'not json',
        source1: BIGWIG_SOURCE.replace('"height":"50"', '"height":50'),
        source2: '7',
      },
    })
    const message = getUnreadableSourcesMessage(['source0', 'source2'])
    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(screen.getByLabelText('Track 1 source name')).toHaveValue('Coverage')
    // A value that isn't a string is replaced by its default.
    expect(screen.getByLabelText('Track 1 height (px)')).toHaveValue('30')
    expect(
      screen.queryByLabelText('Track 2 source name'),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getAllByRole('alert')).toHaveLength(2)
    expect(screen.getAllByRole('alert')[1]).toHaveTextContent(message)
    expect(onApply).not.toHaveBeenCalled()
  })

  it('reorders and deletes selected tracks', async () => {
    const { onApply, user } = renderDialog({
      initialParams: {
        source0: BIGWIG_SOURCE,
        source1: BIGWIG_SOURCE.replace('Coverage', 'Second'),
      },
    })
    await user.click(screen.getByRole('checkbox', { name: 'Select track 1' }))
    await user.click(
      screen.getByRole('button', { name: 'Move selected track down' }),
    )
    expect(screen.getByLabelText('Track 1 source name')).toHaveValue('Second')
    await user.click(
      screen.getByRole('button', { name: 'Delete selected tracks' }),
    )
    expect(
      screen.queryByLabelText('Track 2 source name'),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      expect.stringContaining('source0=%7B"name":"Second"'),
    )
  })

  it('moves a selected track up, and selects all tracks to delete them', async () => {
    const { onApply, user } = renderDialog({
      initialParams: {
        source0: BIGWIG_SOURCE,
        source1: BIGWIG_SOURCE.replace('Coverage', 'Second'),
        source2: BIGWIG_SOURCE.replace('Coverage', 'Third'),
      },
    })
    await user.click(screen.getByRole('checkbox', { name: 'Select track 3' }))
    await user.click(
      screen.getByRole('button', { name: 'Move selected track up' }),
    )
    expect(screen.getAllByLabelText(/^Track \d source name$/)).toEqual([
      expect.objectContaining({ value: 'Coverage' }),
      expect.objectContaining({ value: 'Third' }),
      expect.objectContaining({ value: 'Second' }),
    ])

    await user.click(
      screen.getByRole('checkbox', { name: 'Select all tracks' }),
    )
    for (const track of ['track 1', 'track 2', 'track 3']) {
      expect(
        screen.getByRole('checkbox', { name: `Select ${track}` }),
      ).toBeChecked()
    }
    await user.click(
      screen.getByRole('button', { name: 'Delete selected tracks' }),
    )
    expect(
      screen.queryByLabelText('Track 1 source name'),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${biodalliance13?chr=1&species=HUMAN&viewStart=3025001&viewEnd=3525001}',
    )
  })

  it('calls onCancel on Cancel', async () => {
    const { onCancel, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalled()
  })
})
