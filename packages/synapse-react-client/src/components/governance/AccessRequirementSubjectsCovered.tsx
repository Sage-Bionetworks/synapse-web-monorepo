import { AccessRequirementRelatedProjectsList } from '@/components/AccessRequirementRelatedProjectsList/AccessRequirementRelatedProjectsList'
import { EntityHeaderTable } from '@/components/EntityHeaderTable/EntityHeaderTable'
import { Box, Typography } from '@mui/material'
import {
  AccessRequirement,
  RestrictableObjectType,
} from '@sage-bionetworks/synapse-client'
import AccessRequirementTeamSubjectsList from './AccessRequirementTeamSubjectsList'

export const SUBJECTS_DEFINED_BY_ANNOTATIONS_TEXT =
  'Subjects controlled by this Access Requirement are defined by annotations on individual entities.'
export const ENTITIES_COVERED_TITLE = 'Entities Covered'

export type AccessRequirementSubjectsCoveredProps = {
  accessRequirement: AccessRequirement
}

/** The IDs of an access requirement's subjects of one type */
export function getSubjectIds(
  accessRequirement: AccessRequirement,
  type: RestrictableObjectType,
): string[] {
  return (accessRequirement.subjectIds ?? [])
    .filter(subject => subject.type === type && subject.id)
    .map(subject => subject.id!)
}

/** The projects, entities and teams an access requirement covers, for the Access and Compliance Team */
export default function AccessRequirementSubjectsCovered({
  accessRequirement,
}: AccessRequirementSubjectsCoveredProps) {
  const entityIds = getSubjectIds(
    accessRequirement,
    RestrictableObjectType.ENTITY,
  )
  const teamIds = getSubjectIds(accessRequirement, RestrictableObjectType.TEAM)
  return (
    <>
      {accessRequirement.subjectsDefinedByAnnotations && (
        <Typography variant="body1">
          {SUBJECTS_DEFINED_BY_ANNOTATIONS_TEXT}
        </Typography>
      )}
      <Box>
        <Typography variant="headline3" component="h4">
          {ENTITIES_COVERED_TITLE}
        </Typography>
        <AccessRequirementRelatedProjectsList
          accessRequirementId={accessRequirement.id!}
        />
        {entityIds.length > 0 && (
          <EntityHeaderTable
            references={entityIds.map(targetId => ({ targetId }))}
            isEditable={false}
          />
        )}
        <AccessRequirementTeamSubjectsList teamIds={teamIds} />
      </Box>
    </>
  )
}
