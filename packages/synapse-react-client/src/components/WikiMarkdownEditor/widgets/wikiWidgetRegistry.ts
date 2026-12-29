import { ADVANCED_WIDGETS } from './registry/advanced'
import { ENTITIES_WIDGETS } from './registry/entities'
import { LINKS_WIDGETS } from './registry/links'
import { MEDIA_WIDGETS } from './registry/media'
import { TABLES_WIDGETS } from './registry/tables'
import { TEAMS_WIDGETS } from './registry/teams'
import type { WikiWidgetRegistration } from './WikiWidgetDialogProps'
import { findWidgetAt, WikiWidgetLocation } from './wikiWidgetMarkup'

/** Every widget the wiki editor can insert or edit, keyed by the widget type written in its markup. */
export const WIKI_WIDGET_REGISTRY: Record<string, WikiWidgetRegistration> = {
  ...LINKS_WIDGETS,
  ...TEAMS_WIDGETS,
  ...ENTITIES_WIDGETS,
  ...TABLES_WIDGETS,
  ...ADVANCED_WIDGETS,
  ...MEDIA_WIDGETS,
}

/**
 * The registration whose dialog edits a widget of `widgetType`: the widget's own, or one that lists the type
 * in `alsoEdits` (e.g. the video dialog for `youtube`). Undefined when no dialog edits the type.
 */
export function findWidgetRegistration(
  widgetType: string,
  registry: Record<string, WikiWidgetRegistration> = WIKI_WIDGET_REGISTRY,
): WikiWidgetRegistration | undefined {
  if (Object.hasOwn(registry, widgetType)) {
    return registry[widgetType]
  }
  return Object.values(registry).find(registration =>
    registration.alsoEdits?.includes(widgetType),
  )
}

/** The widget under `cursor` in `markdown` and the registration whose dialog edits it, or null when there is none. */
export function findEditableWidget(
  markdown: string,
  cursor: number,
  registry: Record<string, WikiWidgetRegistration> = WIKI_WIDGET_REGISTRY,
): {
  location: WikiWidgetLocation
  registration: WikiWidgetRegistration
} | null {
  const location = findWidgetAt(markdown, cursor)
  const registration =
    location && findWidgetRegistration(location.descriptor.widgetType, registry)
  return location && registration ? { location, registration } : null
}
