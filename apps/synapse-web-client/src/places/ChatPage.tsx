import SynapseChat from 'synapse-react-client/components/SynapseChat/SynapseChat'
import { parseParameterizedPlaceToken } from 'synapse-react-client/utils/places/PlaceUrl'
import { decodeQueryComponent } from '../decodeQueryComponent'
import type { PlaceViewProps } from '../placeRoutes'

function decodeIfPresent(value: string | undefined): string | undefined {
  return value === undefined ? undefined : decodeQueryComponent(value)
}

export default function ChatPage({ token }: PlaceViewProps) {
  const { initialMessage, agentRegistrationId, chatbotName } =
    parseParameterizedPlaceToken(token)
  return (
    <SynapseChat
      initialMessage={decodeIfPresent(initialMessage)}
      // SynapseWebClient passed the agent's ID as written in the URL
      agentRegistrationId={agentRegistrationId}
      chatbotName={decodeIfPresent(chatbotName)}
    />
  )
}
