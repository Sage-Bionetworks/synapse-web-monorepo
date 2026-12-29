import { MOCK_FILE_HANDLE_ID } from '@/mocks/mock_file_handle'
import {
  VerificationStateStateEnum,
  VerificationSubmission,
} from '@sage-bionetworks/synapse-client'
import {
  MOCK_USER_ID,
  MOCK_USER_ID_2,
  MOCK_USER_ID_3,
} from '../user/mock_user_profile'

const ACT_REVIEWER_ID = String(MOCK_USER_ID)

export const mockSubmittedVerificationSubmission: VerificationSubmission = {
  id: '101',
  createdOn: '2026-01-10T15:00:00.000Z',
  createdBy: String(MOCK_USER_ID_2),
  firstName: 'Another',
  lastName: 'User',
  emails: ['another.user@example.org'],
  notificationEmail: 'another.user@example.org',
  location: 'Seattle, WA',
  company: 'Example University',
  orcid: 'https://orcid.org/0000-0002-1825-0097',
  stateHistory: [
    {
      createdOn: '2026-01-10T15:00:00.000Z',
      createdBy: String(MOCK_USER_ID_2),
      state: VerificationStateStateEnum.SUBMITTED,
    },
  ],
  attachments: [
    { fileName: 'id_document.pdf', id: String(MOCK_FILE_HANDLE_ID) },
  ],
}

export const mockApprovedVerificationSubmission: VerificationSubmission = {
  id: '102',
  createdOn: '2025-11-02T09:30:00.000Z',
  createdBy: String(MOCK_USER_ID_3),
  firstName: 'Walter',
  lastName: 'White',
  emails: ['heisenberg@example.org'],
  notificationEmail: 'heisenberg@example.org',
  location: 'Albuquerque, NM',
  company: 'Gray Matter Technologies',
  stateHistory: [
    {
      createdOn: '2025-11-02T09:30:00.000Z',
      createdBy: String(MOCK_USER_ID_3),
      state: VerificationStateStateEnum.SUBMITTED,
    },
    {
      createdOn: '2025-11-03T10:00:00.000Z',
      createdBy: ACT_REVIEWER_ID,
      state: VerificationStateStateEnum.APPROVED,
      notes: 'ORCID and institution confirmed',
    },
  ],
  attachments: [],
}

export const mockRejectedVerificationSubmission: VerificationSubmission = {
  id: '103',
  createdOn: '2025-12-01T12:00:00.000Z',
  createdBy: String(MOCK_USER_ID_2),
  firstName: 'Another',
  lastName: 'User',
  emails: ['another.user@example.org'],
  notificationEmail: 'another.user@example.org',
  location: 'Seattle, WA',
  company: 'Example University',
  stateHistory: [
    {
      createdOn: '2025-12-01T12:00:00.000Z',
      createdBy: String(MOCK_USER_ID_2),
      state: VerificationStateStateEnum.SUBMITTED,
    },
    {
      createdOn: '2025-12-02T12:00:00.000Z',
      createdBy: ACT_REVIEWER_ID,
      state: VerificationStateStateEnum.REJECTED,
      reason: 'Please attach an identity attestation document.',
      notes: 'Missing attestation',
    },
  ],
  attachments: [],
}

export const mockSuspendedVerificationSubmission: VerificationSubmission = {
  id: '104',
  createdOn: '2024-06-01T08:00:00.000Z',
  createdBy: String(MOCK_USER_ID),
  firstName: 'My',
  lastName: 'User',
  emails: ['my.user@example.org'],
  notificationEmail: 'my.user@example.org',
  location: 'Portland, OR',
  company: 'Sage Bionetworks',
  stateHistory: [
    {
      createdOn: '2024-06-01T08:00:00.000Z',
      createdBy: String(MOCK_USER_ID),
      state: VerificationStateStateEnum.SUBMITTED,
    },
    {
      createdOn: '2024-06-02T08:00:00.000Z',
      createdBy: ACT_REVIEWER_ID,
      state: VerificationStateStateEnum.APPROVED,
    },
    {
      createdOn: '2025-06-02T08:00:00.000Z',
      createdBy: ACT_REVIEWER_ID,
      state: VerificationStateStateEnum.SUSPENDED,
      reason: 'Your profile information has changed.',
    },
  ],
  attachments: [],
}

/** One submission in each verification state, newest first */
export const mockVerificationSubmissions: VerificationSubmission[] = [
  mockSubmittedVerificationSubmission,
  mockRejectedVerificationSubmission,
  mockApprovedVerificationSubmission,
  mockSuspendedVerificationSubmission,
]
