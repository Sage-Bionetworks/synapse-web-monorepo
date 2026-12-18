import { mockExternalObjectStoreFileHandle } from '@/mocks/mock_file_handle'
import { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import S3DirectDownloadDialog from './S3DirectDownloadDialog'

const meta = {
  title: 'Synapse/Entity/Actions/S3DirectDownloadDialog',
  component: S3DirectDownloadDialog,
  args: {
    open: true,
    onClose: fn(),
    fileHandle: mockExternalObjectStoreFileHandle,
  },
} satisfies Meta<typeof S3DirectDownloadDialog>
export default meta
type Story = StoryObj<typeof meta>

/** Enter any keys, log in and click Download: the link is signed in the browser, without a request */
export const Demo: Story = {}
