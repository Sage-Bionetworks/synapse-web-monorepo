import { mockAccessRequirementSubjectHeader } from '@/mocks/accessRequirement/mockAccessRequirements'
import mockEntities from '@/mocks/entity'
import { mockUserBundle } from '@/mocks/user/mock_user_profile'
import { USER_BUNDLE } from '@/utils/APIConstants'
import { http, HttpResponse } from 'msw'
import { getEntityHandlers, getEntityHeadersHandler } from './entityHandlers'
import { getUserProfileHandlers } from './userProfileHandlers'

/** Makes the signed-in mock user (`MOCK_USER_ID`) an ACT member, or not */
export function getActMemberUserBundleHandler(
  backendOrigin: string,
  isACTMember = true,
) {
  return http.get(`${backendOrigin}${USER_BUNDLE}`, () =>
    HttpResponse.json({ ...mockUserBundle, isACTMember }),
  )
}

/**
 * Storybook handler groups for the governance stories: the signed-in mock user is an ACT member, or not, and the
 * mock access requirements' subject has a header. They replace the default `userProfile` and `entity` groups,
 * because the addon tries the default groups first, so an extra group could not override them.
 */
export function getActMemberStorybookHandlers(
  backendOrigin: string,
  isACTMember = true,
) {
  return {
    entity: [
      getEntityHeadersHandler(backendOrigin, [
        mockAccessRequirementSubjectHeader,
        ...mockEntities.flatMap(({ entityHeader }) =>
          entityHeader ? [entityHeader] : [],
        ),
      ]),
      ...getEntityHandlers(backendOrigin),
    ],
    userProfile: [
      getActMemberUserBundleHandler(backendOrigin, isACTMember),
      ...getUserProfileHandlers(backendOrigin),
    ],
  }
}
