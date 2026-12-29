import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { DialogBase } from '@/components/DialogBase'
import { ExternalObjectStoreCredentialsForm } from '@/components/EntityUpload/ExternalObjectStoreCredentialsForm'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import DownloadIcon from '@mui/icons-material/Download'
import { Button, Stack } from '@mui/material'
import { ExternalObjectStoreFileHandle } from '@sage-bionetworks/synapse-types'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import {
  getS3PresignedDownloadUrl,
  S3Credentials,
} from './getS3PresignedDownloadUrl'

export const S3_LOGIN_TITLE = 'Download'
export const S3_LOGIN_BUTTON_TEXT = 'Login'
export const S3_READY_TITLE = 'Ready to download'
export const S3_DOWNLOAD_BUTTON_TEXT = 'Download'

export type S3DirectDownloadDialogProps = {
  open: boolean
  onClose: () => void
  /** The file, in an S3-compatible bucket that Synapse cannot read, to download */
  fileHandle: ExternalObjectStoreFileHandle
}

/**
 * Asks for the keys to the bucket that holds a file, then, when Download is clicked, signs a download link with them
 * in the browser and opens it. Signing on the click keeps the short-lived link from expiring before it is used.
 */
export default function S3DirectDownloadDialog(
  props: S3DirectDownloadDialogProps,
) {
  const { open, onClose, fileHandle } = props
  const [accessKey, setAccessKey] = useState('')
  const [secretKey, setSecretKey] = useState('')
  const [hasEnteredKeys, setHasEnteredKeys] = useState(false)

  const {
    mutate: sign,
    isPending: isSigning,
    error,
  } = useMutation<
    string,
    Error,
    { credentials: S3Credentials; tab: Window | null }
  >({
    mutationFn: ({ credentials }) =>
      getS3PresignedDownloadUrl(fileHandle, credentials),
    onSuccess: (url, { tab }) => {
      if (tab) {
        tab.opener = null
        tab.location.href = url
      } else {
        window.open(url, '_blank', 'noopener')
      }
      onClose()
    },
    onError: (_error, { tab }) => tab?.close(),
  })

  function download() {
    // Signing is async; Safari blocks a tab opened after the click returns, so open it now and point it at the link once signed.
    const tab = window.open('', '_blank')
    sign({
      credentials: { accessKeyId: accessKey, secretAccessKey: secretKey },
      tab,
    })
  }

  if (hasEnteredKeys) {
    return (
      <DialogBase
        open={open}
        title={S3_READY_TITLE}
        onCancel={onClose}
        hasCloseButton
        content={
          <Stack spacing={2}>
            <Button
              variant="contained"
              size="large"
              fullWidth
              startIcon={<DownloadIcon />}
              loading={isSigning}
              onClick={download}
            >
              {S3_DOWNLOAD_BUTTON_TEXT}
            </Button>
            {error && <ErrorBanner error={error} />}
          </Stack>
        }
      />
    )
  }

  return (
    <ConfirmationDialog
      open={open}
      title={S3_LOGIN_TITLE}
      onCancel={onClose}
      onConfirm={() => setHasEnteredKeys(true)}
      confirmButtonProps={{
        children: S3_LOGIN_BUTTON_TEXT,
        disabled: !accessKey || !secretKey,
      }}
      content={
        <ExternalObjectStoreCredentialsForm
          endpointUrl={fileHandle.endpointUrl}
          accessKey={accessKey}
          setAccessKey={setAccessKey}
          secretKey={secretKey}
          setSecretKey={setSecretKey}
        />
      }
    />
  )
}
