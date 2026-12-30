import { useEffect } from 'react'
import { displayToast } from 'synapse-react-client/components/ToastMessage/ToastMessage'

/** Shown once the page signing the user out has reloaded. */
export const SIGNED_OUT_TEXT = 'You have signed out of Synapse.'

const SIGNED_OUT_NOTICE_STORAGE_KEY =
  'org.sagebionetworks.synapse-web-client.signed-out-notice'

/**
 * Asks the next page load to tell the user they signed out. Signing out reloads the page, which would drop a toast
 * shown before it.
 */
export function setSignedOutNotice(): void {
  try {
    sessionStorage.setItem(SIGNED_OUT_NOTICE_STORAGE_KEY, 'true')
  } catch {
    // Without storage the user is signed out without the notice
  }
}

function takeSignedOutNotice(): boolean {
  try {
    const isPending =
      sessionStorage.getItem(SIGNED_OUT_NOTICE_STORAGE_KEY) !== null
    // Removed before the toast shows, so a later reload doesn't repeat it
    sessionStorage.removeItem(SIGNED_OUT_NOTICE_STORAGE_KEY)
    return isPending
  } catch {
    return false
  }
}

/** Tells the user they signed out when the page loads after {@link setSignedOutNotice}. */
export function useSignedOutNotice(): void {
  // In an effect: the server has no storage, and the hydrated page must match what it rendered
  useEffect(() => {
    if (takeSignedOutNotice()) {
      displayToast(SIGNED_OUT_TEXT, 'info')
    }
  }, [])
}
