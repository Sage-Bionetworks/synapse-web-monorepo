import { IdentityProviderName } from '@sage-bionetworks/synapse-client'

// http://rest-docs.synapse.org/rest/org/sagebionetworks/repo/model/download/ActionRequiredCount.html

export type Action =
  | RequestDownload
  | MeetAccessRequirement
  | EnableTwoFa
  | AuthenticateWithIdentityProvider
  | DownloadViaDelegatedClient

export type ActionRequiredCount = {
  action: Action // An action that the user must take in order to download a file.
  count: number // The number of files that require this action.
}

//https://rest-docs.synapse.org/rest/org/sagebionetworks/repo/model/download/ActionRequiredList.html
export type ActionRequiredList = {
  actions: Action[]
}

// http://rest-docs.synapse.org/rest/org/sagebionetworks/repo/model/download/RequestDownload.html
// In order to download a one or more files, the user will need to be granted the 'DOWNLOAD' permission.
export type RequestDownload = {
  concreteType: 'org.sagebionetworks.repo.model.download.RequestDownload'
  benefactorId: number // The benefactor is the ID of the Entity with the ACL that controls access to one or more files.
}

// http://rest-docs.synapse.org/rest/org/sagebionetworks/repo/model/download/MeetAccessRequirement.html
// In order to download a file the user will need to meet an access requirement associated with the file.
export type MeetAccessRequirement = {
  concreteType: 'org.sagebionetworks.repo.model.download.MeetAccessRequirement'
  accessRequirementId: number // The ID of the access requirement that the user needs to meet in order to download a file.
}

export type EnableTwoFa = {
  concreteType: 'org.sagebionetworks.repo.model.download.EnableTwoFa'
  /* The ID of the first access requirement that requires two-factor authentication. */
  accessRequirementId: number
}

// https://rest-docs.synapse.org/rest/org/sagebionetworks/repo/model/download/AuthenticateWithIdentityProvider.html
// In order to download a file the user will need to authenticate through one of the identity providers that an access requirement accepts.
export type AuthenticateWithIdentityProvider = {
  concreteType: 'org.sagebionetworks.repo.model.download.AuthenticateWithIdentityProvider'
  /* The ID of the first access requirement that does not accept the identity provider the user authenticated through. */
  accessRequirementId: number
  /* The identity providers that the access requirement accepts. The user must authenticate through one of them. */
  identityProviders?: IdentityProviderName[]
}

// In order to download a file the user will need to download it through one of the OAuth clients that an access requirement delegates to.
export type DownloadViaDelegatedClient = {
  concreteType: 'org.sagebionetworks.repo.model.download.DownloadViaDelegatedClient'
  /* The ID of the first access requirement whose data may be downloaded only through one of its delegated clients. */
  accessRequirementId: number
  /* The IDs of the OAuth clients through which the access requirement's data may be downloaded. */
  delegatedClientIds?: string[]
}
