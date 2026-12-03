import { useGetFeatureFlag } from '@/synapse-queries/featureflags/useGetFeatureFlag'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import { useGetCurrentUserBundle } from '@/synapse-queries/user/useUserBundle'
import DynamicFormOutlined from '@mui/icons-material/DynamicFormOutlined'
import { Box, Typography } from '@mui/material'
import { featureRoutes, useFeaturePath } from '@/utils/navigation/FeatureRoutes'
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

type DashboardAccess = 'act' | 'reviewer' | 'formTemplates'

/** Which of the dashboard's pages the current user may see. */
function useDashboardAccess() {
  const { data: userBundle, isLoading } = useGetCurrentUserBundle()
  const isFormTemplatesFeatureEnabled = useGetFeatureFlag(
    FeatureFlagEnum.ACT_DASHBOARD_FORM_TEMPLATES,
  )
  const act = Boolean(userBundle?.isACTMember)
  const access: Record<DashboardAccess, boolean> = {
    act,
    reviewer: act || Boolean(userBundle?.isARReviewer),
    formTemplates: act && isFormTemplatesFeatureEnabled,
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
  const toPath = useFeaturePath()

  if (isLoading) {
    return <SynapseSpinner size={50} />
  }

  return (
    <div className="ReviewerDashboard">
      <div className="Tabs" role="tablist">
        {access.act && (
          <LinkTab
            href={toPath('/AccessRequirements')}
            icon={<IconSvg icon="accessClosed" />}
          >
            Access Requirements
          </LinkTab>
        )}
        {access.act && (
          <LinkTab
            href={toPath('/EDucTemplates')}
            icon={<IconSvg icon="fileOutlined" />}
          >
            eDUC Templates
          </LinkTab>
        )}
        {access.formTemplates && (
          <LinkTab
            href={toPath(FORM_TEMPLATES_PATH)}
            icon={<DynamicFormOutlined />}
          >
            Form Templates
          </LinkTab>
        )}
        {access.reviewer && (
          <LinkTab
            href={toPath('/Submissions')}
            icon={<IconSvg icon="discussion" />}
          >
            Submissions
          </LinkTab>
        )}
        {access.reviewer && (
          <LinkTab
            href={toPath('/UserAccessHistory')}
            icon={<IconSvg icon="history" />}
          >
            User Access History
          </LinkTab>
        )}
      </div>
      <div className="TabContentContainer">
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
export const reviewerDashboardRoutes: RouteObject[] = featureRoutes([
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
          <RequireAccess access="formTemplates">
            <FormTemplateTable />
          </RequireAccess>
        ),
      },
      {
        path: NEW_FORM_TEMPLATE_ROUTE,
        element: (
          <RequireAccess access="formTemplates">
            <FormTemplateEditorRoute />
          </RequireAccess>
        ),
      },
      {
        path: FORM_TEMPLATE_ROUTE,
        element: (
          <RequireAccess access="formTemplates">
            <FormTemplateEditorRoute />
          </RequireAccess>
        ),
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
])

function SubmissionPageRouteRenderer() {
  const { id } = useParams<{ id: string }>()
  if (!id) {
    return <Navigate to="Submissions/" />
  }
  return <SubmissionPage submissionId={id} isReviewer={true} />
}
