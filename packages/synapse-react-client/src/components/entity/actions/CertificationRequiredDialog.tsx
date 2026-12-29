import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { Typography } from '@mui/material'
import { useNavigate } from 'react-router'
import { CERTIFICATION_QUIZ_PATH } from './entityActionPaths'

export const CERTIFICATION_REQUIRED_TITLE =
  'Join the Synapse Certified User Community'
export const CERTIFICATION_REQUIRED_MESSAGE =
  'Synapse is a collaborative data sharing platform approved for storing data from human subjects research. This requires special care and thought. To upload files or send an email invitation, Synapse requires you demonstrate awareness of privacy and security issues. You can complete this by taking a short quiz to become a "Certified User". The short quiz is available at the link below.'
export const BECOME_CERTIFIED_BUTTON_TEXT = 'Become Certified today!'

export type CertificationRequiredDialogProps = {
  open: boolean
  onClose: () => void
}

/**
 * Prompts a user who must be certified for an action to take the certification quiz, and goes to the quiz if they
 * choose to.
 */
export default function CertificationRequiredDialog({
  open,
  onClose,
}: CertificationRequiredDialogProps) {
  const navigate = useNavigate()
  return (
    <ConfirmationDialog
      open={open}
      title={CERTIFICATION_REQUIRED_TITLE}
      content={<Typography>{CERTIFICATION_REQUIRED_MESSAGE}</Typography>}
      hasCancelButton={false}
      confirmButtonProps={{ children: BECOME_CERTIFIED_BUTTON_TEXT }}
      onConfirm={() => {
        onClose()
        void navigate(CERTIFICATION_QUIZ_PATH)
      }}
      onCancel={onClose}
    />
  )
}
