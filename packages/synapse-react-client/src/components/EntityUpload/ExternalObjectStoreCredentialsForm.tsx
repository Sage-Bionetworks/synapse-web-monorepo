import { Stack, TextField, Typography } from '@mui/material'
import { Dispatch, SetStateAction } from 'react'

export const AUTHORIZATION_REQUIRED_TEXT = 'Authorization is required to access'
export const ACCESS_KEY_LABEL = 'Access Key'
export const SECRET_KEY_LABEL = 'Secret Key'
export const KEYS_NOT_TRANSMITTED_TEXT =
  'Keys are used to locally sign a web request. They are not transmitted or stored by Synapse.'

type ExternalObjectStoreCredentialsFormProps = {
  /** The S3-compatible endpoint the keys are for */
  endpointUrl: string
  accessKey: string
  setAccessKey: Dispatch<SetStateAction<string>>
  secretKey: string
  setSecretKey: Dispatch<SetStateAction<string>>
}

/** Asks for the keys to an S3-compatible object store that Synapse cannot access */
export function ExternalObjectStoreCredentialsForm(
  props: ExternalObjectStoreCredentialsFormProps,
) {
  const { endpointUrl, accessKey, setAccessKey, secretKey, setSecretKey } =
    props

  return (
    <Stack
      sx={{
        gap: 1.5,
        mb: 3,
      }}
    >
      <Typography>
        {AUTHORIZATION_REQUIRED_TEXT} <strong>{endpointUrl}</strong>
      </Typography>
      <TextField
        label={ACCESS_KEY_LABEL}
        fullWidth
        value={accessKey}
        onChange={e => {
          setAccessKey(e.target.value)
        }}
      />
      <TextField
        label={SECRET_KEY_LABEL}
        type={'password'}
        fullWidth
        value={secretKey}
        onChange={e => {
          setSecretKey(e.target.value)
        }}
      />
      <Typography
        variant={'smallText1'}
        sx={{
          fontStyle: 'italic',
        }}
      >
        {KEYS_NOT_TRANSMITTED_TEXT}
      </Typography>
    </Stack>
  )
}
