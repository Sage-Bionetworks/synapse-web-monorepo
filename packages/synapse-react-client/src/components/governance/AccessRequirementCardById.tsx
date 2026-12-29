import AccessRequirementCard from '@/components/governance/AccessRequirementCard'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { useGetGeneratedAccessRequirement } from '@/synapse-queries/dataaccess/useAccessRequirementManagement'

export type AccessRequirementCardByIdProps = { accessRequirementId: string }

/** The access requirement's card, once it loads */
export default function AccessRequirementCardById({
  accessRequirementId,
}: AccessRequirementCardByIdProps) {
  const { data, isLoading, error } =
    useGetGeneratedAccessRequirement(accessRequirementId)
  if (error) {
    return <ErrorBanner error={error} />
  }
  if (isLoading || !data) {
    return <SynapseSpinner />
  }
  return <AccessRequirementCard accessRequirement={data} />
}
