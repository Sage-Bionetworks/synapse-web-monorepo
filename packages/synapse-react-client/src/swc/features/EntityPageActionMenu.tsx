import EntityPageActionMenu, {
  EntityPageActionMenuProps,
} from '@/components/entity/actions/EntityPageActionMenu'
import { GwtRouter } from '../GwtRouter'

/**
 * What SWC renders as `SRC.SynapseComponents.EntityPageActionMenu`: an entity's (or a project area's) action menu,
 * whose navigations are GWT place changes.
 */
export default function GwtEntityPageActionMenu(
  props: EntityPageActionMenuProps,
) {
  return (
    <GwtRouter>
      <EntityPageActionMenu {...props} />
    </GwtRouter>
  )
}
