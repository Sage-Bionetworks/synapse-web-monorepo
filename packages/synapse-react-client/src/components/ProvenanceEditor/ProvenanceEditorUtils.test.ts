import { Activity, Used } from '@sage-bionetworks/synapse-client'
import { describe, expect, it } from 'vitest'
import {
  createUrlEntry,
  getActivityUsed,
  getProvenanceEntries,
  ProvenanceEntries,
} from './ProvenanceEditorUtils'

const USED_ENTITY = 'org.sagebionetworks.repo.model.provenance.UsedEntity'
const USED_URL = 'org.sagebionetworks.repo.model.provenance.UsedURL'

describe('ProvenanceEditorUtils', () => {
  it('splits an activity into used and executed entries', () => {
    const activity: Activity = {
      used: new Set<Used>([
        {
          concreteType: USED_ENTITY,
          wasExecuted: false,
          reference: { targetId: 'syn1', targetVersionNumber: 2 },
        },
        { concreteType: USED_URL, url: 'https://a.org', name: '' },
        {
          concreteType: USED_URL,
          wasExecuted: true,
          url: 'https://b.org',
          name: 'b',
        },
        {
          concreteType: USED_ENTITY,
          wasExecuted: true,
          reference: { targetId: 'syn2' },
        },
      ]),
    }
    expect(getProvenanceEntries(activity)).toEqual({
      used: [
        {
          type: 'entity',
          reference: { targetId: 'syn1', targetVersionNumber: 2 },
        },
        // A blank name shows, and is saved as, the URL
        { type: 'url', name: 'https://a.org', url: 'https://a.org' },
      ],
      executed: [
        { type: 'url', name: 'b', url: 'https://b.org' },
        { type: 'entity', reference: { targetId: 'syn2' } },
      ],
    })
  })

  it('has no entries without an activity', () => {
    expect(getProvenanceEntries(null)).toEqual({ used: [], executed: [] })
  })

  it('marks executed entries and keeps identical references once', () => {
    const entries: ProvenanceEntries = {
      used: [
        { type: 'entity', reference: { targetId: 'syn1' } },
        { type: 'entity', reference: { targetId: 'syn1' } },
        createUrlEntry('  ', 'https://a.org'),
      ],
      executed: [
        { type: 'entity', reference: { targetId: 'syn1' } },
        createUrlEntry('script', 'https://b.org'),
      ],
    }
    expect(Array.from(getActivityUsed(entries))).toEqual([
      {
        concreteType: USED_ENTITY,
        wasExecuted: false,
        reference: { targetId: 'syn1', targetVersionNumber: undefined },
      },
      {
        concreteType: USED_URL,
        wasExecuted: false,
        name: 'https://a.org',
        url: 'https://a.org',
      },
      {
        concreteType: USED_ENTITY,
        wasExecuted: true,
        reference: { targetId: 'syn1', targetVersionNumber: undefined },
      },
      {
        concreteType: USED_URL,
        wasExecuted: true,
        name: 'script',
        url: 'https://b.org',
      },
    ])
  })
})
