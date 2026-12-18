import {
  Activity,
  instanceOfUsedEntity,
  Reference,
  Used,
  UsedEntityConcreteTypeEnum,
  UsedURLConcreteTypeEnum,
} from '@sage-bionetworks/synapse-client'
import uniqBy from 'lodash-es/uniqBy'

const USED_ENTITY =
  UsedEntityConcreteTypeEnum.org_sagebionetworks_repo_model_provenance_UsedEntity
const USED_URL =
  UsedURLConcreteTypeEnum.org_sagebionetworks_repo_model_provenance_UsedURL

/** A reference listed in the editor; whether it was executed is the list it is in. */
export type ProvenanceEntry =
  | { type: 'entity'; reference: Reference }
  | { type: 'url'; name: string; url: string }

export type ProvenanceEntries = {
  used: ProvenanceEntry[]
  executed: ProvenanceEntry[]
}

/** A URL entry; a blank name is replaced by the URL, which is what is saved. */
export function createUrlEntry(name: string, url: string): ProvenanceEntry {
  return { type: 'url', name: name.trim() === '' ? url : name, url }
}

function toEntry(used: Used): ProvenanceEntry {
  if (instanceOfUsedEntity(used)) {
    return { type: 'entity', reference: used.reference ?? {} }
  }
  return createUrlEntry(used.name ?? '', used.url ?? '')
}

/** Splits an activity's references into the ones used and the ones executed. */
export function getProvenanceEntries(
  activity: Activity | null,
): ProvenanceEntries {
  const all = Array.from(activity?.used ?? [])
  return {
    used: all.filter(used => !used.wasExecuted).map(toEntry),
    executed: all.filter(used => used.wasExecuted).map(toEntry),
  }
}

function toUsed(entry: ProvenanceEntry, wasExecuted: boolean): Used {
  if (entry.type === 'entity') {
    return {
      concreteType: USED_ENTITY,
      wasExecuted,
      reference: {
        targetId: entry.reference.targetId,
        targetVersionNumber: entry.reference.targetVersionNumber,
      },
    }
  }
  return {
    concreteType: USED_URL,
    wasExecuted,
    name: entry.name,
    url: entry.url,
  }
}

/** An activity's `used` set from the used and executed lists; identical references are kept once. */
export function getActivityUsed({
  used,
  executed,
}: ProvenanceEntries): Set<Used> {
  const all = [
    ...used.map(entry => toUsed(entry, false)),
    ...executed.map(entry => toUsed(entry, true)),
  ]
  return new Set(uniqBy(all, used => JSON.stringify(used)))
}
