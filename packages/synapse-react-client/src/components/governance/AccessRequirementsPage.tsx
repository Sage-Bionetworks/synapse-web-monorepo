import AccessRequirementList from '@/components/AccessRequirementList/AccessRequirementList'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { useIsCurrentUserACTMember } from '@/synapse-queries/user/useUserBundle'
import { useDocumentMetadata } from '@/utils/context/DocumentMetadataContext'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { INVALID_AR_ID_TEXT } from '@/components/governance/governanceTexts'
import { AccessRequirementSubject } from '@/utils/places/AccessRequirementPlaceToken'
import { Container } from '@mui/material'
import { RestrictableObjectType as LegacyRestrictableObjectType } from '@sage-bionetworks/synapse-types'
import { useState } from 'react'
import AccessRequirementsForAct from './AccessRequirementsForAct'

export const ACCESS_REQUIREMENTS_PAGE_TITLE = 'Access Requirements'

export type AccessRequirementsPageProps = {
  subject: AccessRequirementSubject | null
}

/**
 * The access requirements of an entity or team at an `AccessRequirements:` place: managed by the Access and Compliance
 * Team, or for anyone else the requirements to meet.
 */
export default function AccessRequirementsPage({
  subject,
}: AccessRequirementsPageProps) {
  const { isAuthenticated } = useSynapseContext()
  const { data: isACT = false, isLoading: isLoadingIsACT } =
    useIsCurrentUserACTMember({ enabled: isAuthenticated })
  // Re-mounts the list when a user rejects terms, so it shows the requirements afresh
  const [listKey, setListKey] = useState(0)
  useDocumentMetadata({ title: ACCESS_REQUIREMENTS_PAGE_TITLE })

  if (!subject) {
    return <ErrorBanner error={INVALID_AR_ID_TEXT} />
  }
  if (isLoadingIsACT) {
    return <SynapseSpinner />
  }
  if (isACT) {
    return <AccessRequirementsForAct subject={subject} />
  }
  return (
    <Container maxWidth="lg" sx={{ pb: '40px' }}>
      <AccessRequirementList
        key={listKey}
        subjectId={subject.id}
        subjectType={subject.type as LegacyRestrictableObjectType}
        renderAsModal={false}
        onHide={() => setListKey(key => key + 1)}
      />
    </Container>
  )
}
