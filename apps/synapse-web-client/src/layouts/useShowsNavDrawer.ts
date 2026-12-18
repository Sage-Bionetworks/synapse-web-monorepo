import { UIMatch, useLocation, useMatches } from 'react-router'
import { findPlaceView } from '../placeRoutes'

/** Route handle of a layout that shows the Synapse navigation drawer; the document makes room for the drawer. */
export type ShellHandle = { showsNavDrawer: true }

/** Whether the page shows the navigation drawer: every page in a layout with a {@link ShellHandle} does, except a place whose view hides it. */
export function useShowsNavDrawer(): boolean {
  const matches = useMatches()
  const { pathname } = useLocation()
  const isInShell = matches.some(
    match => (match as UIMatch<unknown, ShellHandle>).handle?.showsNavDrawer,
  )
  return isInShell && !findPlaceView(pathname)?.view.hidesNavDrawer
}
