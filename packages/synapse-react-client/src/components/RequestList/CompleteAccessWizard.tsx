import SynapseClient from '@/synapse-client'
import {
  useGetAccessRequirementWikiPageKey,
  useGetCurrentUserBundle,
  useGetCurrentUserProfile,
} from '@/synapse-queries'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Link,
  Step,
  StepLabel,
  Stepper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import {
  AccessorChange,
  AccessType,
  ApprovalState,
  EntityHeader,
  ManagedACTAccessRequirement,
  RestrictableObjectType,
  SelfSignAccessRequirement,
  TERMS_OF_USE_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE,
  TermsOfUseAccessRequirement,
  TYPE_FILTER,
  UploadCallbackResp,
  UserGroupHeader,
} from '@sage-bionetworks/synapse-types'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { UploadDocumentField } from '../AccessRequirementList/ManagedACTAccessRequirementRequestFlow/UploadDocumentField'
import MarkdownSynapse from '../Markdown/MarkdownSynapse'
import UserSearchBox from '../UserSearchBox/UserSearchBox'
import { committeeNeedsRequest, RequirementGroup } from './useRequestListAccess'

export type CompleteAccessWizardProps = {
  groups: RequirementGroup[]
  headers: Record<string, EntityHeader>
  onClose: () => void
  /** Called after terms were accepted or requests were submitted, so the page can refresh */
  onChanged: () => void
}

type StepKey = 'terms' | 'study' | 'people' | 'review' | 'done'

type Outcome = { ok: true; detail?: string } | { ok: false; detail: string }

type Collaborator = { ownerId: string; userName: string }

function itemNames(
  group: RequirementGroup,
  headers: Record<string, EntityHeader>,
): string {
  return group.items
    .map(item => headers[item.id]?.name ?? item.name ?? item.id)
    .join(', ')
}

/** The API returns a short description on every requirement; the TypeScript types leave it out. */
function requirementDescription(ar: unknown): string | undefined {
  const value = (ar as { description?: unknown }).description
  return typeof value === 'string' && value !== '' ? value : undefined
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }
  if (typeof error === 'object' && error !== null && 'reason' in error) {
    return String((error as { reason: unknown }).reason)
  }
  return String(error)
}

/* ------------------------------------------------------------------ terms */

type TermsCardProps = {
  group: RequirementGroup
  headers: Record<string, EntityHeader>
  checked: boolean
  onChange: (checked: boolean) => void
  isCertified: boolean
  isVerified: boolean
  outcome?: Outcome
  disabled: boolean
}

function TermsCard(props: TermsCardProps) {
  const {
    group,
    headers,
    checked,
    onChange,
    isCertified,
    isVerified,
    outcome,
    disabled,
  } = props
  const ar = group.accessRequirement as
    | SelfSignAccessRequirement
    | TermsOfUseAccessRequirement
  const isTermsOfUse =
    ar.concreteType === TERMS_OF_USE_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE
  const selfSign = ar as SelfSignAccessRequirement
  const needsCertification =
    !isTermsOfUse && !!selfSign.isCertifiedUserRequired && !isCertified
  const needsValidation =
    !isTermsOfUse && !!selfSign.isValidatedProfileRequired && !isVerified
  const { data: wikiKey } = useGetAccessRequirementWikiPageKey(String(ar.id))
  const [showTerms, setShowTerms] = useState(false)

  return (
    <Box sx={{ border: '1px solid #dcdcdc', borderRadius: 1, p: 2, mb: 2 }}>
      <Typography variant="headline3">{ar.name}</Typography>
      <Typography variant="smallText1" sx={{ color: 'grey.700', mb: 1 }}>
        Covers: {itemNames(group, headers)}
      </Typography>
      {requirementDescription(ar) && (
        <Typography variant="body1" sx={{ mb: 1 }}>
          {requirementDescription(ar)}
        </Typography>
      )}
      <Button variant="text" size="small" onClick={() => setShowTerms(s => !s)}>
        {showTerms ? 'Hide the terms' : 'Read the terms'}
      </Button>
      {showTerms && (
        <Box sx={{ my: 1, p: 1, backgroundColor: 'grey.100' }}>
          {isTermsOfUse && (ar as TermsOfUseAccessRequirement).termsOfUse ? (
            <MarkdownSynapse
              markdown={(ar as TermsOfUseAccessRequirement).termsOfUse}
            />
          ) : wikiKey ? (
            <MarkdownSynapse
              wikiId={wikiKey.wikiPageId}
              ownerId={wikiKey.ownerObjectId}
              objectType={wikiKey.ownerObjectType}
            />
          ) : (
            <Typography variant="body1">No terms text was found.</Typography>
          )}
        </Box>
      )}
      {(needsCertification || needsValidation) && (
        <Alert severity="warning" sx={{ my: 1 }}>
          You must {needsCertification ? 'be a certified user' : ''}
          {needsCertification && needsValidation ? ' and ' : ''}
          {needsValidation ? 'have a validated profile' : ''} before you can
          accept these terms.{' '}
          {needsCertification && (
            <Link href="/Quiz:Certification">Take the certification quiz</Link>
          )}
        </Alert>
      )}
      {outcome && (
        <Alert severity={outcome.ok ? 'success' : 'error'} sx={{ my: 1 }}>
          {outcome.ok ? 'Accepted.' : outcome.detail}
        </Alert>
      )}
      {!outcome?.ok && (
        <FormControlLabel
          control={
            <Checkbox
              checked={checked}
              disabled={disabled || needsCertification || needsValidation}
              onChange={event => onChange(event.target.checked)}
            />
          }
          label="I have read these terms and I accept them"
        />
      )}
    </Box>
  )
}

/* -------------------------------------------------------------- committee */

type CommitteeCardProps = {
  group: RequirementGroup
  headers: Record<string, EntityHeader>
  statement: string
  onStatementChange: (value: string) => void
  isAdjusted: boolean
}

function CommitteeCard(props: CommitteeCardProps) {
  const { group, headers, statement, onStatementChange, isAdjusted } = props
  const ar = group.accessRequirement as ManagedACTAccessRequirement
  const { data: wikiKey } = useGetAccessRequirementWikiPageKey(String(ar.id))
  const [showTerms, setShowTerms] = useState(false)
  return (
    <Box sx={{ border: '1px solid #dcdcdc', borderRadius: 1, p: 2, mb: 2 }}>
      <Typography variant="headline3">{ar.name}</Typography>
      <Typography variant="smallText1" sx={{ color: 'grey.700', mb: 1 }}>
        Covers: {itemNames(group, headers)}
      </Typography>
      {requirementDescription(ar) && (
        <Typography variant="body1" sx={{ mb: 1 }}>
          {requirementDescription(ar)}
        </Typography>
      )}
      <Button variant="text" size="small" onClick={() => setShowTerms(s => !s)}>
        {showTerms
          ? "Hide this committee's terms"
          : "Read this committee's terms"}
      </Button>
      {showTerms && (
        <Box sx={{ my: 1, p: 1, backgroundColor: 'grey.100' }}>
          {wikiKey ? (
            <MarkdownSynapse
              wikiId={wikiKey.wikiPageId}
              ownerId={wikiKey.ownerObjectId}
              objectType={wikiKey.ownerObjectType}
            />
          ) : (
            <Typography variant="body1">No terms text was found.</Typography>
          )}
        </Box>
      )}
      <TextField
        label={`Intended data use, as this committee will read it${
          isAdjusted ? ' (adjusted)' : ''
        }`}
        value={statement}
        onChange={event => onStatementChange(event.target.value)}
        multiline
        minRows={3}
        fullWidth
        sx={{ mt: 2 }}
      />
    </Box>
  )
}

/* ----------------------------------------------------------------- wizard */

export function CompleteAccessWizard(props: CompleteAccessWizardProps) {
  const { groups, headers, onClose, onChanged } = props
  const { accessToken, keyFactory } = useSynapseContext()
  const queryClient = useQueryClient()
  const { data: profile } = useGetCurrentUserProfile()
  const { data: userBundle } = useGetCurrentUserBundle()
  const ownerId = profile?.ownerId

  // What the wizard has to do, decided once when it opens.
  const [terms] = useState(() =>
    groups.filter(group => group.kind === 'terms' && !group.status?.isApproved),
  )
  const [committees] = useState(() =>
    groups.filter(
      group =>
        group.kind === 'committee' && committeeNeedsRequest(group.status),
    ),
  )

  const steps = useMemo<{ key: StepKey; label: string }[]>(() => {
    const list: { key: StepKey; label: string }[] = []
    if (terms.length > 0) {
      list.push({ key: 'terms', label: 'Terms' })
    }
    if (committees.length > 0) {
      list.push({ key: 'study', label: 'Your study' })
      list.push({ key: 'people', label: 'People and documents' })
      list.push({ key: 'review', label: 'Review and submit' })
    }
    list.push({ key: 'done', label: 'Done' })
    return list
  }, [terms, committees])
  const [activeStep, setActiveStep] = useState(0)
  const current = steps[activeStep].key

  // Terms
  const [accepted, setAccepted] = useState<Record<string, boolean>>({})
  const [termsOutcomes, setTermsOutcomes] = useState<Record<string, Outcome>>(
    {},
  )
  const [isAccepting, setIsAccepting] = useState(false)

  // Study: written once, then adjusted per committee
  const [projectLead, setProjectLead] = useState('')
  const [institution, setInstitution] = useState('')
  const [sharedStatement, setSharedStatement] = useState('')
  const [statements, setStatements] = useState<Record<string, string>>({})
  const [adjusted, setAdjusted] = useState<Record<string, boolean>>({})
  useEffect(() => {
    if (profile && projectLead === '') {
      setProjectLead(
        [profile.firstName, profile.lastName].filter(Boolean).join(' ') ||
          profile.userName ||
          '',
      )
    }
    if (profile?.company && institution === '') {
      setInstitution(profile.company)
    }
    // run once the profile is known
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile])
  const onSharedStatementChange = (value: string) => {
    setSharedStatement(value)
    // Committees whose copy was not adjusted follow the shared text.
    setStatements(previous => {
      const next = { ...previous }
      committees.forEach(group => {
        if (!adjusted[group.id]) {
          next[group.id] = value
        }
      })
      return next
    })
  }
  const onCommitteeStatementChange = (groupId: string, value: string) => {
    setStatements(previous => ({ ...previous, [groupId]: value }))
    setAdjusted(previous => ({
      ...previous,
      [groupId]: value !== sharedStatement,
    }))
  }

  // People and documents
  const [collaborators, setCollaborators] = useState<Collaborator[]>([])
  const [ducFileHandleId, setDucFileHandleId] = useState<string>()
  const [irbFileHandleId, setIrbFileHandleId] = useState<string>()
  const [attachments, setAttachments] = useState<string[]>([])
  const committeeRequirements = committees.map(
    group => group.accessRequirement as ManagedACTAccessRequirement,
  )
  const needsDuc = committeeRequirements.some(ar => ar.isDUCRequired)
  const needsIrb = committeeRequirements.some(ar => ar.isIRBApprovalRequired)
  const allowsAttachments = committeeRequirements.some(
    ar => ar.areOtherAttachmentsRequired,
  )
  const ducTemplates = new Set(
    committeeRequirements
      .filter(ar => ar.isDUCRequired)
      .map(ar => ar.ducTemplateFileHandleId ?? ''),
  )

  // Submit
  const [submitOutcomes, setSubmitOutcomes] = useState<
    Record<string, Outcome>
  >({})
  const [isSubmitting, setIsSubmitting] = useState(false)

  const uploaded =
    (setter: (id: string | undefined) => void) =>
    (response: UploadCallbackResp) => {
      if (response.success && response.resp?.fileHandleId) {
        setter(response.resp.fileHandleId)
      }
    }

  const acceptTerms = async () => {
    if (!ownerId) {
      return
    }
    setIsAccepting(true)
    const outcomes: Record<string, Outcome> = { ...termsOutcomes }
    for (const group of terms) {
      if (!accepted[group.id] || outcomes[group.id]?.ok) {
        continue
      }
      try {
        await SynapseClient.createAccessApproval(accessToken, {
          requirementId: group.accessRequirement.id,
          submitterId: ownerId,
          accessorId: ownerId,
          state: ApprovalState.APPROVED,
        })
        outcomes[group.id] = { ok: true }
      } catch (error) {
        outcomes[group.id] = { ok: false, detail: errorMessage(error) }
      }
      await queryClient.invalidateQueries({
        queryKey: keyFactory.getAccessRequirementStatusQueryKey(group.id),
      })
    }
    setTermsOutcomes(outcomes)
    setIsAccepting(false)
    onChanged()
  }

  const submitAll = async () => {
    if (!ownerId) {
      return
    }
    setIsSubmitting(true)
    const outcomes: Record<string, Outcome> = { ...submitOutcomes }
    for (const group of committees) {
      if (outcomes[group.id]?.ok) {
        continue
      }
      const arId = group.id
      try {
        const researchProject = await SynapseClient.getResearchProject(
          arId,
          accessToken!,
        )
        const savedProject = await SynapseClient.updateResearchProject(
          {
            ...researchProject,
            accessRequirementId: arId,
            projectLead,
            institution,
            intendedDataUseStatement:
              statements[arId] || sharedStatement || undefined,
          },
          accessToken!,
        )
        const request = await SynapseClient.getDataAccessRequestForUpdate(
          arId,
          accessToken!,
        )
        const accessorIds = [ownerId, ...collaborators.map(c => c.ownerId)]
        const accessorChanges: AccessorChange[] = accessorIds.map(
          userId =>
            request.accessorChanges?.find(
              change => change.userId === userId,
            ) ?? { userId, type: AccessType.GAIN_ACCESS },
        )
        const savedRequest = await SynapseClient.updateDataAccessRequest(
          {
            ...request,
            researchProjectId: savedProject.id,
            accessorChanges,
            ducFileHandleId: ducFileHandleId ?? request.ducFileHandleId,
            irbFileHandleId: irbFileHandleId ?? request.irbFileHandleId,
            attachments:
              attachments.length > 0 ? attachments : request.attachments,
          },
          accessToken!,
        )
        const status = await SynapseClient.submitDataAccessRequest(
          {
            requestId: savedRequest.id,
            requestEtag: savedRequest.etag,
            subjectId: group.items[0]?.id ?? group.objectIds[0],
            subjectType: RestrictableObjectType.ENTITY,
          },
          accessToken!,
        )
        outcomes[arId] = {
          ok: true,
          detail: `Request ${status.submissionId} is with the committee`,
        }
      } catch (error) {
        outcomes[arId] = { ok: false, detail: errorMessage(error) }
      }
      await queryClient.invalidateQueries({
        queryKey: keyFactory.getAccessRequirementStatusQueryKey(arId),
      })
    }
    setSubmitOutcomes(outcomes)
    setIsSubmitting(false)
    onChanged()
    setActiveStep(steps.length - 1)
  }

  const acceptedCount = terms.filter(
    group => accepted[group.id] && !termsOutcomes[group.id]?.ok,
  ).length
  const canLeaveStudy =
    projectLead.trim() !== '' &&
    institution.trim() !== '' &&
    committees.every(
      group => (statements[group.id] || sharedStatement).trim() !== '',
    )

  const next = () => setActiveStep(step => Math.min(step + 1, steps.length - 1))
  const back = () => setActiveStep(step => Math.max(step - 1, 0))

  return (
    <Dialog open onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Complete access for your Request List</DialogTitle>
      <DialogContent>
        <Stepper activeStep={activeStep} sx={{ mb: 3 }}>
          {steps.map(step => (
            <Step key={step.key}>
              <StepLabel>{step.label}</StepLabel>
            </Step>
          ))}
        </Stepper>

        {current === 'terms' && (
          <>
            <Typography variant="body1" sx={{ mb: 2 }}>
              These terms are accepted by you alone, with no review. Each one
              is listed once, however many of your items it covers.
            </Typography>
            {terms.map(group => (
              <TermsCard
                key={group.id}
                group={group}
                headers={headers}
                checked={!!accepted[group.id]}
                onChange={checked =>
                  setAccepted(previous => ({
                    ...previous,
                    [group.id]: checked,
                  }))
                }
                isCertified={!!userBundle?.isCertified}
                isVerified={!!userBundle?.isVerified}
                outcome={termsOutcomes[group.id]}
                disabled={isAccepting}
              />
            ))}
          </>
        )}

        {current === 'study' && (
          <>
            <Typography variant="body1" sx={{ mb: 2 }}>
              Describe your study once. Each committee reads its own copy of
              the intended data use; adjust a copy where that committee's terms
              ask for something different.
            </Typography>
            <TextField
              label="Project lead"
              value={projectLead}
              onChange={event => setProjectLead(event.target.value)}
              fullWidth
              sx={{ mb: 2 }}
            />
            <TextField
              label="Institution"
              value={institution}
              onChange={event => setInstitution(event.target.value)}
              fullWidth
              sx={{ mb: 2 }}
            />
            <TextField
              label="Intended data use (shared draft)"
              value={sharedStatement}
              onChange={event => onSharedStatementChange(event.target.value)}
              multiline
              minRows={4}
              fullWidth
              sx={{ mb: 3 }}
              helperText="What you will do with the data, in plain words. Committees publish approved statements."
            />
            <Typography variant="headline2" sx={{ mb: 1 }}>
              Per committee
            </Typography>
            {committees.map(group => (
              <CommitteeCard
                key={group.id}
                group={group}
                headers={headers}
                statement={statements[group.id] ?? sharedStatement}
                onStatementChange={value =>
                  onCommitteeStatementChange(group.id, value)
                }
                isAdjusted={!!adjusted[group.id]}
              />
            ))}
          </>
        )}

        {current === 'people' && (
          <>
            <Typography variant="headline2" sx={{ mb: 1 }}>
              Who needs access
            </Typography>
            <Typography variant="body1" sx={{ mb: 1 }}>
              The same people are named on every request. You are included.
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
              <Chip label={`${profile?.userName ?? 'you'} (you)`} />
              {collaborators.map(collaborator => (
                <Chip
                  key={collaborator.ownerId}
                  label={collaborator.userName}
                  onDelete={() =>
                    setCollaborators(previous =>
                      previous.filter(c => c.ownerId !== collaborator.ownerId),
                    )
                  }
                />
              ))}
            </Box>
            <UserSearchBox
              placeholder="Add a collaborator by name or username"
              typeFilter={TYPE_FILTER.USERS_ONLY}
              value={null}
              onChange={(
                principalId: string | null,
                header: UserGroupHeader | null,
              ) => {
                if (
                  principalId &&
                  header &&
                  principalId !== ownerId &&
                  !collaborators.some(c => c.ownerId === principalId)
                ) {
                  setCollaborators(previous => [
                    ...previous,
                    { ownerId: principalId, userName: header.userName },
                  ])
                }
              }}
            />
            <Typography variant="headline2" sx={{ mt: 3, mb: 1 }}>
              Documents
            </Typography>
            {!needsDuc && !needsIrb && !allowsAttachments && (
              <Typography variant="body1">
                None of these committees asks for a document.
              </Typography>
            )}
            {needsDuc && (
              <>
                <Typography variant="body1">
                  Data Use Certificate, uploaded once and attached to every
                  request that asks for it.
                </Typography>
                {ducTemplates.size > 1 && (
                  <Alert severity="warning" sx={{ my: 1 }}>
                    These committees use different certificate templates. One
                    upload is attached to all of them here; a committee may
                    ask for its own form.
                  </Alert>
                )}
                <UploadDocumentField
                  id="request-list-duc"
                  documentName="Data Use Certificate"
                  uploadCallback={uploaded(setDucFileHandleId)}
                  fileHandleAssociations={[]}
                />
                {ducFileHandleId && (
                  <Typography variant="smallText1">Uploaded.</Typography>
                )}
              </>
            )}
            {needsIrb && (
              <>
                <Typography variant="body1" sx={{ mt: 2 }}>
                  IRB approval letter, uploaded once.
                </Typography>
                <UploadDocumentField
                  id="request-list-irb"
                  documentName="IRB approval"
                  uploadCallback={uploaded(setIrbFileHandleId)}
                  fileHandleAssociations={[]}
                />
                {irbFileHandleId && (
                  <Typography variant="smallText1">Uploaded.</Typography>
                )}
              </>
            )}
            {allowsAttachments && (
              <>
                <Typography variant="body1" sx={{ mt: 2 }}>
                  Other attachments (optional).
                </Typography>
                <UploadDocumentField
                  id="request-list-attachments"
                  documentName="Attachment"
                  isMultiFileUpload
                  uploadCallback={response => {
                    if (response.success && response.resp?.fileHandleId) {
                      const id = response.resp.fileHandleId
                      setAttachments(previous => [...previous, id])
                    }
                  }}
                  fileHandleAssociations={[]}
                />
                {attachments.length > 0 && (
                  <Typography variant="smallText1">
                    {attachments.length} uploaded.
                  </Typography>
                )}
              </>
            )}
          </>
        )}

        {current === 'review' && (
          <>
            <Typography variant="body1" sx={{ mb: 2 }}>
              One request goes to each committee. Each committee decides on its
              own; the Request List shows you where every request stands.
            </Typography>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Committee</TableCell>
                  <TableCell>Covers</TableCell>
                  <TableCell>Intended data use</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {committees.map(group => (
                  <TableRow key={group.id}>
                    <TableCell>{group.accessRequirement.name}</TableCell>
                    <TableCell>{itemNames(group, headers)}</TableCell>
                    <TableCell sx={{ whiteSpace: 'pre-wrap' }}>
                      {statements[group.id] || sharedStatement}
                      {adjusted[group.id] && (
                        <Chip label="adjusted" size="small" sx={{ ml: 1 }} />
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Typography variant="body1" sx={{ mt: 2 }}>
              Project lead: {projectLead}. Institution: {institution}. People:{' '}
              {[profile?.userName, ...collaborators.map(c => c.userName)]
                .filter(Boolean)
                .join(', ')}
              .
            </Typography>
            {Object.values(submitOutcomes).some(outcome => !outcome.ok) && (
              <Alert severity="error" sx={{ mt: 2 }}>
                Some requests failed; the ones that went through are not sent
                again.
              </Alert>
            )}
          </>
        )}

        {current === 'done' && (
          <>
            {terms.length > 0 && (
              <>
                <Typography variant="headline2">Terms</Typography>
                {terms.map(group => (
                  <Typography key={group.id} variant="body1">
                    {group.accessRequirement.name}:{' '}
                    {termsOutcomes[group.id]?.ok
                      ? 'accepted'
                      : termsOutcomes[group.id]?.detail ?? 'not accepted'}
                  </Typography>
                ))}
              </>
            )}
            {committees.length > 0 && (
              <>
                <Typography variant="headline2" sx={{ mt: 2 }}>
                  Committees
                </Typography>
                {committees.map(group => (
                  <Typography key={group.id} variant="body1">
                    {group.accessRequirement.name}:{' '}
                    {submitOutcomes[group.id]?.detail ??
                      (submitOutcomes[group.id]?.ok
                        ? 'submitted'
                        : 'not submitted')}
                  </Typography>
                ))}
              </>
            )}
            <Typography variant="body1" sx={{ mt: 2 }}>
              Your Request List shows where each requirement stands and updates
              as committees decide.
            </Typography>
          </>
        )}
      </DialogContent>
      <DialogActions>
        {current !== 'done' && activeStep > 0 && (
          <Button variant="text" onClick={back} disabled={isSubmitting}>
            Back
          </Button>
        )}
        {current === 'terms' && (
          <>
            <Button
              variant="contained"
              onClick={() => void acceptTerms()}
              disabled={acceptedCount === 0 || isAccepting}
            >
              {acceptedCount === 1
                ? 'Accept 1 set of terms'
                : `Accept ${acceptedCount} sets of terms`}
            </Button>
            <Button variant="outlined" onClick={next} disabled={isAccepting}>
              {steps[activeStep + 1]?.key === 'done' ? 'Finish' : 'Next'}
            </Button>
          </>
        )}
        {current === 'study' && (
          <Button variant="contained" onClick={next} disabled={!canLeaveStudy}>
            Next
          </Button>
        )}
        {current === 'people' && (
          <Button
            variant="contained"
            onClick={next}
            disabled={(needsDuc && !ducFileHandleId) || (needsIrb && !irbFileHandleId)}
          >
            Next
          </Button>
        )}
        {current === 'review' && (
          <Button
            variant="contained"
            onClick={() => void submitAll()}
            disabled={isSubmitting}
          >
            {isSubmitting
              ? 'Submitting...'
              : committees.length === 1
              ? 'Submit 1 request'
              : `Submit ${committees.length} requests`}
          </Button>
        )}
        {current === 'done' ? (
          <Button variant="contained" onClick={onClose}>
            Back to your Request List
          </Button>
        ) : (
          <Button variant="text" onClick={onClose} disabled={isSubmitting}>
            Close
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}

export default CompleteAccessWizard
