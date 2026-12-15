import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { Box, Stack, Typography } from '@mui/material'
import { ColumnTypeEnum } from '@sage-bionetworks/synapse-types'
import { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import TableCellEditor, { TableCellEditorProps } from './TableCellEditor'
import { validateCellValue } from './tableRowEdits'

/** Keeps the cell's value, and shows its error as the editor does once saving was tried */
function EditableCell(props: TableCellEditorProps) {
  const [value, setValue] = useState(props.value)
  return (
    <Box sx={{ width: 260 }}>
      <TableCellEditor
        {...props}
        value={value}
        onChange={setValue}
        error={props.error ?? validateCellValue(props.column, value)}
      />
    </Box>
  )
}

const meta = {
  title: 'Synapse/Entity/Tables/TableCellEditor',
  component: TableCellEditor,
  parameters: { stack: 'mock' },
  render: args => <EditableCell {...args} />,
  args: {
    column: { name: 'species', columnType: ColumnTypeEnum.STRING },
    value: 'Homo sapiens',
    onChange: () => {},
  },
} satisfies Meta<typeof TableCellEditor>
export default meta
type Story = StoryObj<typeof meta>

export const StringValue: Story = {}

export const StringTooLong: Story = {
  args: {
    column: {
      name: 'code',
      columnType: ColumnTypeEnum.STRING,
      maximumSize: 3,
    },
    value: 'ABCD',
  },
}

export const Integer: Story = {
  args: {
    column: { name: 'count', columnType: ColumnTypeEnum.INTEGER },
    value: '1.5',
  },
}

export const Double: Story = {
  args: {
    column: { name: 'weight', columnType: ColumnTypeEnum.DOUBLE },
    value: '-1.234e-3',
  },
}

export const Enumerated: Story = {
  args: {
    column: {
      name: 'tissue',
      columnType: ColumnTypeEnum.STRING,
      enumValues: ['brain', 'liver', 'heart'],
    },
    value: 'liver',
  },
}

export const EnumeratedList: Story = {
  args: {
    column: {
      name: 'tissues',
      columnType: ColumnTypeEnum.STRING_LIST,
      enumValues: ['brain', 'liver', 'heart'],
    },
    value: '["brain","heart"]',
  },
}

export const BooleanValue: Story = {
  args: {
    column: { name: 'isPublic', columnType: ColumnTypeEnum.BOOLEAN },
    value: 'true',
  },
}

export const DateValue: Story = {
  args: {
    column: { name: 'collectedOn', columnType: ColumnTypeEnum.DATE },
    value: '1700000000000',
  },
}

export const StringList: Story = {
  args: {
    column: {
      name: 'tags',
      columnType: ColumnTypeEnum.STRING_LIST,
      maximumListLength: 3,
    },
    value: '["a","b"]',
  },
}

export const EntityId: Story = {
  args: {
    column: { name: 'source', columnType: ColumnTypeEnum.ENTITYID },
    value: null,
  },
}

export const UserId: Story = {
  args: {
    column: { name: 'owner', columnType: ColumnTypeEnum.USERID },
    value: String(MOCK_USER_ID),
  },
}

export const FileHandleId: Story = {
  args: {
    column: { name: 'attachment', columnType: ColumnTypeEnum.FILEHANDLEID },
    value: '1234',
  },
}

export const LargeText: Story = {
  args: {
    column: { name: 'notes', columnType: ColumnTypeEnum.LARGETEXT },
    value: 'Some notes\non two lines',
  },
}

/** The editor of a cell of each column type */
export const EveryColumnType: Story = {
  render: () => (
    <Stack sx={{ gap: 2 }}>
      {Object.values(ColumnTypeEnum).map(columnType => (
        <Stack
          key={columnType}
          direction="row"
          sx={{ gap: 2, alignItems: 'center' }}
        >
          <Typography sx={{ width: 140 }}>{columnType}</Typography>
          <EditableCell
            column={{ name: columnType, columnType }}
            value={null}
            onChange={() => {}}
          />
        </Stack>
      ))}
    </Stack>
  ),
}
