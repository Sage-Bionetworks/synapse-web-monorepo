import { mockManagedACTAccessRequirement } from '@/mocks/accessRequirement/mockAccessRequirements'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { FILE_HANDLE_BATCH } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { DAY_IN_MS } from '@/utils/SynapseConstants'
import { ManagedACTAccessRequirement } from '@sage-bionetworks/synapse-client'
import { BatchFileRequest } from '@sage-bionetworks/synapse-types'
import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import ManagedAccessRequirementSummary, {
  CERTIFIED_REQUIRED_TEXT,
  DUC_REQUIRED_TEXT,
  EXPIRATION_PERIOD_LABEL,
  IDU_PUBLIC_TEXT,
  IDU_REQUIRED_TEXT,
  IRB_REQUIRED_TEXT,
  OTHER_DOCUMENTS_REQUIRED_TEXT,
  VALIDATED_PROFILE_REQUIRED_TEXT,
} from './ManagedAccessRequirementSummary'

const NOTHING_REQUIRED = {
  ...mockManagedACTAccessRequirement,
  isCertifiedUserRequired: false,
  isValidatedProfileRequired: false,
  isDUCRequired: false,
  ducTemplateFileHandleId: undefined,
  isIRBApprovalRequired: false,
  areOtherAttachmentsRequired: false,
  expirationPeriod: 0,
  isIDURequired: false,
  isIDUPublic: false,
} as unknown as ManagedACTAccessRequirement

const FLAG_BY_TEXT: Record<string, keyof ManagedACTAccessRequirement> = {
  [CERTIFIED_REQUIRED_TEXT]: 'isCertifiedUserRequired',
  [VALIDATED_PROFILE_REQUIRED_TEXT]: 'isValidatedProfileRequired',
  [DUC_REQUIRED_TEXT]: 'isDUCRequired',
  [IRB_REQUIRED_TEXT]: 'isIRBApprovalRequired',
  [OTHER_DOCUMENTS_REQUIRED_TEXT]: 'areOtherAttachmentsRequired',
  [IDU_REQUIRED_TEXT]: 'isIDURequired',
  [IDU_PUBLIC_TEXT]: 'isIDUPublic',
}

function renderSummary(accessRequirement: ManagedACTAccessRequirement) {
  render(
    <ManagedAccessRequirementSummary accessRequirement={accessRequirement} />,
    { wrapper: createWrapper() },
  )
}

describe('ManagedAccessRequirementSummary', () => {
  it.each(Object.entries(FLAG_BY_TEXT))(
    'checks "%s" only when the requirement sets %s',
    (text, flag) => {
      renderSummary({ ...NOTHING_REQUIRED, [flag]: true })
      for (const [otherText] of Object.entries(FLAG_BY_TEXT)) {
        const checkbox = screen.getByRole('checkbox', { name: otherText })
        expect(checkbox).toBeDisabled()
        if (otherText === text) {
          expect(checkbox).toBeChecked()
        } else {
          expect(checkbox).not.toBeChecked()
        }
      }
    },
  )

  it('shows the expiration period in days', () => {
    renderSummary({ ...NOTHING_REQUIRED, expirationPeriod: 30 * DAY_IN_MS })
    expect(
      screen.getByText(`${EXPIRATION_PERIOD_LABEL}: 30`),
    ).toBeInTheDocument()
  })

  it('links the DUC template for this requirement', async () => {
    const ducFileName = 'duc-template.docx'
    const ducTemplateFileHandleId = '9876'
    let requestBody: BatchFileRequest | undefined
    server.use(
      http.post(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${FILE_HANDLE_BATCH}`,
        async ({ request }) => {
          requestBody = (await request.json()) as BatchFileRequest
          return HttpResponse.json(
            {
              requestedFiles: [
                {
                  fileHandleId: ducTemplateFileHandleId,
                  fileHandle: {
                    id: ducTemplateFileHandleId,
                    fileName: ducFileName,
                  },
                },
              ],
            },
            { status: 201 },
          )
        },
      ),
    )
    renderSummary({ ...NOTHING_REQUIRED, ducTemplateFileHandleId })
    expect(
      await screen.findByRole('button', { name: ducFileName }),
    ).toBeInTheDocument()
    expect(requestBody?.requestedFiles).toEqual([
      {
        fileHandleId: ducTemplateFileHandleId,
        associateObjectType: 'AccessRequirementAttachment',
        associateObjectId: String(NOTHING_REQUIRED.id),
      },
    ])
  })

  it('has no DUC template link without a template', () => {
    renderSummary(NOTHING_REQUIRED)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
