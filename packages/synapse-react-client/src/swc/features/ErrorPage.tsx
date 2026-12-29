import ErrorPage, { ErrorPageProps } from '@/components/error/ErrorPage'
import { GwtRouter } from '../GwtRouter'

/** What SWC renders as `SRC.SynapseComponents.ErrorPage`: the error page, whose links are GWT place changes. */
export default function GwtErrorPage(props: ErrorPageProps) {
  return (
    <GwtRouter>
      <ErrorPage {...props} />
    </GwtRouter>
  )
}
