import { FileHandleLink } from '@/components/widgets/FileHandleLink'
import { Stack } from '@mui/material'
import { VerificationSubmission } from '@sage-bionetworks/synapse-client'
import { FileHandleAssociateType } from '@sage-bionetworks/synapse-types'

export type VerificationSubmissionFilesProps = {
  submission: VerificationSubmission
}

/** A profile validation submission's files, each downloaded through its association with the submission */
export default function VerificationSubmissionFiles({
  submission,
}: VerificationSubmissionFilesProps) {
  return (
    <Stack sx={{ alignItems: 'flex-start' }}>
      {submission.attachments?.map(attachment => (
        <FileHandleLink
          key={attachment.id}
          showDownloadIcon={false}
          displayValue={attachment.fileName}
          fileHandleAssociation={{
            associateObjectType: FileHandleAssociateType.VerificationSubmission,
            associateObjectId: submission.id!,
            fileHandleId: attachment.id!,
          }}
        />
      ))}
    </Stack>
  )
}
