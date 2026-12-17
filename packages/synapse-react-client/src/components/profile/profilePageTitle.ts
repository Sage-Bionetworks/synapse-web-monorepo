import type { ProfileArea } from '@/utils/places/ProfilePlaceToken'

/** The names a user's title is made from */
export type UserNames = {
  firstName?: string
  lastName?: string
  userName?: string
}

/** `<first> <last> (<username>)`, as SynapseWebClient named a user in page titles and to crawlers */
export function getUserDisplayName({
  firstName,
  lastName,
  userName,
}: UserNames): string {
  return [firstName, lastName, `(${userName})`].filter(Boolean).join(' ')
}

/** The document title of a user's profile page: the user's name on its Profile tab, else `<username> - <tab>` */
export function getProfilePageTitle(user: UserNames, area: ProfileArea) {
  return area === 'profile'
    ? getUserDisplayName(user)
    : `${user.userName ?? ''} - ${area}`
}
