import { useGetFeatureFlag } from '@/synapse-queries/featureflags/useGetFeatureFlag'
import { useIsCurrentUserACTMember } from '@/synapse-queries/user/useUserBundle'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import AddCircleOutlineOutlined from '@mui/icons-material/AddCircleOutlineOutlined'
import ArrowDropDown from '@mui/icons-material/ArrowDropDown'
import AttachFile from '@mui/icons-material/AttachFile'
import Edit from '@mui/icons-material/Edit'
import InsertLink from '@mui/icons-material/Link'
import PhotoCamera from '@mui/icons-material/PhotoCamera'
import Videocam from '@mui/icons-material/Videocam'
import { Button, IconButton, Menu, MenuItem, Tooltip } from '@mui/material'
import { ReactNode, Suspense, useId, useMemo, useState } from 'react'
import { TOOLBAR_BUTTON_SX } from '../../Markdown/MarkdownEditor'
import { useWikiMarkdownEditorContext } from '../WikiMarkdownEditorContext'
import type {
  WikiWidgetAttachmentChanges,
  WikiWidgetRegistration,
} from './WikiWidgetDialogProps'
import { findEditableWidget, WIKI_WIDGET_REGISTRY } from './wikiWidgetRegistry'

export const INSERT_MENU_LABEL = 'Insert'
export const AT_INSERT_MENU_LABEL = '@ Insert'
export const AT_INSERT_MENU_TOOLTIP =
  'WARNING! These are unreleased widgets, whose syntax may change in the future.'
export const EDIT_WIDGET_LABEL = 'Edit Synapse Widget'
export const EDIT_WIDGET_TOOLTIP =
  'Edit an existing Synapse Widget (must place cursor on widget markdown to enable)'

type WikiWidgetMenu = WikiWidgetRegistration['menu']

/** A menu item that writes fixed markup, with no dialog, at its SynapseWebClient menu position. */
type WikiDirectInsert = Pick<
  WikiWidgetRegistration,
  'label' | 'menu' | 'menuOrder' | 'gate'
> & { markup: string }

/** The templates SynapseWebClient's menus inserted as written, for the author to fill in. */
export const WIKI_DIRECT_INSERTS: WikiDirectInsert[] = [
  {
    label: 'Intended Data Use Report',
    menu: 'insert',
    menuOrder: 9,
    gate: 'act',
    markup: '${iduReport?accessRestrictionId=12345}',
  },
  {
    label: 'Table of Contents',
    menu: 'insert',
    menuOrder: 20,
    markup: '${toc}',
  },
  {
    label: 'Challenge Participants List',
    menu: 'atInsert',
    menuOrder: 1,
    markup: '${challengeParticipants?challengeId=123&isInTeam=false}',
  },
  {
    label: 'Challenge Teams List',
    menu: 'atInsert',
    menuOrder: 2,
    markup: '${challengeTeams?challengeId=123}',
  },
  {
    label: 'Register Challenge Team Button',
    menu: 'atInsert',
    menuOrder: 5,
    markup: '${registerChallengeTeam?challengeId=123&buttonText=Register team}',
  },
  {
    label: 'Tutorial Wizard',
    menu: 'atInsert',
    menuOrder: 8,
    markup: '${tutorial?entityId=syn123&text=Tutorial}',
  },
  {
    label: 'Wiki Files Preview',
    menu: 'atInsert',
    menuOrder: 9,
    markup: '${wikifilepreview}',
  },
]

/** The Insert menu's item that opens the user and team picker, at its SynapseWebClient menu position */
export const USER_MENU_ITEM: Pick<
  WikiWidgetRegistration,
  'label' | 'menu' | 'menuOrder' | 'gate'
> = { label: 'User', menu: 'insert', menuOrder: 24 }

/** SynapseWebClient's toolbar icon buttons that open a widget's dialog, as it labelled them. */
export const WIKI_WIDGET_SHORTCUTS = [
  {
    widgetType: 'previewattachment',
    label: 'Insert Attachment',
    Icon: AttachFile,
  },
  { widgetType: 'image', label: 'Insert Image', Icon: PhotoCamera },
  { widgetType: 'video', label: 'Insert Video', Icon: Videocam },
  { widgetType: 'link', label: 'Insert Link', Icon: InsertLink },
] as const

type WikiWidgetMenuItem = Pick<
  WikiWidgetRegistration,
  'label' | 'menu' | 'menuOrder' | 'gate'
> & { onSelect: () => void }

/** The open widget dialog, and the widget it replaces when one is being edited. */
type OpenWidgetDialog = {
  widgetType: string
  registration: WikiWidgetRegistration
  initialParams?: Record<string, string>
  replacing?: { start: number; end: number }
}

function WidgetMenuButton(props: {
  label: string
  tooltip?: string
  startIcon?: ReactNode
  items: WikiWidgetMenuItem[]
}) {
  const { label, tooltip, startIcon, items } = props
  const menuId = useId()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  return (
    <>
      <Tooltip title={tooltip} describeChild>
        <Button
          size="small"
          startIcon={startIcon}
          endIcon={<ArrowDropDown />}
          aria-haspopup="menu"
          aria-controls={anchor ? menuId : undefined}
          aria-expanded={anchor ? 'true' : undefined}
          onClick={e => setAnchor(e.currentTarget)}
        >
          {label}
        </Button>
      </Tooltip>
      <Menu
        id={menuId}
        anchorEl={anchor}
        open={anchor !== null}
        onClose={() => setAnchor(null)}
      >
        {items.map(item => (
          <MenuItem
            key={item.label}
            onClick={() => {
              setAnchor(null)
              item.onSelect()
            }}
          >
            {item.label}
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}

export type WikiWidgetInsertMenuProps = {
  /** The widgets offered, keyed by the widget type written in their markup. Defaults to every registered widget. */
  registry?: Record<string, WikiWidgetRegistration>
}

/**
 * The wiki editor's widget commands, as SynapseWebClient had them: "Edit Synapse Widget" for the widget under the
 * cursor, the Insert menu, the "@ Insert" menu of unreleased widgets when the `ADD_WIKI_WIDGETS` feature is on, and
 * icon buttons for the attachment, image, video and link dialogs. Render it in a `WikiMarkdownEditor`'s `insertMenu`.
 */
export function WikiWidgetInsertMenu(props: WikiWidgetInsertMenuProps) {
  const { registry = WIKI_WIDGET_REGISTRY } = props
  const { wikiPage, markdown, selection, editor, updateAttachments } =
    useWikiMarkdownEditorContext()
  const { data: isACTMember = false } = useIsCurrentUserACTMember()
  const showUnreleasedWidgets = useGetFeatureFlag(
    FeatureFlagEnum.ADD_WIKI_WIDGETS,
  )
  const [openDialog, setOpenDialog] = useState<OpenWidgetDialog | null>(null)

  const editableWidget = useMemo(
    () => findEditableWidget(markdown, selection.start, registry),
    [markdown, selection.start, registry],
  )

  const menuItems = useMemo(() => {
    const items: WikiWidgetMenuItem[] = [
      ...Object.entries(registry).map(([widgetType, registration]) => ({
        ...registration,
        onSelect: () => setOpenDialog({ widgetType, registration }),
      })),
      ...WIKI_DIRECT_INSERTS.map(insert => ({
        ...insert,
        onSelect: () => editor.insertAtCursor(insert.markup),
      })),
      { ...USER_MENU_ITEM, onSelect: () => editor.openMentionPicker() },
    ]
      .filter(
        ({ gate }) => gate === undefined || (gate === 'act' && isACTMember),
      )
      .toSorted((a, b) => a.menuOrder - b.menuOrder)
    return {
      insert: items.filter(item => item.menu === 'insert'),
      atInsert: items.filter(item => item.menu === 'atInsert'),
    } satisfies Record<WikiWidgetMenu, WikiWidgetMenuItem[]>
  }, [registry, isACTMember, editor])

  const shortcuts = WIKI_WIDGET_SHORTCUTS.filter(({ widgetType }) =>
    Object.hasOwn(registry, widgetType),
  )

  const editWidgetUnderCursor = () => {
    if (editableWidget) {
      const { location, registration } = editableWidget
      setOpenDialog({
        widgetType: location.descriptor.widgetType,
        registration,
        initialParams: location.descriptor.params,
        replacing: { start: location.start, end: location.end },
      })
    }
  }

  const applyDialog = (
    markup: string,
    attachments?: WikiWidgetAttachmentChanges,
  ) => {
    if (openDialog?.replacing) {
      editor.replaceRange(
        openDialog.replacing.start,
        openDialog.replacing.end,
        markup,
      )
    } else {
      editor.insertAtCursor(markup)
    }
    if (attachments) {
      updateAttachments(attachments)
    }
    setOpenDialog(null)
  }

  const WidgetDialog = openDialog?.registration.Dialog

  return (
    <>
      <Tooltip title={EDIT_WIDGET_TOOLTIP} describeChild>
        {/* A disabled button fires no events, so the tooltip is on a wrapper */}
        <span>
          <Button
            size="small"
            startIcon={<Edit />}
            disabled={editableWidget === null}
            onClick={editWidgetUnderCursor}
          >
            {EDIT_WIDGET_LABEL}
          </Button>
        </span>
      </Tooltip>
      <WidgetMenuButton
        label={INSERT_MENU_LABEL}
        startIcon={<AddCircleOutlineOutlined />}
        items={menuItems.insert}
      />
      {showUnreleasedWidgets && (
        <WidgetMenuButton
          label={AT_INSERT_MENU_LABEL}
          tooltip={AT_INSERT_MENU_TOOLTIP}
          items={menuItems.atInsert}
        />
      )}
      {shortcuts.map(({ widgetType, label, Icon }) => (
        <Tooltip key={widgetType} title={label}>
          <IconButton
            size="small"
            aria-label={label}
            sx={TOOLBAR_BUTTON_SX}
            onClick={() =>
              setOpenDialog({ widgetType, registration: registry[widgetType] })
            }
          >
            <Icon fontSize="inherit" />
          </IconButton>
        </Tooltip>
      ))}
      {openDialog && WidgetDialog && (
        <Suspense fallback={null}>
          <WidgetDialog
            open
            widgetType={openDialog.widgetType}
            initialParams={openDialog.initialParams}
            wikiPage={wikiPage}
            onApply={applyDialog}
            onCancel={() => setOpenDialog(null)}
          />
        </Suspense>
      )}
    </>
  )
}

export default WikiWidgetInsertMenu
