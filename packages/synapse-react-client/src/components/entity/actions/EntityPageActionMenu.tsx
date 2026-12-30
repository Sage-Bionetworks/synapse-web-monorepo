import EntityActionMenu from '@/components/entity/page/action_menu/EntityActionMenu'
import SkeletonButton from '@/components/Skeleton/SkeletonButton'
import { useEntityActions, UseEntityActionsOptions } from './useEntityActions'

export type EntityPageActionMenuProps = UseEntityActionsOptions

/**
 * The action menu of an entity's page (or of one of a project's areas): every action SynapseWebClient offered, with
 * its rules and dialogs. Shows a placeholder until the facts the actions depend on are known.
 */
export default function EntityPageActionMenu(props: EntityPageActionMenuProps) {
  const {
    actionConfiguration,
    menuConfiguration,
    layout,
    dialogs,
    addToDownloadListConfirmation,
    isLoading,
  } = useEntityActions(props)

  return (
    <>
      {isLoading ? (
        <SkeletonButton />
      ) : (
        <EntityActionMenu
          actionConfiguration={actionConfiguration}
          menuConfiguration={menuConfiguration}
          layout={layout}
        />
      )}
      {dialogs}
      {addToDownloadListConfirmation}
    </>
  )
}
