import { Chip, Typography } from '@mui/material'
import { useNavigate } from 'react-router'
import { SearchQuery, KeyValue } from '@sage-bionetworks/synapse-types'
import { DEFAULT_SEARCH_QUERY } from '@/utils/searchDefaults'

const searchValues = [
  "Alzheimer's Disease",
  'Neurofibromatosis mouse models',
  'Cancer',
  'UK Biobank',
  'Single-cell analysis of breast cancer',
  'ROSMAP Religious Orders Study and Memory and Aging Project',
  'Retinal regeneration studies',
  'Machine Learning datasets',
]

const projectKeyValue: KeyValue = {
  key: 'node_type',
  value: 'project',
  not: false,
}

export function SynapseSearchChips() {
  const navigate = useNavigate()
  return (
    <>
      {searchValues.map(value => {
        return (
          <Chip
            key={value}
            label={
              <Typography
                variant="body1"
                sx={{
                  fontSize: '18px',
                  fontWeight: 400,
                  p: '10px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {value}
              </Typography>
            }
            onClick={() => {
              const searchQuery: SearchQuery = {
                ...DEFAULT_SEARCH_QUERY,
                queryTerm: [value],
                booleanQuery: value == 'Cancer' ? [projectKeyValue] : undefined,
              }
              void navigate(
                `/SearchV2:default?query=${encodeURIComponent(
                  JSON.stringify(searchQuery),
                )}`,
              )
            }}
            variant="outlined"
            // by default, on hover the background color changes to mostly transparent (4%), which looks terrible on top of the header splash image
            sx={{
              color: 'secondary.600',
              backgroundColor: 'secondary.100',
              borderWidth: '0px',
              '&:hover': { backgroundColor: '#B5D3CE !important' },
            }}
          />
        )
      })}
    </>
  )
}
