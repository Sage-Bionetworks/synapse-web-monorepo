import { useGetFeatureFlag } from '@/synapse-queries/featureflags/useGetFeatureFlag'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import {
  getIdentityProviderDisplayName,
  IDENTITY_PROVIDER_NAMES,
} from '@/utils/functions/IdentityProviderNameUtils'
import { AccessRequirement } from '@sage-bionetworks/synapse-types'
import {
  hasAccessorRequirement,
  hasDelegatedClientRequirement,
  hasIdentityProviderRequirement,
  hasTwoFactorAuthRequirement,
  normalizeDelegatedClientIds,
} from './GovernanceUtils'
import {
  Autocomplete,
  Box,
  Checkbox,
  FormControlLabel,
  TextField,
  Typography,
} from '@mui/material'

export const IDENTITY_PROVIDERS_FIELD_LABEL =
  'Accessors must sign in with one of these identity providers'
export const DELEGATED_CLIENT_IDS_FIELD_LABEL =
  'Data may be downloaded only through these OAuth clients'
export const DELEGATED_CLIENT_IDS_HELPER_TEXT =
  'Type the numeric ID of each OAuth client, separated by commas or spaces. Leave empty to allow any download.'

// OAuth client IDs are typed in; there is no list of clients to pick from
const NO_DELEGATED_CLIENT_OPTIONS: string[] = []

type AccessorRequirementsProps = {
  accessRequirement: AccessRequirement
  onChange: (updatedAr: AccessRequirement) => void
}

export function AccessorRequirements(props: AccessorRequirementsProps) {
  const { accessRequirement, onChange } = props
  const showDelegatedClients = useGetFeatureFlag(
    FeatureFlagEnum.CURATION_TASK_EXECUTORS,
  )

  return (
    <>
      {hasAccessorRequirement(accessRequirement) && (
        <>
          <Box
            sx={{
              mb: 2,
            }}
          >
            <Typography
              variant="body1"
              sx={{
                fontWeight: 700,
              }}
            >
              Accessor requirements
            </Typography>
            <FormControlLabel
              control={<Checkbox />}
              label="Accessors must be certified."
              checked={accessRequirement.isCertifiedUserRequired}
              onChange={(_event, checked: boolean) =>
                onChange({
                  ...accessRequirement,
                  isCertifiedUserRequired: checked,
                })
              }
            />
            <FormControlLabel
              control={<Checkbox />}
              label="Accessors must have a validated profile."
              checked={accessRequirement.isValidatedProfileRequired}
              onChange={(_event, checked: boolean) =>
                onChange({
                  ...accessRequirement,
                  isValidatedProfileRequired: checked,
                })
              }
            />
            {hasTwoFactorAuthRequirement(accessRequirement) && (
              <FormControlLabel
                control={<Checkbox />}
                label="Accessors must use two-factor authentication (2FA)."
                checked={accessRequirement.isTwoFaRequired}
                onChange={(_event, checked: boolean) =>
                  onChange({
                    ...accessRequirement,
                    isTwoFaRequired: checked,
                  })
                }
              />
            )}
            {hasIdentityProviderRequirement(accessRequirement) && (
              <Autocomplete
                multiple
                disableCloseOnSelect
                options={IDENTITY_PROVIDER_NAMES}
                getOptionLabel={getIdentityProviderDisplayName}
                value={accessRequirement.identityProviders ?? []}
                onChange={(_event, identityProviders) =>
                  onChange({
                    ...accessRequirement,
                    identityProviders,
                  })
                }
                renderInput={params => (
                  <TextField
                    {...params}
                    label={IDENTITY_PROVIDERS_FIELD_LABEL}
                    helperText="Leave empty to accept any identity provider."
                  />
                )}
                sx={{ mt: 1 }}
              />
            )}
            {showDelegatedClients &&
              hasDelegatedClientRequirement(accessRequirement) && (
                <Autocomplete
                  multiple
                  freeSolo
                  // Commits typed IDs on blur, so none left unentered is silently dropped on save
                  autoSelect
                  options={NO_DELEGATED_CLIENT_OPTIONS}
                  value={accessRequirement.delegatedClientIds ?? []}
                  onChange={(_event, delegatedClientIds) =>
                    onChange({
                      ...accessRequirement,
                      delegatedClientIds:
                        normalizeDelegatedClientIds(delegatedClientIds),
                    })
                  }
                  renderInput={params => (
                    <TextField
                      {...params}
                      label={DELEGATED_CLIENT_IDS_FIELD_LABEL}
                      helperText={DELEGATED_CLIENT_IDS_HELPER_TEXT}
                    />
                  )}
                  sx={{ mt: 2 }}
                />
              )}
          </Box>
        </>
      )}
    </>
  )
}
