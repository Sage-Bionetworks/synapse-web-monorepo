import {
  CreateProjectModal,
  CreateProjectModalProps,
} from '@/components/CreateProjectModal/CreateProjectModal'
import { GwtRouter } from '../GwtRouter'

/** What SWC renders as `SRC.SynapseComponents.CreateProjectModal`: the dialog that creates a project, whose links are GWT place changes. */
export default function GwtCreateProjectModal(props: CreateProjectModalProps) {
  return (
    <GwtRouter>
      <CreateProjectModal {...props} />
    </GwtRouter>
  )
}
