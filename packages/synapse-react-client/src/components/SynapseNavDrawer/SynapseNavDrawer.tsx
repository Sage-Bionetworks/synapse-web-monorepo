import React from 'react'
import SynapseIconWhite from '@/assets/icons/SynapseIconWhite'
import SynapseLogoName from '@/assets/icons/SynapseLogoName'
import {
  useGetCurrentUserBundle,
  useGetDownloadListStatistics,
  useSearchAccessSubmissionsInfinite,
} from '@/synapse-queries'
import {
  storeRedirectURLForOneSageLoginAndGotoURL,
  useApplicationSessionContext,
  useSynapseContext,
} from '@/utils'
import { useOneSageURL } from '@/utils/hooks/useOneSageURL'
import {
  Badge,
  Drawer,
  InputAdornment,
  List,
  ListItemButton,
  TextField,
  Tooltip,
} from '@mui/material'
import {
  Direction,
  SubmissionSortField,
  SubmissionState,
} from '@sage-bionetworks/synapse-types'
import { KeyboardEvent, ReactNode, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { CreateProjectModal } from '../CreateProjectModal/CreateProjectModal'
import IconSvg, { IconName } from '../IconSvg/IconSvg'
import { PLANS_LINK } from '../SynapseHomepageV2/SynapseHomepageNavBar'
import UserCard from '../UserCard/UserCard'
import { DEFAULT_SEARCH_QUERY } from '@/utils/searchDefaults'
import { useGetCurationTasksInfinite } from '@/synapse-queries/curation/task/useCurationTask'

export type SynapseNavDrawerProps = {
  initIsOpen?: boolean
}

type MenuItemParams = {
  tooltip: string
  iconName?: IconName
  onClickOpenNavMenu?: NavItem
  /** A link to this path in the host app. */
  to?: string
  onClickGoToPlace?: () => void
  additionalChildren?: ReactNode
  badgeContent?: string | number
  isCurrentlySelectedItem?: boolean
  handleDrawerClose: () => void
  handleDrawerOpen: (navItem?: NavItem) => void
}

export enum NavItem {
  PROJECTS,
  CURATOR_DASHBOARD,
  FAVORITES,
  TEAMS,
  CHALLENGES,
  DOWNLOADS,
  SEARCH,
  PROFILE,
  HELP,
}

export const getSearchToken = (queryTerm: string[]) => {
  const searchQuery = {
    ...DEFAULT_SEARCH_QUERY,
    queryTerm,
  }
  return encodeURIComponent(JSON.stringify(searchQuery))
}

const projectSearchJson = {
  // To support project search, we send this json object in the url.
  // We update the queryTerm array based on user input.
  ...DEFAULT_SEARCH_QUERY,
  booleanQuery: [
    {
      key: 'node_type',
      value: 'project',
    },
  ],
}
const getProjectSearchToken = (queryTerm: string[]) => {
  const searchQuery = {
    ...projectSearchJson,
    queryTerm,
  }
  return encodeURIComponent(JSON.stringify(searchQuery))
}

const NavDrawerListItem = (props: MenuItemParams): React.ReactNode => {
  const {
    tooltip,
    iconName,
    onClickOpenNavMenu,
    to,
    onClickGoToPlace,
    additionalChildren,
    badgeContent,
    isCurrentlySelectedItem = false,
    handleDrawerClose,
    handleDrawerOpen,
  } = props
  const handler =
    isCurrentlySelectedItem || to || onClickGoToPlace
      ? handleDrawerClose
      : () => {
          handleDrawerOpen(onClickOpenNavMenu)
        }
  const item = iconName ? (
    <>
      <IconSvg icon={iconName} /> {additionalChildren}{' '}
    </>
  ) : (
    additionalChildren
  )

  const listItem = (
    <Tooltip title={tooltip} placement="right">
      <ListItemButton
        key={iconName}
        onClick={handler}
        className="SRC-whiteText"
        selected={isCurrentlySelectedItem}
      >
        <Badge badgeContent={badgeContent} color="secondary">
          {item}
        </Badge>
      </ListItemButton>
    </Tooltip>
  )

  if (to) {
    return (
      <li>
        <Link to={to} className="SRC-whiteText">
          {listItem}
        </Link>
      </li>
    )
  }
  return onClickGoToPlace ? (
    <li>
      <a
        onClick={onClickGoToPlace}
        rel="noopener noreferrer"
        className="SRC-whiteText"
      >
        {listItem}
      </a>
    </li>
  ) : (
    <li>{listItem}</li>
  )
}

/**
 * Displays the Synapse navigational drawer on the left side of the page.  Has links to various areas if logged in.
 */
export function SynapseNavDrawer({
  initIsOpen = false,
}: SynapseNavDrawerProps) {
  const navigate = useNavigate()
  const [isOpen, setIsOpen] = useState(initIsOpen)
  const [selectedItem, setSelectedItem] = useState<NavItem>()
  const [projectSearchText, setProjectSearchText] = useState<string>('')
  const [docSiteSearchText, setDocSiteSearchText] = useState<string>('')
  const [isShowingCreateProjectModal, setIsShowingCreateProjectModal] =
    useState<boolean>(false)

  const { clearSession } = useApplicationSessionContext()

  const { isAuthenticated } = useSynapseContext()

  const { data: currentUserBundle } = useGetCurrentUserBundle()

  // If the user is logged out, the UserBundle provides an "anonymous" user profile, so override that case with undefined
  const currentUserProfile =
    isAuthenticated && currentUserBundle
      ? currentUserBundle.userProfile
      : undefined

  const { data: downloadListStatistics } = useGetDownloadListStatistics({
    enabled: isAuthenticated,
  })

  const numberOfFilesInDownloadList = downloadListStatistics?.totalNumberOfFiles

  const { data: openSubmissionData } = useSearchAccessSubmissionsInfinite(
    {
      submissionState: SubmissionState.SUBMITTED,
      sort: [
        {
          field: SubmissionSortField.CREATED_ON,
          direction: Direction.DESC,
        },
      ],
    },
    {
      enabled: currentUserBundle?.isARReviewer,
    },
  )

  let countOfOpenSubmissionsForReview: number | string =
    openSubmissionData?.pages[0].results.length ?? 0
  if (openSubmissionData?.pages[0].nextPageToken) {
    countOfOpenSubmissionsForReview = `${countOfOpenSubmissionsForReview}+`
  }

  const { data: curationTasksAssignedToCurrentUser } =
    useGetCurationTasksInfinite(
      { assignedToMe: true },
      { enabled: isAuthenticated },
    )
  const hasCurationTasksAssignedToCurrentUser = Boolean(
    curationTasksAssignedToCurrentUser?.pages.some(
      page => page.bundlePage && page.bundlePage.length > 0,
    ),
  )

  const handleDrawerOpen = (navItem?: NavItem) => {
    setIsOpen(true)
    setSelectedItem(navItem)
  }

  const handleDrawerClose = () => {
    setIsOpen(false)
    setSelectedItem(undefined)
  }

  const onProjectSearch = (searchTerm: string) => {
    void navigate(
      `/SearchV2:default?query=${getProjectSearchToken(
        searchTerm.split(/[ ,]+/),
      )}`,
    )
  }

  const oneSageURL = useOneSageURL()
  const accountSettingsURL = useOneSageURL('/authenticated/myaccount')

  return (
    <>
      <div className="SynapseNavDrawer">
        <Drawer
          variant="permanent"
          className={`SynapseNavDrawerMenu ${isOpen ? 'tempDrawerOpen' : ''}`}
        >
          <div onClick={handleDrawerClose}>
            <Link
              className="synapseIcon"
              to="/Home:x"
              aria-label="Synapse Home"
            >
              <SynapseIconWhite />
            </Link>
          </div>
          <List>
            {isAuthenticated && currentUserProfile && (
              <>
                <NavDrawerListItem
                  tooltip="Projects"
                  iconName="dashboard"
                  onClickOpenNavMenu={NavItem.PROJECTS}
                  isCurrentlySelectedItem={selectedItem == NavItem.PROJECTS}
                  handleDrawerClose={handleDrawerClose}
                  handleDrawerOpen={handleDrawerOpen}
                />
                {hasCurationTasksAssignedToCurrentUser && (
                  <NavDrawerListItem
                    tooltip="Curator Dashboard"
                    iconName="tasks"
                    to="/CuratorDashboard:0"
                    isCurrentlySelectedItem={
                      selectedItem == NavItem.CURATOR_DASHBOARD
                    }
                    handleDrawerClose={handleDrawerClose}
                    handleDrawerOpen={handleDrawerOpen}
                  />
                )}
                <NavDrawerListItem
                  tooltip="Favorites"
                  iconName="favTwoTone"
                  to={`/Profile:${currentUserProfile.ownerId}/favorites`}
                  handleDrawerClose={handleDrawerClose}
                  handleDrawerOpen={handleDrawerOpen}
                />
                <NavDrawerListItem
                  tooltip="Teams"
                  iconName="peopleTwoTone"
                  to={`/Profile:${currentUserProfile.ownerId}/teams`}
                  handleDrawerClose={handleDrawerClose}
                  handleDrawerOpen={handleDrawerOpen}
                />
                <NavDrawerListItem
                  tooltip="Challenges"
                  iconName="challengesTwoTone"
                  to={`/Profile:${currentUserProfile.ownerId}/challenges`}
                  handleDrawerClose={handleDrawerClose}
                  handleDrawerOpen={handleDrawerOpen}
                />
                <NavDrawerListItem
                  tooltip="Download List"
                  iconName="download"
                  to="/DownloadCart:0"
                  badgeContent={numberOfFilesInDownloadList}
                  handleDrawerClose={handleDrawerClose}
                  handleDrawerOpen={handleDrawerOpen}
                />
                <NavDrawerListItem
                  tooltip="Trash Can"
                  iconName="delete"
                  to="/Trash:0"
                  handleDrawerClose={handleDrawerClose}
                  handleDrawerOpen={handleDrawerOpen}
                />
                {currentUserBundle?.isARReviewer && (
                  <NavDrawerListItem
                    tooltip="Data Access Management"
                    iconName="accessManagement"
                    to="/DataAccessManagement:default/Submissions"
                    badgeContent={countOfOpenSubmissionsForReview}
                    handleDrawerClose={handleDrawerClose}
                    handleDrawerOpen={handleDrawerOpen}
                  />
                )}
              </>
            )}
            <NavDrawerListItem
              tooltip="Search"
              iconName="search"
              to="/SearchV2:default"
              handleDrawerClose={handleDrawerClose}
              handleDrawerOpen={handleDrawerOpen}
            />
          </List>
          <div className="filler" />
          <List>
            {isAuthenticated && currentUserProfile && (
              <NavDrawerListItem
                tooltip="Your Account"
                onClickOpenNavMenu={NavItem.PROFILE}
                additionalChildren={
                  <UserCard
                    userProfile={currentUserProfile}
                    size="AVATAR"
                    avatarSize="SMALL"
                  />
                }
                isCurrentlySelectedItem={selectedItem == NavItem.PROFILE}
                handleDrawerClose={handleDrawerClose}
                handleDrawerOpen={handleDrawerOpen}
              />
            )}
            {!isAuthenticated && (
              <NavDrawerListItem
                tooltip="Sign in"
                iconName="login"
                onClickGoToPlace={() =>
                  storeRedirectURLForOneSageLoginAndGotoURL(
                    oneSageURL.toString(),
                  )
                }
                handleDrawerClose={handleDrawerClose}
                handleDrawerOpen={handleDrawerOpen}
              />
            )}
            <NavDrawerListItem
              tooltip="Help"
              iconName="helpOutlined"
              onClickOpenNavMenu={NavItem.HELP}
              isCurrentlySelectedItem={selectedItem == NavItem.HELP}
              handleDrawerClose={handleDrawerClose}
              handleDrawerOpen={handleDrawerOpen}
            />
          </List>
        </Drawer>
        <Drawer
          variant="temporary"
          open={isOpen}
          className={`SynapseNavContentDrawer`}
          onClose={handleDrawerClose}
        >
          <div className="synapseLogoNameContainer">
            <SynapseLogoName />
          </div>
          <div className="navContentContainer">
            {selectedItem == NavItem.PROJECTS && (
              <>
                <div className="header projectHeader">Projects</div>
                <Tooltip title="Create a New Project" placement="right">
                  <a
                    className="createProjectLink"
                    onClick={() => {
                      setIsShowingCreateProjectModal(true)
                      handleDrawerClose()
                    }}
                  >
                    <IconSvg icon="addCircleOutline" />
                  </a>
                </Tooltip>
                <TextField
                  type="search"
                  placeholder="Search All Projects"
                  value={projectSearchText}
                  onChange={event => {
                    setProjectSearchText(event.target.value)
                  }}
                  onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
                    if (event.key === 'Enter') {
                      if ((event.target as HTMLInputElement).value !== '') {
                        setProjectSearchText('')
                        handleDrawerClose()
                        onProjectSearch(
                          (event.target as HTMLInputElement).value,
                        )
                      }
                    }
                  }}
                  slotProps={{
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          <IconSvg icon="searchOutlined" />
                        </InputAdornment>
                      ),
                    },
                  }}
                />
                <div className="linkList" onClick={handleDrawerClose}>
                  <Link
                    className="SRC-whiteText"
                    to={`/Profile:${currentUserProfile?.ownerId}/projects/all`}
                  >
                    All
                  </Link>
                  <Link
                    className="SRC-whiteText"
                    to={`/Profile:${currentUserProfile?.ownerId}/projects/created_by_me`}
                  >
                    Created By Me
                  </Link>
                  <Link
                    className="SRC-whiteText"
                    to={`/Profile:${currentUserProfile?.ownerId}/projects/favorites`}
                  >
                    Favorite Projects
                  </Link>
                  <Link
                    className="SRC-whiteText"
                    to={`/Profile:${currentUserProfile?.ownerId}/projects/shared_directly_with_me`}
                  >
                    Shared With Me
                  </Link>
                  <Link
                    className="SRC-whiteText"
                    to={`/Profile:${currentUserProfile?.ownerId}/projects/all_my_team_projects`}
                  >
                    Team Projects
                  </Link>
                </div>
              </>
            )}
            {selectedItem == NavItem.PROFILE && (
              <>
                <div className="header">
                  Welcome Back,
                  <br />
                  {currentUserProfile?.userName}!
                </div>
                <div className="linkList" onClick={handleDrawerClose}>
                  <Link
                    className="SRC-whiteText"
                    to={`/Profile:${currentUserProfile?.ownerId}/profile`}
                  >
                    View Profile
                  </Link>
                  <a
                    className="SRC-whiteText"
                    href={accountSettingsURL.toString()}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Account Settings
                  </a>
                  <Link className="SRC-whiteText" to="/RequestHistory:default">
                    Access Requests
                  </Link>
                  <Link className="SRC-whiteText" to="/Following:0">
                    Following
                  </Link>
                  <a
                    className="SRC-whiteText"
                    onClick={() => {
                      void clearSession()
                    }}
                    rel="noopener noreferrer"
                  >
                    Sign Out
                  </a>
                </div>
              </>
            )}
            {selectedItem == NavItem.HELP && (
              <>
                <div className="header">Help</div>
                <TextField
                  type="search"
                  placeholder="Search Documentation"
                  value={docSiteSearchText}
                  onChange={event => {
                    setDocSiteSearchText(event.target.value)
                  }}
                  onKeyDown={event => {
                    if (event.key === 'Enter') {
                      if ((event.target as HTMLInputElement).value !== '') {
                        const searchParams = new URLSearchParams({
                          q: (event.target as HTMLInputElement).value,
                        })
                        window.open(
                          `https://docs.synapse.org/search?${searchParams.toString()}`,
                        )
                        setDocSiteSearchText('')
                        handleDrawerClose()
                      }
                    }
                  }}
                  slotProps={{
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          <IconSvg icon="searchOutlined" />
                        </InputAdornment>
                      ),
                    },
                  }}
                />

                <div className="linkList" onClick={handleDrawerClose}>
                  <a
                    className="SRC-whiteText"
                    href="https://help.synapse.org/docs/Getting-Started.2055471150.html"
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    Getting Started
                  </a>
                  <Link className="SRC-whiteText" to={PLANS_LINK}>
                    Plans
                  </Link>
                  <a
                    className="SRC-whiteText"
                    href="https://help.synapse.org/docs/"
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    Synapse Web Documentation
                  </a>
                  <a
                    className="SRC-whiteText"
                    href="https://python-docs.synapse.org/en/stable/"
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    Python Client Documentation
                  </a>
                  <a
                    className="SRC-whiteText"
                    href="https://r-docs.synapse.org/"
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    R Client Documentation
                  </a>
                  <a
                    className="SRC-whiteText"
                    href="https://blog.synapse.org/"
                    rel="noopener noreferrer"
                  >
                    Blog
                  </a>
                  <a
                    className="SRC-whiteText"
                    href="https://sagebionetworks.jira.com/servicedesk/customer/portals/"
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    Contact Us
                  </a>
                </div>
              </>
            )}
          </div>
        </Drawer>
      </div>
      <CreateProjectModal
        onClose={() => setIsShowingCreateProjectModal(false)}
        isShowingModal={isShowingCreateProjectModal}
      />
    </>
  )
}

export default SynapseNavDrawer
