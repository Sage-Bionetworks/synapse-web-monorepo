import { EntityLink } from '@/components/EntityLink'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import AccessRequirementCard from '@/components/governance/AccessRequirementCard'
import { getSubjectIds } from '@/components/governance/AccessRequirementSubjectsCovered'
import AccessRequirementSubmissionRow from '@/components/governance/AccessRequirementSubmissionRow'
import AccessRequirementTeamSubjectsList from '@/components/governance/AccessRequirementTeamSubjectsList'
import {
  ACCESSOR_FILTER_LABEL,
  ACT_DASHBOARD_LINK_TEXT,
  getWrongTypeText,
  HIDE_AR_TEXT,
  INVALID_AR_ID_TEXT,
  LOAD_MORE_TEXT,
  SHOW_AR_TEXT,
  STATE_FILTER_LABEL,
  STATE_FILTER_PLACEHOLDER,
  USER_FILTER_PLACEHOLDER,
} from '@/components/governance/governanceTexts'
import ManagedAccessRequirementSummary from '@/components/governance/ManagedAccessRequirementSummary'
import ProjectedExpirationDate from '@/components/governance/ProjectedExpirationDate'
import PlacePageLayout from '@/components/layout/PlacePageLayout'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import UserSearchBox from '@/components/UserSearchBox/UserSearchBox'
import { useGetGeneratedAccessRequirement } from '@/synapse-queries/dataaccess/useAccessRequirementManagement'
import { useGetAccessRequirementSubmissionsInfinite } from '@/synapse-queries/dataaccess/useActReview'
import { useGetEntityHeaders } from '@/synapse-queries/entity/useGetEntityHeaders'
import { useDocumentMetadata } from '@/utils/context/DocumentMetadataContext'
import {
  ACT_DATA_ACCESS_SUBMISSION_DASHBOARD_PATH,
  AccessRequirementSubmissionsFilters,
  getActDataAccessSubmissionsPath,
} from '@/utils/places/ActPlaceToken'
import {
  Box,
  Button,
  FormControl,
  InputLabel,
  Link,
  MenuItem,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TableSortLabel,
  Typography,
} from '@mui/material'
import {
  ManagedACTAccessRequirement,
  RestrictableObjectType,
  SubmissionPageRequest,
  SubmissionState,
  SubmissionPageRequestOrderByEnum,
  instanceOfManagedACTAccessRequirement,
} from '@sage-bionetworks/synapse-client'
import { TYPE_FILTER } from '@sage-bionetworks/synapse-types'
import { useMemo, useState } from 'react'
import { Link as RouterLink, useNavigate } from 'react-router'

export type AccessRequirementSubmissionsPageProps = {
  filters: AccessRequirementSubmissionsFilters
}

export const REVIEW_REQUESTS_TITLE = 'Review Requests For Access'
export const SUBMITTED_ON_TEXT = 'Submitted On'

const STATE_FILTER_LABEL_ID = 'accessRequirementSubmissionsStateFilterLabel'
const ACCESSOR_FILTER_INPUT_ID = 'accessRequirementSubmissionsAccessorFilter'

function AccessRequirementSubjects({
  accessRequirement,
}: {
  accessRequirement: ManagedACTAccessRequirement
}) {
  const teamIds = getSubjectIds(accessRequirement, RestrictableObjectType.TEAM)
  const entityIds = useMemo(
    () => getSubjectIds(accessRequirement, RestrictableObjectType.ENTITY),
    [accessRequirement],
  )
  const references = useMemo(
    () => entityIds.map(targetId => ({ targetId })),
    [entityIds],
  )
  const { data: entityHeaders } = useGetEntityHeaders(references, {
    enabled: references.length > 0,
  })
  const headersById = useMemo(
    () => new Map(entityHeaders?.results.map(header => [header.id, header])),
    [entityHeaders],
  )
  return (
    <Typography
      variant="h5"
      component="div"
      sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}
    >
      {teamIds.length > 0 && (
        <AccessRequirementTeamSubjectsList teamIds={teamIds} />
      )}
      {entityHeaders &&
        entityIds.map(entityId => {
          // Synapse leaves out the headers of entities the reviewer can't read or that were deleted
          const header = headersById.get(entityId)
          return header ? (
            <EntityLink key={entityId} entity={header} />
          ) : (
            <span key={entityId}>{entityId}</span>
          )
        })}
    </Typography>
  )
}

type SubmissionsProps = {
  accessRequirement: ManagedACTAccessRequirement
  filters: AccessRequirementSubmissionsFilters
}

function AccessRequirementSubmissions({
  accessRequirement,
  filters,
}: SubmissionsProps) {
  const navigate = useNavigate()
  const [isArVisible, setIsArVisible] = useState(false)
  const [isAscending, setIsAscending] = useState(false)
  const request = useMemo<Omit<SubmissionPageRequest, 'nextPageToken'>>(
    () => ({
      accessRequirementId: String(accessRequirement.id),
      accessorId: filters.accessorId,
      filterBy: filters.state,
      orderBy: SubmissionPageRequestOrderByEnum.CREATED_ON,
      isAscending,
    }),
    [accessRequirement.id, filters.accessorId, filters.state, isAscending],
  )
  const { data, error, isLoading, hasNextPage, fetchNextPage, isFetching } =
    useGetAccessRequirementSubmissionsInfinite(request)
  const submissions = data?.pages.flatMap(page => page.results ?? []) ?? []

  // A reviewer who may not list submissions can use none of the page's controls
  if (error && !data) {
    return <ErrorBanner error={error} />
  }

  const setFilters = (changed: Partial<AccessRequirementSubmissionsFilters>) =>
    void navigate(getActDataAccessSubmissionsPath({ ...filters, ...changed }), {
      replace: true,
    })

  return (
    <Stack sx={{ gap: 2 }}>
      <Box sx={{ alignSelf: 'flex-end' }}>
        <Button variant="outlined" onClick={() => setIsArVisible(v => !v)}>
          {isArVisible ? HIDE_AR_TEXT : SHOW_AR_TEXT}
        </Button>
      </Box>
      {isArVisible && (
        <>
          <AccessRequirementCard
            accessRequirement={accessRequirement}
            hideReviewRequests
          />
          <ManagedAccessRequirementSummary
            accessRequirement={accessRequirement}
          />
        </>
      )}
      <ProjectedExpirationDate
        expirationPeriod={accessRequirement.expirationPeriod}
      />
      <AccessRequirementSubjects accessRequirement={accessRequirement} />
      <Stack direction="row" sx={{ gap: 2, flexWrap: 'wrap' }}>
        <FormControl sx={{ minWidth: 250 }}>
          <InputLabel id={STATE_FILTER_LABEL_ID}>
            {STATE_FILTER_LABEL}
          </InputLabel>
          <Select
            labelId={STATE_FILTER_LABEL_ID}
            label={STATE_FILTER_LABEL}
            value={filters.state ?? ''}
            displayEmpty
            renderValue={value => value || STATE_FILTER_PLACEHOLDER}
            onChange={event =>
              setFilters({
                state: (event.target.value as SubmissionState) || undefined,
              })
            }
          >
            <MenuItem value="">{STATE_FILTER_PLACEHOLDER}</MenuItem>
            {Object.values(SubmissionState).map(state => (
              <MenuItem key={state} value={state}>
                {state}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <Box sx={{ minWidth: 300 }}>
          <Typography
            component="label"
            htmlFor={ACCESSOR_FILTER_INPUT_ID}
            variant="body1"
          >
            {ACCESSOR_FILTER_LABEL}
          </Typography>
          <UserSearchBox
            inputId={ACCESSOR_FILTER_INPUT_ID}
            placeholder={USER_FILTER_PLACEHOLDER}
            typeFilter={TYPE_FILTER.USERS_ONLY}
            value={filters.accessorId ?? null}
            onChange={principalId =>
              setFilters({ accessorId: principalId ?? undefined })
            }
          />
        </Box>
      </Stack>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell />
            <TableCell>State</TableCell>
            <TableCell sortDirection={isAscending ? 'asc' : 'desc'}>
              <TableSortLabel
                active
                direction={isAscending ? 'asc' : 'desc'}
                onClick={() => setIsAscending(ascending => !ascending)}
              >
                {SUBMITTED_ON_TEXT}
              </TableSortLabel>
            </TableCell>
            <TableCell>Submitted By</TableCell>
            <TableCell>Institution</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {submissions.map(submission => (
            <AccessRequirementSubmissionRow
              key={submission.id}
              submission={submission}
            />
          ))}
        </TableBody>
      </Table>
      {isLoading && <SynapseSpinner />}
      {error && <ErrorBanner error={error} />}
      {hasNextPage && (
        <Box>
          <Button
            variant="outlined"
            disabled={isFetching}
            onClick={() => void fetchNextPage()}
          >
            {LOAD_MORE_TEXT}
          </Button>
        </Box>
      )}
    </Stack>
  )
}

function AccessRequirementSubmissionsContent({
  filters,
}: AccessRequirementSubmissionsPageProps) {
  const accessRequirementId = filters.accessRequirementId ?? ''
  const { data: accessRequirement, isError } = useGetGeneratedAccessRequirement(
    accessRequirementId,
    {
      enabled: Boolean(accessRequirementId),
    },
  )
  // SynapseWebClient reported every missing or unreadable access requirement with the same text
  if (!accessRequirementId || isError) {
    return <ErrorBanner error={INVALID_AR_ID_TEXT} />
  }
  if (!accessRequirement) {
    return <SynapseSpinner />
  }
  if (!instanceOfManagedACTAccessRequirement(accessRequirement)) {
    return (
      <ErrorBanner error={getWrongTypeText(accessRequirement.concreteType)} />
    )
  }
  return (
    <AccessRequirementSubmissions
      accessRequirement={accessRequirement}
      filters={filters}
    />
  )
}

/**
 * The `ACTDataAccessSubmissions:` place: a managed access requirement's data access submissions, filtered by state and
 * accessor, for ACT to review. The sort order and the access requirement toggle are kept when `filters` change.
 */
export default function AccessRequirementSubmissionsPage({
  filters,
}: AccessRequirementSubmissionsPageProps) {
  useDocumentMetadata({ title: REVIEW_REQUESTS_TITLE })
  return (
    <PlacePageLayout
      header={{
        title: (
          <Stack
            direction="row"
            sx={{
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 1,
            }}
          >
            {REVIEW_REQUESTS_TITLE}
            <Link
              component={RouterLink}
              to={ACT_DATA_ACCESS_SUBMISSION_DASHBOARD_PATH}
            >
              {ACT_DASHBOARD_LINK_TEXT}
            </Link>
          </Stack>
        ),
      }}
    >
      <AccessRequirementSubmissionsContent filters={filters} />
    </PlacePageLayout>
  )
}
