import type { WikiPageReference } from '@/synapse-queries/wiki/WikiPageReference'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { WIKI_OBJECT_TYPE } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  FileHandle,
  FileHandleResults,
  ObjectType,
  Reference,
} from '@sage-bionetworks/synapse-types'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpHandler, HttpResponse } from 'msw'
import type { ComponentType, ReactNode } from 'react'
import { vi } from 'vitest'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import type { WikiWidgetEntityFinderProps } from './WikiWidgetEntityFinder'

export const TEST_WIKI_PAGE: WikiPageReference = {
  ownerObjectId: 'syn1',
  ownerObjectType: ObjectType.ENTITY,
  wikiPageId: '2',
}

export const FAKE_FINDER_CONFIRM_BUTTON_NAME = 'Confirm finder selection'

/** What the fake entity finder confirms, and the props it last rendered with. Reset it in `beforeEach`. */
export const fakeEntityFinder = {
  selection: [] as Reference[],
  props: undefined as WikiWidgetEntityFinderProps | undefined,
  reset() {
    this.selection = []
    this.props = undefined
  },
}

/**
 * Stands in for `WikiWidgetEntityFinder`, which browses Synapse: while open, a dialog named by the
 * finder's title whose one button confirms `fakeEntityFinder.selection`. A test file installs it as
 * below; the import is dynamic because `vi.mock` factories run before the file's static imports.
 * ```ts
 * vi.mock(import('./WikiWidgetEntityFinder'), async importOriginal => ({
 *   ...(await importOriginal()),
 *   WikiWidgetEntityFinder: (await import('./wikiWidgetDialogTestUtils'))
 *     .FakeWikiWidgetEntityFinder,
 * }))
 * ```
 */
export function FakeWikiWidgetEntityFinder(
  props: WikiWidgetEntityFinderProps,
): ReactNode {
  fakeEntityFinder.props = props
  if (!props.open) {
    return null
  }
  return (
    <dialog open aria-label={props.title}>
      <button onClick={() => props.onConfirm(fakeEntityFinder.selection)}>
        {FAKE_FINDER_CONFIRM_BUTTON_NAME}
      </button>
    </dialog>
  )
}

/** Renders an open widget dialog for `TEST_WIKI_PAGE` with mock `onApply`/`onCancel`. */
export function renderWikiWidgetDialog(
  Dialog: ComponentType<WikiWidgetDialogProps>,
  props: Partial<WikiWidgetDialogProps> = {},
) {
  const onApply = vi.fn<WikiWidgetDialogProps['onApply']>()
  const onCancel = vi.fn<WikiWidgetDialogProps['onCancel']>()
  render(
    <Dialog
      open
      wikiPage={TEST_WIKI_PAGE}
      onApply={onApply}
      onCancel={onCancel}
      {...props}
    />,
    { wrapper: createWrapper() },
  )
  return { onApply, onCancel, user: userEvent.setup() }
}

/** Serves `list` as the attachments of every wiki page of an owner of `ownerObjectType`. */
export function getWikiAttachmentHandlesHandler(
  list: FileHandle[],
  ownerObjectType: ObjectType = ObjectType.ENTITY,
): HttpHandler {
  return http.get(
    `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${WIKI_OBJECT_TYPE(ownerObjectType)}/:ownerId/wiki2/:wikiId/attachmenthandles`,
    () => HttpResponse.json<FileHandleResults>({ list }),
  )
}
