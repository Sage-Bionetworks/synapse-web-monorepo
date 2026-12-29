import type { ActionConfiguration } from '@/components/entity/page/action_menu/EntityActionMenu'
import { MouseEvent } from 'react'
import { useNavigate } from 'react-router'

export type NavigationAction = Required<
  Pick<ActionConfiguration, 'href' | 'onClick'>
>

/**
 * Makes menu actions that are links to app paths: the menu renders the `href`, and a click navigates in the host's
 * router (in SWC, a GWT place change) instead of reloading the page.
 */
export function useNavigationAction(): (path: string) => NavigationAction {
  const navigate = useNavigate()
  return (path: string) => ({
    href: path,
    onClick: (e?: MouseEvent) => {
      e?.preventDefault()
      void navigate(path)
    },
  })
}
