import { mockManagedACTAccessRequirement } from '@/mocks/accessRequirement/mockAccessRequirements'
import '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { DownloadViaDelegatedClient } from '@sage-bionetworks/synapse-types'
import { render, screen } from '@testing-library/react'
import { ActionRequiredListItem } from './ActionRequiredListItem'
import { getDownloadViaDelegatedClientCardTitle } from './DownloadViaDelegatedClientCard'

function renderAction(action: DownloadViaDelegatedClient) {
  render(<ActionRequiredListItem action={action} count={10} />, {
    wrapper: createWrapper(),
  })
}

const baseAction: DownloadViaDelegatedClient = {
  concreteType:
    'org.sagebionetworks.repo.model.download.DownloadViaDelegatedClient',
  accessRequirementId: mockManagedACTAccessRequirement.id,
}

describe('DownloadViaDelegatedClientCard', () => {
  it('names every delegated client in the title', () => {
    expect(getDownloadViaDelegatedClientCardTitle(['1001', '1002'])).toBe(
      'Requires Download Through OAuth Client 1001 or OAuth Client 1002',
    )
  })

  it('renders the backend action with its delegated clients', async () => {
    const delegatedClientIds = ['1001']
    renderAction({ ...baseAction, delegatedClientIds })

    await screen.findByText(
      getDownloadViaDelegatedClientCardTitle(delegatedClientIds),
    )
    await screen.findByText(mockManagedACTAccessRequirement.name)
    expect(screen.getByRole('button', { name: 'Start' })).toBeEnabled()
  })

  it('renders the backend action when it omits the delegated clients', async () => {
    renderAction(baseAction)

    expect(
      await screen.findByText(getDownloadViaDelegatedClientCardTitle([])),
    ).toBeVisible()
    await screen.findByText(mockManagedACTAccessRequirement.name)
  })
})
