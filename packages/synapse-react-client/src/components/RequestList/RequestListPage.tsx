import styles from '../DownloadCart/DownloadCartPage.module.scss'
import SynapseClient from '@/synapse-client'
import { useGetCurrentUserBundle } from '@/synapse-queries'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import DeleteTwoTone from '@mui/icons-material/DeleteTwoTone'
import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  ManagedACTAccessRequirementStatus,
  RestrictableObjectType,
  SelfSignAccessRequirement,
  SubmissionState,
  UserBundle,
} from '@sage-bionetworks/synapse-types'
import { useState } from 'react'
import AccessRequirementList from '../AccessRequirementList/AccessRequirementList'
import { EntityLink } from '../EntityLink'
import { ErrorBanner } from '../error/ErrorBanner'
import { CompleteAccessWizard } from './CompleteAccessWizard'
import { normalizeSynId, useRequestList } from './RequestListStore'
import {
  committeeNeedsRequest,
  RequirementGroup,
  useRequestListAccess,
} from './useRequestListAccess'

const KIND_LABEL: Record<RequirementGroup['kind'], string> = {
  terms: 'Click-through terms',
  committee: 'Committee review',
  other: 'Other requirement',
}

type StatusView = {
  label: string
  color: 'default' | 'success' | 'warning' | 'error' | 'info'
  /** True when the wizard can do something about it */
  actionable: boolean
}

function describeStatus(
  group: RequirementGroup,
  userBundle?: UserBundle,
): StatusView {
  const { status } = group
  if (!status) {
    return { label: 'Checking...', color: 'default', actionable: false }
  }
  if (group.kind === 'terms') {
    if (status.isApproved) {
      return { label: 'Accepted', color: 'success', actionable: false }
    }
    const ar = group.accessRequirement as SelfSignAccessRequirement
    if (ar.isCertifiedUserRequired && userBundle && !userBundle.isCertified) {
      return {
        label: 'Certification needed first',
        color: 'warning',
        actionable: false,
      }
    }
    return { label: 'Not accepted', color: 'warning', actionable: true }
  }
  if (group.kind === 'committee') {
    const managed = status as ManagedACTAccessRequirementStatus
    if (managed.isApproved) {
      return {
        label: managed.expiredOn
          ? `Approved until ${new Date(managed.expiredOn).toLocaleDateString()}`
          : 'Approved',
        color: 'success',
        actionable: false,
      }
    }
    const submission = managed.currentSubmissionStatus
    switch (submission?.state) {
      case SubmissionState.SUBMITTED:
        return {
          label: 'Under review',
          color: 'info',
          actionable: false,
        }
      case SubmissionState.REJECTED:
        return {
          label: `Rejected${
            submission.rejectedReason ? `: ${submission.rejectedReason}` : ''
          }`,
          color: 'error',
          actionable: true,
        }
      case SubmissionState.CANCELLED:
        return { label: 'Cancelled', color: 'default', actionable: true }
      case SubmissionState.APPROVED:
        return { label: 'Approval expired', color: 'warning', actionable: true }
      default:
        return { label: 'Not requested', color: 'warning', actionable: true }
    }
  }
  if (group.isMet) {
    return { label: 'Met', color: 'success', actionable: false }
  }
  return {
    label: 'Needs the standard request',
    color: 'warning',
    actionable: false,
  }
}

function shortType(concreteType?: string): string {
  if (!concreteType) {
    return ''
  }
  const name = concreteType.substring(concreteType.lastIndexOf('.') + 1)
  return name.replace(/Entity$/, '')
}

/**
 * Your Request List: the items collected from anywhere in Synapse, what each asks of you, and one
 * wizard that completes every requirement at the end.
 */
export function RequestListPage() {
  const { accessToken, isAuthenticated } = useSynapseContext()
  const { items, isReady, add, remove, clear } = useRequestList()
  const access = useRequestListAccess(items)
  const { data: userBundle } = useGetCurrentUserBundle()
  const [isWizardOpen, setIsWizardOpen] = useState(false)
  const [standardFlowGroup, setStandardFlowGroup] = useState<RequirementGroup>()
  const [idToAdd, setIdToAdd] = useState('')
  const [addError, setAddError] = useState<string>()
  const [isAdding, setIsAdding] = useState(false)

  const addById = async () => {
    const id = normalizeSynId(idToAdd)
    if (!id) {
      return
    }
    setIsAdding(true)
    setAddError(undefined)
    try {
      const header = await SynapseClient.getEntityHeader(
        id,
        undefined,
        accessToken,
      )
      if (!header) {
        setAddError(`${id} was not found, or you cannot see it.`)
      } else {
        add([{ id: header.id, name: header.name, entityType: header.type }])
        setIdToAdd('')
      }
    } catch (error) {
      setAddError(error instanceof Error ? error.message : String(error))
    } finally {
      setIsAdding(false)
    }
  }

  const groupsForItem = (itemId: string) =>
    access.groups.filter(group => group.items.some(item => item.id === itemId))

  const actionable = access.groups.filter(group => {
    if (group.kind === 'terms') {
      return describeStatus(group, userBundle).actionable
    }
    if (group.kind === 'committee') {
      return committeeNeedsRequest(group.status)
    }
    return false
  })

  if (!isAuthenticated) {
    return (
      <div className={styles.DownloadCartPage}>
        <div className="container">
          <Alert severity="info" sx={{ mt: 4 }}>
            Sign in to see your Request List.
          </Alert>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.DownloadCartPage}>
      <div className={styles.pageHeader}>
        <div className="container">
          <div className={styles.grid}>
            <h3 className="pageHeaderTitle">Your Request List</h3>
            <Tooltip
              title="Removes every item from your Request List. Nothing you accepted or submitted is undone."
              enterNextDelay={300}
              placement="right"
            >
              <Button
                onClick={() => clear()}
                variant="text"
                color="primary"
                startIcon={<DeleteTwoTone />}
                disabled={items.length === 0}
              >
                Clear Your Request List
              </Button>
            </Tooltip>
          </div>
          <Typography variant="body1" className={styles.description}>
            Collect datasets, folders, files and tables from anywhere in
            Synapse, then complete every access requirement once. Each
            requirement is listed one time, however many items it covers. Each
            committee still decides on its own.
          </Typography>
        </div>
      </div>

      <div className="container">
        {access.error && <ErrorBanner error={access.error} />}

        <Typography variant="headline2" sx={{ mt: 4, mb: 1 }}>
          Collected ({items.length})
        </Typography>
        {items.length === 0 && isReady && (
          <Typography variant="body1" sx={{ mb: 2 }}>
            Nothing yet. Open a dataset, folder, file or table and choose Add
            to Request List, or add a Synapse ID below.
          </Typography>
        )}
        {items.length > 0 && (
          <Table size="small" sx={{ mb: 2 }}>
            <TableHead>
              <TableRow>
                <TableCell>Item</TableCell>
                <TableCell>Type</TableCell>
                <TableCell>Asks for</TableCell>
                <TableCell>Added</TableCell>
                <TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map(item => {
                const header = access.headers[item.id]
                const groups = groupsForItem(item.id)
                const unreadable = access.unreadableItems.includes(item)
                return (
                  <TableRow key={item.id}>
                    <TableCell>
                      {header ? (
                        <EntityLink entity={header} />
                      ) : (
                        <span>{item.name ?? item.id}</span>
                      )}
                      {unreadable && (
                        <Chip
                          label="not visible to you"
                          size="small"
                          color="warning"
                          sx={{ ml: 1 }}
                        />
                      )}
                    </TableCell>
                    <TableCell>
                      {shortType(header?.type ?? item.entityType)}
                    </TableCell>
                    <TableCell>
                      {groups.length === 0 &&
                        !access.isLoading &&
                        !unreadable && (
                          <Chip label="Open" size="small" color="success" />
                        )}
                      {groups.map(group => (
                        <Chip
                          key={group.id}
                          label={
                            group.kind === 'terms'
                              ? 'Terms'
                              : group.accessRequirement.name
                          }
                          size="small"
                          sx={{ mr: 0.5 }}
                          variant="outlined"
                        />
                      ))}
                    </TableCell>
                    <TableCell>
                      {new Date(item.addedOn).toLocaleDateString()}
                    </TableCell>
                    <TableCell align="right">
                      <Tooltip title="Remove from your Request List">
                        <IconButton
                          size="small"
                          aria-label={`Remove ${header?.name ?? item.id}`}
                          onClick={() => remove([item.id])}
                        >
                          <DeleteTwoTone fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', mb: 4 }}>
          <TextField
            size="small"
            label="Add a Synapse ID"
            placeholder="syn123"
            value={idToAdd}
            onChange={event => setIdToAdd(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter') {
                void addById()
              }
            }}
            error={!!addError}
            helperText={addError}
            disabled={!isReady}
          />
          <Button
            variant="outlined"
            onClick={() => void addById()}
            disabled={!isReady || isAdding || idToAdd.trim() === ''}
          >
            Add
          </Button>
        </Box>

        <Typography variant="headline2" sx={{ mb: 1 }}>
          What these items ask of you
        </Typography>
        {items.length > 0 && access.isLoading && (
          <Typography variant="body1">Checking restrictions...</Typography>
        )}
        {items.length > 0 &&
          !access.isLoading &&
          access.groups.length === 0 && (
            <Typography variant="body1" sx={{ mb: 2 }}>
              Nothing. Every item you collected is open to you.
            </Typography>
          )}
        {access.groups.map(group => {
          const status = describeStatus(group, userBundle)
          return (
            <Box
              key={group.id}
              sx={{
                border: '1px solid #dcdcdc',
                borderRadius: 1,
                p: 2,
                mb: 2,
                display: 'grid',
                gridTemplateColumns: '1fr auto',
                gap: 2,
                alignItems: 'center',
              }}
            >
              <div>
                <Typography variant="smallText1" sx={{ color: 'grey.700' }}>
                  {KIND_LABEL[group.kind]}
                </Typography>
                <Typography variant="headline3">
                  {group.accessRequirement.name}
                </Typography>
                <Typography variant="body1">
                  Covers{' '}
                  {group.items.map((item, index) => (
                    <span key={item.id}>
                      {index > 0 && ', '}
                      {access.headers[item.id] ? (
                        <EntityLink
                          entity={access.headers[item.id]}
                          showIcon={false}
                        />
                      ) : (
                        item.name ?? item.id
                      )}
                    </span>
                  ))}
                  {group.objectIds.length > group.items.length &&
                    ` (${group.objectIds.length} files in all)`}
                </Typography>
              </div>
              <Box sx={{ textAlign: 'right' }}>
                <Chip label={status.label} color={status.color} />
                {group.kind === 'other' && !group.isMet && (
                  <Button
                    variant="outlined"
                    size="small"
                    sx={{ ml: 1 }}
                    onClick={() => setStandardFlowGroup(group)}
                  >
                    Open the standard request
                  </Button>
                )}
              </Box>
            </Box>
          )
        })}

        {access.groups.length > 0 && (
          <Box sx={{ my: 3 }}>
            <Button
              variant="contained"
              size="large"
              disabled={actionable.length === 0 || access.isLoading}
              onClick={() => setIsWizardOpen(true)}
            >
              {actionable.length === 0
                ? 'Nothing left to complete'
                : `Complete access (${actionable.length} to do)`}
            </Button>
          </Box>
        )}
      </div>

      {isWizardOpen && (
        <CompleteAccessWizard
          groups={access.groups}
          headers={access.headers}
          onClose={() => setIsWizardOpen(false)}
          onChanged={() => access.refetch()}
        />
      )}
      {standardFlowGroup && (
        <AccessRequirementList
          subjectId={standardFlowGroup.items[0]?.id}
          subjectType={RestrictableObjectType.ENTITY}
          accessRequirementFromProps={[standardFlowGroup.accessRequirement]}
          renderAsModal
          onHide={() => {
            setStandardFlowGroup(undefined)
            access.refetch()
          }}
        />
      )}
    </div>
  )
}

export default RequestListPage
