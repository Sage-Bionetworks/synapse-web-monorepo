import GridPage from '@/features/curator/GridPage/GridPage'
import { GwtRouter } from '../GwtRouter'

/** What SWC renders as `SRC.SynapseComponents.GridPage`: the grid page, reading its URL from GWT's history. */
export default function GwtGridPage() {
  return (
    <GwtRouter>
      <GridPage />
    </GwtRouter>
  )
}
