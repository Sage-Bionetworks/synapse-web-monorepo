import { getTaskRunRoutes } from '@/features/entity/metadata-task/runs/taskRunRoutes'
import {
  TASK_RUN_QUEUE_PATH,
  TASK_RUN_QUEUE_ROUTE,
  TaskRunQueue,
} from '@/features/entity/metadata-task/runs/TaskRunQueue'
import { useGetFeatureFlag } from '@/synapse-queries/featureflags/useGetFeatureFlag'
import { useGetCurrentUserBundle } from '@/synapse-queries/user/useUserBundle'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import DynamicFormOutlined from '@mui/icons-material/DynamicFormOutlined'
import PendingActionsOutlined from '@mui/icons-material/PendingActionsOutlined'
import PrecisionManufacturingOutlined from '@mui/icons-material/PrecisionManufacturingOutlined'
import { Box, Link, Typography } from '@mui/material'
import { ReactNode } from 'react'
import { Navigate, NavLink, Outlet, RouteObject, useParams } from 'react-router'
import { SynapseErrorBoundary } from '../error/ErrorBanner'
import IconSvg from '../IconSvg/IconSvg'
import { SynapseSpinner } from '../LoadingScreen/LoadingScreen'
import OrientationBanner from '../OrientationBanner'
import { UserHistoryDashboard } from './AccessHistoryDashboard'
import { AccessRequirementDashboard } from './AccessRequirementDashboard'
import { DataAccessSubmissionDashboard } from './AccessSubmissionDashboard'
import { EDucTemplateTable } from './EDucTemplateTable'
import { FormTemplateEditorRoute } from './FormTemplateEditorRoute'
import {
  FORM_TEMPLATE_ROUTE,
  FORM_TEMPLATES_PATH,
  FORM_TEMPLATES_ROUTE,
  FormTemplateTable,
  NEW_FORM_TEMPLATE_ROUTE,
} from './FormTemplateTable'
import SubmissionPage from './SubmissionPage/SubmissionPage'
import { TaskExecutorEditorRoute } from './TaskExecutorEditor'
import { TaskExecutorExchangePolicyRoute } from './TaskExecutorExchangePolicy'
import {
  NEW_TASK_EXECUTOR_ROUTE,
  TASK_EXECUTOR_EXCHANGE_POLICY_ROUTE,
  TASK_EXECUTOR_ROUTE,
  TASK_EXECUTORS_PATH,
  TASK_EXECUTORS_ROUTE,
  TaskExecutorTable,
} from './TaskExecutorTable'

/**
 * The RAPID intake's governance gates, on Confluence, so a gate's status changes with no release. The
 * page is a draft in a personal space; this changes when it moves to the RAPID space.
 */
export const RAPID_GOVERNANCE_GATES_URL =
  'https://sagebionetworks.jira.com/wiki/spaces/~712020ec4d61f122c147c3b72c467af4beb2b8/pages/5008687499'
export const GOVERNANCE_GATES_LINK_LABEL = 'Governance gates'

function LinkTab(props: {
  href: string
  children: ReactNode
  icon: ReactNode
}) {
  const { href, children, icon } = props
  return (
    <NavLink className="Tab" role="tab" to={href}>
      <Box
        component="span"
        sx={{ display: 'inline-flex', paddingRight: '0.2rem' }}
      >
        {icon}
      </Box>
      <Typography variant="buttonLink">{children}</Typography>
    </NavLink>
  )
}

type DashboardAccess = 'act' | 'reviewer' | 'taskExecutors'

/** Which of the dashboard's pages the current user may see. */
function useDashboardAccess() {
  const { data: userBundle, isLoading } = useGetCurrentUserBundle()
  const showTaskExecutors = useGetFeatureFlag(
    FeatureFlagEnum.CURATION_TASK_EXECUTORS,
  )
  const act = Boolean(userBundle?.isACTMember)
  const access: Record<DashboardAccess, boolean> = {
    act,
    reviewer: act || Boolean(userBundle?.isARReviewer),
    taskExecutors: act && showTaskExecutors,
  }
  return { isLoading, access }
}

/** Shows a dashboard page only to users with the given access. */
function RequireAccess(props: {
  access: DashboardAccess
  children: ReactNode
}) {
  const { access } = useDashboardAccess()
  return access[props.access] ? props.children : null
}

function ReviewerDashboardLayout() {
  const { isLoading, access } = useDashboardAccess()

  if (isLoading) {
    return <SynapseSpinner size={50} />
  }

  return (
    <div className="ReviewerDashboard">
      <div className="Tabs" role="tablist">
        {access.act && (
          <LinkTab
            href="/AccessRequirements"
            icon={<IconSvg icon="accessClosed" />}
          >
            Access Requirements
          </LinkTab>
        )}
        {access.act && (
          <LinkTab href="/EDucTemplates" icon={<IconSvg icon="fileOutlined" />}>
            eDUC Templates
          </LinkTab>
        )}
        {access.act && (
          <LinkTab href={FORM_TEMPLATES_PATH} icon={<DynamicFormOutlined />}>
            Form Templates
          </LinkTab>
        )}
        {access.taskExecutors && (
          <LinkTab
            href={TASK_EXECUTORS_PATH}
            icon={<PrecisionManufacturingOutlined />}
          >
            Task Executors
          </LinkTab>
        )}
        {access.taskExecutors && (
          <LinkTab href={TASK_RUN_QUEUE_PATH} icon={<PendingActionsOutlined />}>
            Task Runs
          </LinkTab>
        )}
        {access.reviewer && (
          <LinkTab href="/Submissions" icon={<IconSvg icon="discussion" />}>
            Submissions
          </LinkTab>
        )}
        {access.reviewer && (
          <LinkTab href="/UserAccessHistory" icon={<IconSvg icon="history" />}>
            User Access History
          </LinkTab>
        )}
      </div>
      <div className="TabContentContainer">
        {access.taskExecutors && (
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
            <Link
              href={RAPID_GOVERNANCE_GATES_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              {GOVERNANCE_GATES_LINK_LABEL}
            </Link>
          </Box>
        )}
        <SynapseErrorBoundary>
          <Outlet />
        </SynapseErrorBoundary>
      </div>
    </div>
  )
}

function SubmissionsPage() {
  const { access } = useDashboardAccess()
  return (
    <>
      {!access.act && (
        <OrientationBanner
          name="DataAccessManagement"
          title="Getting Started With Data Access Management"
          text="When someone requests access to data, that request will show up here. Clicking on the Request ID will take you to a page where you can review the request."
          sx={{
            margin: '-20px -30px 20px -30px',
            width: 'auto',
          }}
        />
      )}
      <DataAccessSubmissionDashboard />
    </>
  )
}

/** The Data Access Management dashboard's routes. SWC mounts them at `/DataAccessManagement:default`. */
export const reviewerDashboardRoutes: RouteObject[] = [
  {
    element: <ReviewerDashboardLayout />,
    children: [
      { index: true },
      {
        path: 'AccessRequirements',
        element: (
          <RequireAccess access="act">
            <AccessRequirementDashboard />
          </RequireAccess>
        ),
      },
      {
        path: 'EDucTemplates',
        element: (
          <RequireAccess access="act">
            <EDucTemplateTable />
          </RequireAccess>
        ),
      },
      {
        path: FORM_TEMPLATES_ROUTE,
        element: (
          <RequireAccess access="act">
            <FormTemplateTable />
          </RequireAccess>
        ),
      },
      {
        path: NEW_FORM_TEMPLATE_ROUTE,
        element: (
          <RequireAccess access="act">
            <FormTemplateEditorRoute />
          </RequireAccess>
        ),
      },
      {
        path: FORM_TEMPLATE_ROUTE,
        element: (
          <RequireAccess access="act">
            <FormTemplateEditorRoute />
          </RequireAccess>
        ),
      },
      {
        path: TASK_EXECUTORS_ROUTE,
        element: (
          <RequireAccess access="taskExecutors">
            <TaskExecutorTable />
          </RequireAccess>
        ),
      },
      {
        path: NEW_TASK_EXECUTOR_ROUTE,
        element: (
          <RequireAccess access="taskExecutors">
            <TaskExecutorEditorRoute />
          </RequireAccess>
        ),
      },
      {
        path: TASK_EXECUTOR_ROUTE,
        element: (
          <RequireAccess access="taskExecutors">
            <TaskExecutorEditorRoute />
          </RequireAccess>
        ),
      },
      {
        path: TASK_EXECUTOR_EXCHANGE_POLICY_ROUTE,
        element: (
          <RequireAccess access="taskExecutors">
            <TaskExecutorExchangePolicyRoute />
          </RequireAccess>
        ),
      },
      {
        path: TASK_RUN_QUEUE_ROUTE,
        element: (
          <RequireAccess access="taskExecutors">
            <TaskRunQueue />
          </RequireAccess>
        ),
      },
      {
        element: (
          <RequireAccess access="taskExecutors">
            <Outlet />
          </RequireAccess>
        ),
        children: getTaskRunRoutes(TASK_RUN_QUEUE_PATH),
      },
      {
        path: 'Submissions',
        element: (
          <RequireAccess access="reviewer">
            <SubmissionsPage />
          </RequireAccess>
        ),
      },
      {
        path: 'Submissions/:id',
        element: (
          <RequireAccess access="reviewer">
            <SubmissionPageRouteRenderer />
          </RequireAccess>
        ),
      },
      {
        path: 'UserAccessHistory',
        element: <UserHistoryDashboard />,
      },
    ],
  },
]

function SubmissionPageRouteRenderer() {
  const { id } = useParams<{ id: string }>()
  if (!id) {
    return <Navigate to="Submissions/" />
  }
  return <SubmissionPage submissionId={id} isReviewer={true} />
}
