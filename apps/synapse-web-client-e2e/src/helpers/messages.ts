import { deleteFileHandle } from './entities'
import { createSynapseClient } from './synapseApi'

// The API's default page: each test user is new, so its outbox holds only the few messages its test sent
const OUTBOX_PAGE_SIZE = 10

/** The signed-in user's sent messages, newest first */
export async function getUserOutbox(accessToken: string) {
  return createSynapseClient(
    accessToken,
  ).messageServicesClient.getRepoV1MessageOutbox({
    orderBy: 'SEND_DATE',
    descending: true,
    limit: OUTBOX_PAGE_SIZE,
    offset: 0,
  })
}

/** Deletes a message. For Synapse administrators only. */
async function deleteUserMessage(adminAccessToken: string, messageId: string) {
  await createSynapseClient(
    adminAccessToken,
  ).messageServicesClient.deleteRepoV1AdminMessageMessageId({ messageId })
  return messageId
}

// Recipient IDs are unique, so equal sizes and containment mean the same recipients
function haveSameMembers(first: string[], second: Set<string>) {
  return (
    first.length === second.size && first.every(element => second.has(element))
  )
}

/**
 * Deletes the one message in the user's outbox with the subject and recipients, and the file handle holding its body
 * (which only its sender may delete). Throws unless exactly one message matches.
 */
export async function deleteUserOutboxMessageAndAssociatedFile(
  recipients: string[],
  subject: string,
  userAccessToken: string,
  adminAccessToken: string,
) {
  const outbox = await getUserOutbox(userAccessToken)
  const messages = (outbox.results ?? []).filter(
    message =>
      message.subject === subject &&
      haveSameMembers(recipients, message.recipients ?? new Set()),
  )

  if (messages.length !== 1) {
    throw new Error(
      `Should return one message when filtering outbox with provided recipient and subject, but found ${messages.length} messages.`,
    )
  }

  const [message] = messages
  await deleteUserMessage(adminAccessToken, message.id!)
  await deleteFileHandle(userAccessToken, message.fileHandleId!)
}

export async function deleteTeamInvitationMessage(
  recipients: string[],
  inviterUserName: string,
  teamName: string,
  inviterAccessToken: string,
  adminAccessToken: string,
) {
  await deleteUserOutboxMessageAndAssociatedFile(
    recipients,
    `${inviterUserName} has invited you to join the ${teamName} team`,
    inviterAccessToken,
    adminAccessToken,
  )
}

export async function deleteTeamInviteAcceptanceMessage(
  recipients: string[],
  accepterAccessToken: string,
  adminAccessToken: string,
) {
  await deleteUserOutboxMessageAndAssociatedFile(
    recipients,
    'New Member Has Joined the Team',
    accepterAccessToken,
    adminAccessToken,
  )
}
