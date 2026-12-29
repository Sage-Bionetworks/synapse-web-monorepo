import SynapseErrorPage, {
  SynapseErrorType,
} from 'synapse-react-client/components/error/ErrorPage'
export default function NotFoundPage() {
  return (
    <SynapseErrorPage
      type={SynapseErrorType.NOT_FOUND}
      // A not-found page offers no link to another place
      gotoPlace={() => {}}
    />
  )
}
