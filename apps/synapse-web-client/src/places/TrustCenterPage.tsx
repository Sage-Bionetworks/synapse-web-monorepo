import { ErrorBanner } from 'synapse-react-client/components/error/ErrorBanner'
import GovernanceMarkdownGithub from 'synapse-react-client/components/Markdown/GovernanceMarkdownGithub'
import type { PlaceViewProps } from '../placeRoutes'

const GOVERNANCE_REPO_OWNER = 'Sage-Bionetworks'
const GOVERNANCE_REPO_NAME = 'Sage-Governance-Documents'
const CHILD_MINOR_ADDENDUM_KEY = 'ChildMinorAddendum'

/** The governance document each Trust Center place token names. */
const DOCUMENT_FILES = new Map([
  ['TermsOfService', 'Terms.md'],
  ['PrivacyPolicy', 'privacy.md'],
  ['Cookies', 'cookies.md'],
  ['Subprocessors', 'subprocessors.md'],
  [CHILD_MINOR_ADDENDUM_KEY, 'ChildMinorAddendum.md'],
])

export default function TrustCenterPage({ token }: PlaceViewProps) {
  const filePath = DOCUMENT_FILES.get(token)
  if (!filePath) {
    return <ErrorBanner error={`Unrecognized document key: ${token}`} />
  }
  return (
    <GovernanceMarkdownGithub
      repoOwner={GOVERNANCE_REPO_OWNER}
      repoName={GOVERNANCE_REPO_NAME}
      filePath={filePath}
      // The addendum is a form that people print and sign
      showDownloadButton={token === CHILD_MINOR_ADDENDUM_KEY}
    />
  )
}
