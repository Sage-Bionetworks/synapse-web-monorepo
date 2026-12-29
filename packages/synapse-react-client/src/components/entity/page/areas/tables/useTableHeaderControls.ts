import { EntityActionName } from '@/components/entity/actions/entityActionNames'
import { EntityActionRequest } from '@/components/entity/actions/useEntityActions'
import { EntityAreaHeaderControls } from '@/components/entity/page/areas/EntityAreaLayout'
import { isVersionHistoryShownInitially } from '@/components/entity/page/header/EntityPageEntityHeader'
import { useCallback, useState } from 'react'

/** What a table's tab controls of its entity header, and how its features use it */
export type TableHeaderControls = {
  /** For the tab's `EntityAreaLayout` */
  headerControls: EntityAreaHeaderControls
  /** Runs an action of the entity's menu as a click on it would */
  requestAction: (name: EntityActionName) => void
  isVersionHistoryShown: boolean
  toggleVersionHistory: () => void
}

/** The entity header's version history and requested actions, owned by a table's tab for its features */
export function useTableHeaderControls(
  isCurrentVersion: boolean,
): TableHeaderControls {
  const [isVersionHistoryShown, setIsVersionHistoryShown] = useState(() =>
    isVersionHistoryShownInitially(isCurrentVersion),
  )
  const [actionRequest, setActionRequest] = useState<EntityActionRequest>()
  const toggleVersionHistory = useCallback(
    () => setIsVersionHistoryShown(shown => !shown),
    [],
  )
  const requestAction = useCallback(
    (name: EntityActionName) =>
      setActionRequest(previous => ({ name, id: (previous?.id ?? 0) + 1 })),
    [],
  )
  return {
    headerControls: {
      actionRequest,
      isVersionHistoryShown,
      onToggleVersionHistory: toggleVersionHistory,
    },
    requestAction,
    isVersionHistoryShown,
    toggleVersionHistory,
  }
}
