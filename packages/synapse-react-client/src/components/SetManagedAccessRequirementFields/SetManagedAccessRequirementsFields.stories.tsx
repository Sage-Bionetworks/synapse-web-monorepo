import { mockManagedACTAccessRequirement } from '@/mocks/accessRequirement/mockAccessRequirements'
import { mockEditableJsonSchemaAR } from '@/mocks/accessRequirement/mockJsonSchemaAccessRequirements'
import { ACCESS_REQUIREMENT_BY_ID } from '@/utils/APIConstants'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { Button, Paper } from '@mui/material'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpResponse } from 'msw'
import { useRef, useState } from 'react'
import {
  SetManagedAccessRequirementFields,
  SetManagedAccessRequirementFieldsHandle,
} from './SetManagedAccessRequirementFields'

const meta: Meta<typeof SetManagedAccessRequirementFields> = {
  title: 'Governance/SetManagedAccessRequirementFields',
  component: SetManagedAccessRequirementFields,
  render: function RenderFn(args) {
    const [isSaving, setIsSaving] = useState<boolean>(false)
    const ref = useRef<SetManagedAccessRequirementFieldsHandle>(null)

    return (
      <>
        <Button
          onClick={() => {
            setIsSaving(true)
            ref.current?.save()
          }}
          variant="contained"
          disabled={isSaving}
        >
          Save AR
        </Button>
        <Paper sx={{ mx: 'auto', p: '44px', maxWidth: '750px' }}>
          <SetManagedAccessRequirementFields
            {...args}
            ref={ref}
            onSave={() => setIsSaving(false)}
            onError={() => setIsSaving(false)}
          />
        </Paper>
      </>
    )
  },
} satisfies Meta<typeof SetManagedAccessRequirementFields>

export default meta

type Story = StoryObj<typeof meta>

export const MockDemo: Story = {
  args: {
    accessRequirementId: mockManagedACTAccessRequirement.id.toString(),
  },
  parameters: {
    stack: 'mock',
  },
}

export const JsonSchemaMockDemo: Story = {
  args: {
    accessRequirementId: String(mockEditableJsonSchemaAR.id),
  },
  parameters: {
    stack: 'mock',
    msw: {
      handlers: [
        http.get(`${MOCK_REPO_ORIGIN}${ACCESS_REQUIREMENT_BY_ID(':id')}`, () =>
          HttpResponse.json(mockEditableJsonSchemaAR),
        ),
      ],
    },
  },
}

export const DevDemo: Story = {
  args: {
    accessRequirementId: '9602704',
  },
  parameters: {
    stack: 'development',
  },
}
