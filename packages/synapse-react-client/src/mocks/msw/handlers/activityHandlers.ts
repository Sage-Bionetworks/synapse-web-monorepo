import { ENTITY_ID, REPO } from '@/utils/APIConstants'
import { Activity } from '@sage-bionetworks/synapse-types'
import { http, HttpResponse } from 'msw'
import { MOCK_FILE_ENTITY_ID } from '../../entity/mockFileEntity'
import { mockActivity } from '../../provenance/mockActivity'
import { SynapseApiResponse } from '../handlers'

function notFound(reason: string) {
  const response: SynapseApiResponse<Activity> = {
    concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
    reason,
  }
  return HttpResponse.json(response, { status: 404 })
}

/**
 * Provenance activities, kept in `activitiesByEntityId` (the entity they generated) as requests
 * create, link and update them. Every version of an entity shares its entry.
 */
export function getActivityHandlers(
  backendOrigin: string,
  activitiesByEntityId: Map<string, Activity> = new Map([
    [MOCK_FILE_ENTITY_ID, mockActivity],
  ]),
) {
  const unlinkedActivities = new Map<string, Activity>()
  let nextActivityId = 1

  function getActivityForEntity(entityId: string) {
    const activity = activitiesByEntityId.get(entityId)
    return activity
      ? HttpResponse.json(activity, { status: 200 })
      : notFound(`No activity generated ${entityId}`)
  }

  return [
    http.get(
      `${backendOrigin}${ENTITY_ID(':entityId')}/generatedBy`,
      ({ params }) => getActivityForEntity(params.entityId as string),
    ),
    http.get(
      `${backendOrigin}${ENTITY_ID(':entityId')}/version/:version/generatedBy`,
      ({ params }) => getActivityForEntity(params.entityId as string),
    ),
    http.put(
      `${backendOrigin}${ENTITY_ID(':entityId')}/generatedBy`,
      ({ params, request }) => {
        const activityId = new URL(request.url).searchParams.get('generatedBy')
        const activity = activityId
          ? unlinkedActivities.get(activityId)
          : undefined
        if (!activityId || !activity) {
          return notFound(`No activity ${activityId}`)
        }
        unlinkedActivities.delete(activityId)
        activitiesByEntityId.set(params.entityId as string, activity)
        return HttpResponse.json(activity, { status: 200 })
      },
    ),
    http.post(`${backendOrigin}${REPO}/activity`, async ({ request }) => {
      const id = `mock-activity-${nextActivityId++}`
      const activity: Activity = {
        ...((await request.json()) as Activity),
        id,
      }
      unlinkedActivities.set(id, activity)
      return HttpResponse.json(activity, { status: 201 })
    }),
    http.put(
      `${backendOrigin}${REPO}/activity/:activityId`,
      async ({ params, request }) => {
        const activity = (await request.json()) as Activity
        const activityId = params.activityId as string
        if (unlinkedActivities.has(activityId)) {
          unlinkedActivities.set(activityId, activity)
          return HttpResponse.json(activity, { status: 200 })
        }
        const entry = Array.from(activitiesByEntityId.entries()).find(
          ([, stored]) => stored.id === activityId,
        )
        if (!entry) {
          return notFound(`No activity ${activityId}`)
        }
        activitiesByEntityId.set(entry[0], activity)
        return HttpResponse.json(activity, { status: 200 })
      },
    ),
  ]
}
