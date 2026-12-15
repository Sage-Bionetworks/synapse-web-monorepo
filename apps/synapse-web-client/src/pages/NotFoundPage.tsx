import { data } from 'react-router'
import SynapseErrorPage, {
  SynapseErrorType,
} from 'synapse-react-client/components/error/ErrorPage'

export function loader() {
  return data(null, { status: 404 })
}

export default function NotFoundPage() {
  return (
    <SynapseErrorPage
      type={SynapseErrorType.NOT_FOUND}
      // A not-found page offers no link to another place
      gotoPlace={() => {}}
    />
  )
}
