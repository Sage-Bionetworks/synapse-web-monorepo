import { mockGenomicsTemplate } from '@/mocks/accessRequirement/mockFormTemplates'
import { getGenomicsDataSharingHandlers } from '@/mocks/accessRequirement/mockGenomicsDataSharing'
import { server } from '@/mocks/msw/server'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import { SCHEMA_VALIDATION_START } from '@/utils/APIConstants'
import { BackendDestinationEnum, getEndpoint } from '@/utils/functions'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import {
  DataAccessRequestType,
  FormTemplateReference,
} from '@sage-bionetworks/synapse-client'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import {
  fetchGeneratedRequestForm,
  useGeneratedRequestForm,
} from './useGeneratedRequestForm'

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

const formTemplateRef: FormTemplateReference = {
  templateId: mockGenomicsTemplate.id!,
  templateVersionNumber: mockGenomicsTemplate.versionNumber!,
}

function renderForm(ref: FormTemplateReference | undefined) {
  const { wrapperFn, queryClient } = createWrapperAndQueryClient()
  const { result } = renderHook(
    () => useGeneratedRequestForm(ref, DataAccessRequestType.REQUEST),
    { wrapper: wrapperFn },
  )
  return { result, queryClient }
}

describe('useGeneratedRequestForm', () => {
  beforeEach(() => {
    server.use(...getGenomicsDataSharingHandlers(REPO_ENDPOINT))
  })

  it('is idle while the form template is not known', () => {
    const { result } = renderForm(undefined)
    expect(result.current).toEqual({
      form: undefined,
      isLoading: false,
      error: null,
    })
  })

  it("carries the server's validation schema, without its $id", async () => {
    const { result } = renderForm(formTemplateRef)

    await waitFor(() => expect(result.current.form).toBeDefined())
    const { validationSchema } = result.current.form!
    expect(validationSchema.$id).toBeUndefined()
    // The validation schema resolves the base schema into its definitions
    expect(validationSchema.definitions).toBeDefined()
    expect(validationSchema.properties).toHaveProperty('sharesDataExternally')
  })

  it('reports an error, and no form, when the validation schema cannot be fetched', async () => {
    server.use(
      http.post(`${REPO_ENDPOINT}${SCHEMA_VALIDATION_START}`, () =>
        HttpResponse.json(
          { reason: 'The validation schema is unavailable' },
          { status: 400 },
        ),
      ),
    )
    const { result } = renderForm(formTemplateRef)

    await waitFor(() => expect(result.current.error).not.toBeNull())
    expect(result.current.error?.reason).toBe(
      'The validation schema is unavailable',
    )
    expect(result.current.form).toBeUndefined()
  })
})

describe('fetchGeneratedRequestForm', () => {
  beforeEach(() => {
    server.use(...getGenomicsDataSharingHandlers(REPO_ENDPOINT))
  })

  it("builds the hook's form from the queries the hook already cached", async () => {
    const { result, queryClient } = renderForm(formTemplateRef)
    await waitFor(() => expect(result.current.form).toBeDefined())
    // Any request from here on fails, so the form can only come from the cache
    server.use(
      http.all('*', () =>
        HttpResponse.json({ reason: 'Unexpected request' }, { status: 500 }),
      ),
    )

    const form = await fetchGeneratedRequestForm(
      {
        queryClient,
        keyFactory: MOCK_CONTEXT_VALUE.keyFactory,
        synapseClient: MOCK_CONTEXT_VALUE.synapseClient,
      },
      formTemplateRef,
      DataAccessRequestType.REQUEST,
    )

    expect(form).toEqual(result.current.form)
  })
})
