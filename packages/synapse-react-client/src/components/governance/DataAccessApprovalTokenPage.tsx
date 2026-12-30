import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import PlacePageLayout from '@/components/layout/PlacePageLayout'
import { useDocumentMetadata } from '@/utils/context/DocumentMetadataContext'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { NRGR_SYNAPSE_GLUE_ENDPOINT } from '@/utils/SynapseConstants'
import { Box, Button, TextField, Typography } from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'

export type DataAccessApprovalTokenPageProps = {
  /** The token to prefill; '' for the `default` place token */
  initialToken: string
}

export const DATA_ACCESS_TOKEN_TITLE = 'Data Access Token'
export const DATA_ACCESS_TOKEN_SUBTEXT = 'Paste the data access approval token'
export const DATA_ACCESS_TOKEN_PLACEHOLDER =
  '=============== SYNAPSE LINK TOKEN BOUNDARY ===============|AbcdEfgh|12345|6789|ZYXabcWVUdef123=|=============== SYNAPSE LINK TOKEN BOUNDARY ==============='
export const EMPTY_TOKEN_ERROR_MESSAGE =
  'Please enter at least one data access approval token and try again.'
export const SUBMIT_TEXT = 'Submit'
export const SUBMITTING_TEXT = 'Submitting...'

async function submitDataAccessApprovalToken(
  token: string,
  accessToken: string | undefined,
): Promise<string> {
  const response = await fetch(NRGR_SYNAPSE_GLUE_ENDPOINT, {
    method: 'POST',
    headers: {
      Accept: 'text/plain',
      'Content-Type': 'text/plain',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: token,
  })
  const text = await response.text()
  if (!response.ok) {
    throw new Error(text || response.statusText)
  }
  return text
}

/** Submits an NRGR data access approval token to the NRGR Synapse glue service and shows its reply */
export default function DataAccessApprovalTokenPage({
  initialToken,
}: DataAccessApprovalTokenPageProps) {
  useDocumentMetadata({ title: DATA_ACCESS_TOKEN_TITLE })
  const { accessToken } = useSynapseContext()
  const [token, setToken] = useState(initialToken)
  const [emptyTokenError, setEmptyTokenError] = useState(false)
  const [responseMessage, setResponseMessage] = useState<string>()
  const submit = useMutation({
    mutationFn: (value: string) =>
      submitDataAccessApprovalToken(value, accessToken),
    // The reply may report a success or a failure, so the token stays in the field either way
    onSuccess: setResponseMessage,
  })

  const onSubmit = () => {
    if (token.trim() === '') {
      submit.reset()
      setEmptyTokenError(true)
      return
    }
    setEmptyTokenError(false)
    submit.mutate(token)
  }

  return (
    <PlacePageLayout>
      <Box sx={{ maxWidth: 500, mx: 'auto' }}>
        <Typography variant="headline1" component="h2">
          {DATA_ACCESS_TOKEN_TITLE}
        </Typography>
        <Typography variant="headline3" component="h4" sx={{ my: 2 }}>
          {DATA_ACCESS_TOKEN_SUBTEXT}
        </Typography>
        <TextField
          multiline
          rows={10}
          fullWidth
          value={token}
          onChange={e => setToken(e.target.value)}
          placeholder={DATA_ACCESS_TOKEN_PLACEHOLDER}
          disabled={submit.isPending}
          slotProps={{
            htmlInput: { 'aria-label': DATA_ACCESS_TOKEN_SUBTEXT },
          }}
        />
        <Button
          variant="contained"
          size="large"
          fullWidth
          sx={{ my: 2 }}
          onClick={onSubmit}
          disabled={submit.isPending}
        >
          {submit.isPending ? SUBMITTING_TEXT : SUBMIT_TEXT}
        </Button>
        <ErrorBanner
          error={emptyTokenError ? EMPTY_TOKEN_ERROR_MESSAGE : submit.error}
        />
      </Box>
      <ConfirmationDialog
        open={responseMessage !== undefined}
        title=""
        content={
          <Typography sx={{ whiteSpace: 'pre-wrap' }}>
            {responseMessage}
          </Typography>
        }
        onConfirm={() => setResponseMessage(undefined)}
        onCancel={() => setResponseMessage(undefined)}
        hasCancelButton={false}
      />
    </PlacePageLayout>
  )
}
