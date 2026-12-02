import { Typography } from '@mui/material'

export type UploadLimitationsProps = {
  /** Each limit on what the user can upload, as a line of text */
  limitations: string[]
}

/** A "Limitations" heading and list, shown with a file picker */
export function UploadLimitations({ limitations }: UploadLimitationsProps) {
  return (
    <>
      <Typography sx={{ fontWeight: 700, mt: 2 }}>Limitations</Typography>
      <Typography component="ul" sx={{ pl: 3, m: 0 }}>
        {limitations.map(limitation => (
          <li key={limitation}>{limitation}</li>
        ))}
      </Typography>
    </>
  )
}

export default UploadLimitations
