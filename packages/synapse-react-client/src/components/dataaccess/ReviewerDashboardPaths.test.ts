import {
  getDataAccessManagementSubmissionPath,
  getDataAccessManagementSubmissionsPath,
} from './ReviewerDashboardPaths'

describe('reviewer dashboard paths', () => {
  it('builds the path of one submission', () => {
    expect(getDataAccessManagementSubmissionPath('7')).toBe(
      '/DataAccessManagement:default/Submissions/7',
    )
  })

  it('builds the unfiltered submissions list', () => {
    expect(getDataAccessManagementSubmissionsPath()).toBe(
      '/DataAccessManagement:default/Submissions',
    )
  })

  it('builds the submissions list of one access requirement', () => {
    expect(getDataAccessManagementSubmissionsPath('5')).toBe(
      '/DataAccessManagement:default/Submissions?accessRequirementId=5',
    )
  })
})
