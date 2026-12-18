import {
  forumSubscriptions,
  threadSubscriptions,
} from '@/mocks/mockSubscription'
import { SubscriptionObjectType } from '@sage-bionetworks/synapse-types'
import { Meta, StoryObj } from '@storybook/react-vite'
import SubscriptionSettingsPage from './SubscriptionSettingsPage'

const meta = {
  title: 'Synapse/Following/SubscriptionSettingsPage',
  component: SubscriptionSettingsPage,
  parameters: {
    stack: 'mock',
    withRouter: true,
  },
} satisfies Meta<typeof SubscriptionSettingsPage>
export default meta

type Story = StoryObj<typeof meta>

export const FollowedForum: Story = {
  args: { place: { subscriptionId: forumSubscriptions[0].subscriptionId } },
}

export const FollowedThread: Story = {
  args: { place: { subscriptionId: threadSubscriptions[0].subscriptionId } },
}

export const DataAccessSubmissionTopic: Story = {
  args: {
    place: {
      topic: {
        objectId: '9876',
        objectType: SubscriptionObjectType.DATA_ACCESS_SUBMISSION,
      },
    },
  },
}

export const DeletedSubscription: Story = {
  args: { place: { subscriptionId: '99999999' } },
}

export const UnknownTopicType: Story = {
  args: { place: { unknownObjectType: 'ENTITY' } },
}

export const MissingParameters: Story = {
  args: { place: null },
}
