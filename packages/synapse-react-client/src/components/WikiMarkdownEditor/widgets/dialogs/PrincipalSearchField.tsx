import UserSearchBox from '@/components/UserSearchBox/UserSearchBox'
import { useGetUserGroupHeader } from '@/synapse-queries/user/useUserGroupHeader'
import { FormControl, FormLabel } from '@mui/material'
import { TYPE_FILTER, UserGroupHeader } from '@sage-bionetworks/synapse-types'
import { ReactNode, useId, useState } from 'react'

export type PrincipalSelection = {
  principalId: string
  isIndividual: boolean
}

/**
 * The user or team picked in a widget dialog, starting from the principal the widget already names.
 * `selection` is null when nothing is picked; `isIndividual` comes from the principal's header, or
 * from `initialIsIndividual` until that loads.
 */
export function usePrincipalSelection(
  initialPrincipalId: string | undefined,
  initialIsIndividual?: boolean,
) {
  const [principalId, setPrincipalId] = useState<string | null>(
    initialPrincipalId ?? null,
  )
  const [pickedHeader, setPickedHeader] = useState<UserGroupHeader | null>(null)
  const { data: initialHeader } = useGetUserGroupHeader(
    initialPrincipalId ?? '',
    { enabled: !!initialPrincipalId },
  )
  const header =
    pickedHeader ??
    (principalId === initialPrincipalId ? initialHeader : undefined)
  const selection: PrincipalSelection | null = principalId
    ? {
        principalId,
        isIndividual: header?.isIndividual ?? initialIsIndividual ?? false,
      }
    : null
  const onChange = (
    newPrincipalId: string | null,
    newHeader: UserGroupHeader | null,
  ) => {
    setPrincipalId(newPrincipalId)
    setPickedHeader(newHeader)
  }
  return { principalId, selection, onChange }
}

export type PrincipalSearchFieldProps = {
  label: string
  principalId: string | null
  onChange: (principalId: string | null, header: UserGroupHeader | null) => void
  typeFilter?: TYPE_FILTER
  placeholder?: string
  autoFocus?: boolean
}

/**
 * A labelled user/team search box. `autoFocus` applies only while nothing is selected: focusing the box
 * opens its search, which would hide the selected principal's badge.
 */
export function PrincipalSearchField(
  props: PrincipalSearchFieldProps,
): ReactNode {
  const { label, principalId, onChange, typeFilter, placeholder, autoFocus } =
    props
  const inputId = useId()
  return (
    <FormControl fullWidth margin="dense">
      <FormLabel htmlFor={inputId}>{label}</FormLabel>
      <UserSearchBox
        inputId={inputId}
        value={principalId}
        onChange={onChange}
        typeFilter={typeFilter}
        placeholder={placeholder}
        autoFocus={autoFocus && !principalId}
      />
    </FormControl>
  )
}
