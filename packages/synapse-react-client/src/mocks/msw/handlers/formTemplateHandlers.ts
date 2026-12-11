import {
  FormTemplate,
  FormTemplateSearchRequest,
  FormTemplateSearchResponse,
  ListFormTemplateVersionsResponse,
} from '@sage-bionetworks/synapse-client'
import { http, HttpResponse } from 'msw'
import { mockFormTemplates } from '../../accessRequirement/mockFormTemplates'
import BasicMockedCrudService from '../util/BasicMockedCrudService'

const FORM_TEMPLATE_BASE = '/repo/v1/accessRequirement/formTemplate'

export const getFormTemplateSearchUrl = (backendOrigin: string) =>
  `${backendOrigin}${FORM_TEMPLATE_BASE}/search`

export function getFormTemplateService(
  initialData: FormTemplate[] = mockFormTemplates,
) {
  return new BasicMockedCrudService<FormTemplate, 'id'>({
    initialData,
    idField: 'id',
    autoGenerateId: true,
  })
}

export const getFormTemplateHandlers = (
  backendOrigin: string,
  service = getFormTemplateService(),
) => [
  // Create a new form template
  http.post(`${backendOrigin}${FORM_TEMPLATE_BASE}`, async ({ request }) => {
    const body = (await request.json()) as FormTemplate
    const created = service.create({
      ...body,
      etag: crypto.randomUUID(),
      versionNumber: 1,
      deprecated: body.deprecated ?? false,
    })
    return HttpResponse.json(created, { status: 201 })
  }),

  // Search form templates
  http.post(getFormTemplateSearchUrl(backendOrigin), async ({ request }) => {
    const body = (await request.json()) as FormTemplateSearchRequest
    let results = service.getAll()

    if (body.name) {
      const searchLower = body.name.toLowerCase()
      results = results.filter(t => t.name.toLowerCase().includes(searchLower))
    }

    if (!body.includeDeprecated) {
      results = results.filter(t => !t.deprecated)
    }

    const response: FormTemplateSearchResponse = {
      results,
      nextPageToken: undefined,
    }
    return HttpResponse.json(response)
  }),
  // Update a form template by id (creates a new version)
  http.post(
    `${backendOrigin}${FORM_TEMPLATE_BASE}/:id`,
    async ({ request, params }) => {
      const body = (await request.json()) as FormTemplate
      const current = service.getOneById(params.id as string)
      if (!current) {
        return HttpResponse.json(
          {
            concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
            reason: `FormTemplate not found: ${params.id}`,
          },
          { status: 404 },
        )
      }
      // Like the server, reject an update derived from a version other than the current one.
      if (body.etag !== current.etag) {
        return HttpResponse.json(
          {
            concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
            reason: `FormTemplate ${params.id} was updated since you last fetched it, retrieve it again and reapply the update.`,
          },
          { status: 412 },
        )
      }
      const updated = service.update(params.id as string, {
        ...body,
        etag: crypto.randomUUID(),
        versionNumber: (current.versionNumber ?? 0) + 1,
      })
      return HttpResponse.json(updated)
    },
  ),

  // Get a form template by id (latest version)
  http.get(`${backendOrigin}${FORM_TEMPLATE_BASE}/:id`, ({ params }) => {
    const template = service.getOneById(params.id as string)
    if (!template) {
      return HttpResponse.json(
        {
          concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
          reason: `FormTemplate not found: ${params.id}`,
        },
        { status: 404 },
      )
    }
    return HttpResponse.json(template)
  }),

  // List the versions of a form template, newest first
  http.post(
    `${backendOrigin}${FORM_TEMPLATE_BASE}/:id/version/list`,
    ({ params }) => {
      const template = service.getOneById(params.id as string)
      if (!template) {
        return HttpResponse.json(
          {
            concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
            reason: `FormTemplate not found: ${params.id}`,
          },
          { status: 404 },
        )
      }
      const latestVersionNumber = template.versionNumber ?? 1
      const response: ListFormTemplateVersionsResponse = {
        results: Array.from({ length: latestVersionNumber }, (_, index) => ({
          templateId: template.id,
          versionNumber: latestVersionNumber - index,
          deprecated: index === 0 ? (template.deprecated ?? false) : false,
        })),
      }
      return HttpResponse.json(response)
    },
  ),

  // Get a specific version of a form template
  http.get(
    `${backendOrigin}${FORM_TEMPLATE_BASE}/:id/version/:versionNumber`,
    ({ params }) => {
      const template = service.getOneById(params.id as string)
      if (!template) {
        return HttpResponse.json(
          {
            concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
            reason: `FormTemplate not found: ${params.id}`,
          },
          { status: 404 },
        )
      }
      return HttpResponse.json(template)
    },
  ),
]

/**
 * Mocks GET /accessRequirement/formTemplate/{id}/version/{versionNumber}, serving each given
 * version by its own version number.
 */
export const getFormTemplateVersionHandlers = (
  backendOrigin: string,
  versions: FormTemplate[],
) => [
  http.get(
    `${backendOrigin}${FORM_TEMPLATE_BASE}/:id/version/:versionNumber`,
    ({ params }) => {
      const template = versions.find(
        t =>
          t.id === params.id &&
          String(t.versionNumber) === params.versionNumber,
      )
      if (!template) {
        return HttpResponse.json(
          {
            concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
            reason: `FormTemplate version not found: ${String(params.id)} v${String(params.versionNumber)}`,
          },
          { status: 404 },
        )
      }
      return HttpResponse.json(template)
    },
  ),
]
