import NoData from '@/assets/icons/NoData'
import { Box } from '@mui/material'

export default function ThisTableIsEmpty() {
  return (
    <Box
      className="SRCBorderedPanel SRCBorderedPanel--padded2x"
      sx={{ textAlign: 'center' }}
    >
      {NoData}
      <div style={{ marginTop: '20px', fontStyle: 'italic' }}>
        This table is currently empty
      </div>
    </Box>
  )
}
