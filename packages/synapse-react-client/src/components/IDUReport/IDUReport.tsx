import { useGetPublicSubmissionInfoInfinite } from '@/synapse-queries'
import { Fragment, useEffect } from 'react'
import { useInView } from 'react-intersection-observer'
import {
  LoadingSubmissionInfoCard,
  ResearchProjectSubmissionInfoCard,
} from './IDUReportSubmissionInfo'
import { PublicSchemaSubmissionInfoCard } from './PublicSchemaSubmissionInfoCard'

export type IDUReportProps = {
  accessRequirementId: string
}

/**
 * The public information of each approved submission to an access requirement: the Intended Data
 * Use of a ManagedACTAccessRequirement, or the public answers of a JsonSchemaAccessRequirement.
 */
export function IDUReport(props: IDUReportProps): React.ReactNode {
  const { accessRequirementId } = props
  // Load the next page when this ref comes into view.
  const { ref, inView } = useInView()

  const {
    data,
    status,
    isLoading,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useGetPublicSubmissionInfoInfinite(accessRequirementId, {
    throwOnError: true,
  })
  useEffect(() => {
    if (
      status === 'success' &&
      !isFetchingNextPage &&
      hasNextPage &&
      fetchNextPage &&
      inView
    ) {
      fetchNextPage()
    }
  }, [status, hasNextPage, isFetchingNextPage, fetchNextPage, inView])

  const allRows = data?.pages.flatMap(page => page.results) ?? []

  return (
    <>
      {allRows.length > 0 && (
        <div className="IDUReport">
          {allRows.map(item => {
            return (
              <Fragment key={JSON.stringify(item)}>
                {item.templateRef ? (
                  <PublicSchemaSubmissionInfoCard info={item} />
                ) : (
                  <ResearchProjectSubmissionInfoCard info={item} />
                )}
                <hr />
              </Fragment>
            )
          })}
          {/* To trigger loading the next page */}
          <div ref={ref} />
        </div>
      )}
      {(isLoading || isFetchingNextPage) && (
        <>
          <LoadingSubmissionInfoCard />
          <LoadingSubmissionInfoCard />
        </>
      )}
    </>
  )
}
export default IDUReport
