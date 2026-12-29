import { RESPONSIVE_SIDE_PADDING } from '@/utils'
import { Box, Button, Divider, Link, Menu, MenuItem } from '@mui/material'
import { MouseEvent, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import ShowDownloadV2 from 'synapse-react-client/components/DownloadCart/ShowDownloadV2'
import SageResourcesPopover from 'synapse-react-client/components/SageResourcesPopover/index'
import { useGetIsUserMemberOfTeam } from 'synapse-react-client/synapse-queries/team/useTeamMembers'
import { useGetCurrentUserProfile } from 'synapse-react-client/synapse-queries/user/useUserBundle'
import {
  storeRedirectURLForOneSageLoginAndGotoURL,
  useApplicationSessionContext,
} from 'synapse-react-client/utils/AppUtils/index'
import { useSynapseContext } from 'synapse-react-client/utils/context/index'
import {
  BackendDestinationEnum,
  getEndpoint,
} from 'synapse-react-client/utils/functions/index'
import { useOneSageURL } from 'synapse-react-client/utils/hooks/useOneSageURL'
import { getPortalPlaceUrl } from 'synapse-react-client/utils/places/PlaceUrl'
import { getProfilePlacePath } from 'synapse-react-client/utils/places/ProfilePlaceToken'
import ClientOnly from '../ClientOnly'
import HeaderSearchBox from '../HeaderSearchBox'
import NavLink from '../NavLink'
import NavUserLink from '../NavUserLink'
import { usePortalContext } from '../PortalContext'
import { DropdownNavButton } from './DropdownNavButton'
import { SearchIndexConfig } from '@/types/portal-util-types'

export type NavbarLayout = 'default' | 'with-sticky-search'

type SynapseSettingLink = {
  text: string
  hasBorder?: boolean
  settingSubPath?: string
}

type NavRoute = {
  name: string
  icon?: string
  path: string
  children?: { name: string; path: string }[]
  requiredTeamId?: string
}

export type NavbarConfig = {
  routes: NavRoute[]
  isPortalsDropdownEnabled: boolean
  /** Optional override component; defaults to <Navbar /> when omitted */
  NavbarComponent?: React.ComponentType
  /** Layout variant; defaults to 'default' when omitted */
  layout?: NavbarLayout
  /** Background color for the sticky search nav link bar. Defaults to var(--synapse-secondary-action-color). */
  stickyNavBackgroundColor?: string
  /** Text color for the sticky search nav link bar. Defaults to #fff. */
  stickyNavTextColor?: string
  /** Search index used to power autocomplete suggestions in the sticky search nav bar. */
  searchIndexConfig?: SearchIndexConfig
  /** Omit the search box from the 'with-sticky-search' layout, keeping the layout itself. Defaults to false. */
  hideSearchBox?: boolean
}

type ConditionalNavRouteProps = {
  route: NavRoute
  userId: string
  onClickedNavLink: () => void
}

function ConditionalNavRoute({
  route,
  userId,
  onClickedNavLink,
}: ConditionalNavRouteProps) {
  const { data: teamMember } = useGetIsUserMemberOfTeam(
    route.requiredTeamId!,
    userId,
    { enabled: !!userId && !!route.requiredTeamId },
  )

  if (!teamMember) return null

  if (route.children) {
    return (
      <DropdownNavButton route={route} onClickedNavLink={onClickedNavLink}>
        {route.name}
      </DropdownNavButton>
    )
  }

  return (
    <NavLink
      to={route.path}
      className="nav-button-container nav-button center-content"
    >
      {route.name}
    </NavLink>
  )
}

const synapseQuickLinks: SynapseSettingLink[] = [
  {
    text: 'Profile',
  },
  {
    text: 'Favorites',
    settingSubPath: 'favorites',
  },
  {
    text: 'Projects',
    settingSubPath: 'projects',
  },
  {
    text: 'Teams',
    settingSubPath: 'teams',
  },
  {
    text: 'Challenges',
    settingSubPath: 'challenges',
  },
]

type NavbarProps = {
  /** Overrides navbarConfig.layout when provided */
  layout?: NavbarLayout
}

export default function Navbar({ layout: layoutProp }: NavbarProps = {}) {
  const { navbarConfig, logoHeaderConfig } = usePortalContext()
  const { isAuthenticated } = useSynapseContext()
  const navigate = useNavigate()
  const { data: userProfile } = useGetCurrentUserProfile()
  const {
    isPortalsDropdownEnabled,
    stickyNavBackgroundColor,
    stickyNavTextColor,
    searchIndexConfig,
    hideSearchBox = false,
  } = navbarConfig
  const layout: NavbarLayout = layoutProp ?? navbarConfig.layout ?? 'default'
  const isStickySearch = layout === 'with-sticky-search'
  const [showMenu, setShowMenu] = useState(false)
  const navRef = useRef<HTMLElement>(null)

  const { clearSession } = useApplicationSessionContext()

  useEffect(() => {
    function handleClickOutside(e: Event) {
      const node = e.target as HTMLElement
      if (navRef.current && !navRef.current.contains(node)) {
        setShowMenu(false)
      }
    }

    document.addEventListener('click', handleClickOutside)
    return () => {
      document.removeEventListener('click', handleClickOutside)
    }
  }, [])

  const goToTop = () => {
    window.scroll({ top: 0 })
  }

  const { name, icon, hideLogin = false } = logoHeaderConfig
  const imageElement = icon ? (
    <img
      id="header-logo-image"
      alt="navigation logo"
      className="nav-logo"
      src={icon}
    />
  ) : (
    <></>
  )
  const nameElement = name ? (
    <span style={{ marginLeft: 10 }}>{name}</span>
  ) : (
    <></>
  )

  const [allowAuth, setAllowAuth] = useState(false)
  useEffect(() => {
    // only allow auth if we're on a synapse.org subdomain or localhost
    // compute in an effect for SSR/SSG compatibility
    const hostname =
      typeof window !== 'undefined'
        ? window.location.hostname.toLowerCase()
        : ''
    // for now, we only support login in the dev environment (localstorage) or from a .synapse.org subdomain (http-only secure cookie)
    const isSynapseSubdomainOrLocal =
      (hostname.endsWith('.synapse.org') ||
        hostname.includes('127.0.0.1') ||
        hostname.includes('localhost')) &&
      !hideLogin
    setAllowAuth(isSynapseSubdomainOrLocal)
  }, [hideLogin])

  const oneSageUrl = useOneSageURL()
  const accountSettingsUrl = useOneSageURL('/authenticated/myaccount')
  const [portalResourcesAnchorEl, setPortalResourcesAnchorEl] =
    useState<HTMLElement | null>(null)
  const handleClosePortalResources = () => {
    setPortalResourcesAnchorEl(null)
  }

  const [profileMenuAnchorEl, setProfileMenuAnchorEl] =
    useState<null | HTMLElement>(null)
  const profileMenuIsOpen = Boolean(profileMenuAnchorEl)
  const handleProfileMenuClick = (event: MouseEvent<HTMLElement>) => {
    setProfileMenuAnchorEl(event.currentTarget)
  }
  const handleProfileMenuClose = () => {
    setProfileMenuAnchorEl(null)
  }

  const navLogoContainer = (
    <div className="nav-logo-container">
      <NavLink
        onClick={goToTop}
        style={{ display: 'flex', alignItems: 'center' }}
        to="/"
        id="home-link"
      >
        <>
          {imageElement} {nameElement}
        </>
      </NavLink>
    </div>
  )

  return (
    <>
      <Box
        ref={navRef}
        component={'nav'}
        className={
          `flex-display nav top-nav mui-fixed` +
          (showMenu ? ' mb-active' : '') +
          (isStickySearch ? ' top-nav--with-sticky-search' : '') +
          (isStickySearch && hideSearchBox ? ' top-nav--without-search' : '')
        }
        sx={isStickySearch ? undefined : RESPONSIVE_SIDE_PADDING}
        style={
          isStickySearch
            ? ({
                '--sticky-nav-bg': stickyNavBackgroundColor,
                '--sticky-nav-color': stickyNavTextColor,
              } as React.CSSProperties)
            : undefined
        }
      >
        {isStickySearch ? (
          <div className="nav-logo-and-search-container">
            <>{navLogoContainer}</>
            {!hideSearchBox && (
              <HeaderSearchBox
                variant="v3"
                path="/Search"
                searchPlaceholder="Search"
                hideChatOption={true}
                searchIndexConfig={searchIndexConfig}
              />
            )}
          </div>
        ) : (
          <>{navLogoContainer}</>
        )}
        <div
          className="nav-mobile-menu-btn mb-open"
          onClick={() => {
            setShowMenu(true)
          }}
        >
          MENU
        </div>
        <div
          className="nav-mobile-menu-btn mb-close"
          onClick={() => {
            setShowMenu(false)
          }}
        >
          <span>&#10005;</span>
        </div>
        <div className="nav-link-container">
          {isAuthenticated &&
            allowAuth && ( // mobile sign out
              <div className="center-content nav-button nav-button-signin mobile-signout-container">
                <Button
                  id="signin-button"
                  color="secondary"
                  variant="contained"
                  className="signout-button-mb"
                  onClick={() => {
                    clearSession()
                  }}
                >
                  Sign Out
                </Button>
              </div>
            )}
          {!isAuthenticated &&
            allowAuth && ( // desktop sign in
              <div className="center-content nav-button-signin">
                <Button
                  id="signin-button"
                  color="secondary"
                  variant="contained"
                  onClick={() => {
                    storeRedirectURLForOneSageLoginAndGotoURL(
                      oneSageUrl.toString(),
                    )
                  }}
                >
                  Sign&nbsp;In
                </Button>
              </div>
            )}

          {isAuthenticated &&
            userProfile &&
            allowAuth && ( // desktop version, show dropdown
              <>
                <div className="user-loggedIn">
                  <button
                    id="user-menu-button"
                    aria-label="User Dropdown Menu"
                    onClick={e => {
                      handleProfileMenuClick(e)
                    }}
                  >
                    <NavUserLink userProfile={userProfile} />
                  </button>
                  <Menu
                    open={profileMenuIsOpen}
                    onClose={handleProfileMenuClose}
                    anchorEl={profileMenuAnchorEl}
                    className="nav-user-menu portal-nav-menu"
                  >
                    <div className="dropdown-item">
                      Signed in as&nbsp;
                      <strong>{userProfile.userName}</strong>
                    </div>
                    <Divider sx={{ my: 0 }} />
                    {synapseQuickLinks.map((el, i) => {
                      const borderBottomClass = el.hasBorder
                        ? 'border-bottom-1'
                        : ''
                      return (
                        <MenuItem
                          key={i}
                          component="a"
                          className={`dropdown-item SRC-primary-background-color-hover  ${borderBottomClass}`}
                          href={`${getEndpoint(
                            BackendDestinationEnum.PORTAL_ENDPOINT,
                          )}Profile:${userProfile.ownerId}${
                            el.settingSubPath ? `/${el.settingSubPath}` : ''
                          }`}
                        >
                          {el.text}
                        </MenuItem>
                      )
                    })}
                    <MenuItem
                      onClick={() => {
                        navigate('/DownloadCart')
                        handleProfileMenuClose()
                      }}
                      className="dropdown-item SRC-primary-background-color-hover"
                    >
                      Downloads
                    </MenuItem>
                    <MenuItem
                      component="a"
                      className={`dropdown-item SRC-primary-background-color-hover`}
                      href={`${getEndpoint(
                        BackendDestinationEnum.PORTAL_ENDPOINT,
                      )}RequestHistory:default`}
                    >
                      Access Requests
                    </MenuItem>
                    <Divider sx={{ my: 0 }} />
                    <MenuItem
                      component="a"
                      className="dropdown-item SRC-primary-background-color-hover"
                      href={accountSettingsUrl.toString()}
                    >
                      Settings
                    </MenuItem>
                    <Divider sx={{ my: 0 }} />
                    <MenuItem // desktop sign out
                      className="dropdown-item SRC-primary-background-color-hover"
                      onClick={() => {
                        clearSession()
                      }}
                    >
                      Sign Out
                    </MenuItem>
                  </Menu>
                </div>
                <div
                  className="user-loggedIn-mb" // mobile version, shows the user icon and name, no dropdown
                >
                  <a
                    href={getPortalPlaceUrl(
                      getProfilePlacePath({
                        userId: userProfile.ownerId,
                        area: 'projects',
                      }),
                    )}
                  >
                    <NavUserLink userProfile={userProfile} />
                  </a>
                  <div className="mb-user-extra">
                    <div className="user-fullname">
                      {userProfile?.firstName} {userProfile?.lastName}
                    </div>
                    <Link
                      href={accountSettingsUrl.toString()}
                      sx={{
                        textDecoration: '#e79776 underline',
                        color: '#404b63',
                        fontWeight: 'normal',
                      }}
                    >
                      View Account
                    </Link>
                  </div>
                </div>
              </>
            )}
          {isAuthenticated && (
            <ShowDownloadV2
              className="nav-button nav-button-container center-content"
              to="/DownloadCart"
            />
          )}
          {isPortalsDropdownEnabled && (
            <>
              <a
                className="nav-button nav-button-container center-content"
                onClick={event =>
                  setPortalResourcesAnchorEl(event.currentTarget)
                }
              >
                Portals
              </a>
              {/* The popover suspends on a Synapse query and starts closed, so there is nothing to prerender. */}
              <ClientOnly>
                <SageResourcesPopover
                  filterByType="SynapsePortal"
                  anchorEl={portalResourcesAnchorEl}
                  onClose={handleClosePortalResources}
                />
              </ClientOnly>
            </>
          )}
          {navbarConfig.routes.toReversed().map(route => {
            if (route.requiredTeamId) {
              return (
                <ConditionalNavRoute
                  key={route.path}
                  route={route}
                  userId={userProfile?.ownerId ?? ''}
                  onClickedNavLink={() => setShowMenu(false)}
                />
              )
            }
            if (route.children) {
              return (
                <DropdownNavButton
                  route={route}
                  key={route.path}
                  onClickedNavLink={() => {
                    setShowMenu(false)
                  }}
                >
                  {route.name}
                </DropdownNavButton>
              )
            }
            return (
              <NavLink
                to={route.path}
                key={route.path}
                className={'nav-button-container nav-button center-content'}
              >
                {route.name}
              </NavLink>
            )
          })}
        </div>
      </Box>
      <div className="spacer" />
    </>
  )
}
