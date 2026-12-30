import { Link } from '@mui/material'

export type OrcidLinkProps = {
  orcid: string | undefined
}

/** A profile's ORCID URL as an external link, or nothing when the profile has none */
export default function OrcidLink({ orcid }: OrcidLinkProps) {
  if (!orcid) {
    return null
  }
  return (
    <Link href={orcid} target="_blank" rel="noopener noreferrer">
      {orcid}
    </Link>
  )
}
