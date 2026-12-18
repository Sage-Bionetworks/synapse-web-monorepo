import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import StatisticsPlot from '@/components/StatisticsPlot'
import { ProjectFilesStatisticsRequest } from '@sage-bionetworks/synapse-types'
import { useMemo } from 'react'

export const PROJECT_STATISTICS_TITLE = 'Project Statistics'
export const CLOSE_BUTTON_TEXT = 'Close'

export type ProjectStatisticsDialogProps = {
  open: boolean
  onClose: () => void
  projectId: string
}

/** Plots a project's monthly file uploads and downloads. */
export default function ProjectStatisticsDialog(
  props: ProjectStatisticsDialogProps,
) {
  const { open, onClose, projectId } = props
  const request: ProjectFilesStatisticsRequest = useMemo(
    () => ({
      concreteType:
        'org.sagebionetworks.repo.model.statistics.ProjectFilesStatisticsRequest',
      objectId: projectId,
      fileDownloads: true,
      fileUploads: true,
    }),
    [projectId],
  )
  return (
    <ConfirmationDialog
      open={open}
      title={PROJECT_STATISTICS_TITLE}
      maxWidth="lg"
      fullWidth
      content={<StatisticsPlot key={projectId} request={request} />}
      hasCancelButton={false}
      confirmButtonProps={{ children: CLOSE_BUTTON_TEXT }}
      onCancel={onClose}
      onConfirm={onClose}
    />
  )
}
