import { ErrorBanner } from '@/components/error/ErrorBanner'
import ErrorPage, { SynapseErrorType } from '@/components/error/ErrorPage'
import { SynapsePlace } from '@/utils/places/SynapsePlaceToken'
import { DoiObjectType } from '@sage-bionetworks/synapse-client/generated/models/DoiObjectType'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import { useNavigate } from 'react-router'

/** The entity page's error: not found or access denied, else the error */
export default function EntityPageError({
  error,
  place,
}: {
  error: SynapseClientError | Error
  place: SynapsePlace
}) {
  const navigate = useNavigate()
  if (
    error instanceof SynapseClientError &&
    (error.status === 404 || error.status === 403)
  ) {
    return (
      <ErrorPage
        type={
          error.status === 404
            ? SynapseErrorType.NOT_FOUND
            : SynapseErrorType.ACCESS_DENIED
        }
        id={place.entityId}
        version={place.versionNumber}
        objectType={DoiObjectType.ENTITY}
        gotoPlace={path => void navigate(path)}
      />
    )
  }
  return <ErrorBanner error={error} />
}
