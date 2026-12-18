import { useNavigate } from 'react-router'
import SynapsePlansPage from 'synapse-react-client/components/SynapseHomepageV2/SynapsePlansPage'

export default function PlansPage() {
  const navigate = useNavigate()
  return <SynapsePlansPage gotoPlace={href => void navigate(href)} />
}
