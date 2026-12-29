import { getProvenanceWidgetRefs } from './MarkdownProvenanceGraph'

describe('getProvenanceWidgetRefs', () => {
  it('reads the entities and versions in entityList', () => {
    expect(
      getProvenanceWidgetRefs({ entityList: 'syn1/version/2,syn3' }),
    ).toEqual([
      { targetId: 'syn1', targetVersionNumber: 2 },
      { targetId: 'syn3', targetVersionNumber: undefined },
    ])
  })

  it('reads the entity of the original entityId parameter', () => {
    expect(getProvenanceWidgetRefs({ entityId: 'syn4/version/1' })).toEqual([
      { targetId: 'syn4', targetVersionNumber: 1 },
    ])
  })

  it('reads both entityList and entityId when both are given', () => {
    expect(
      getProvenanceWidgetRefs({ entityList: 'syn1', entityId: 'syn4' }),
    ).toEqual([
      { targetId: 'syn1', targetVersionNumber: undefined },
      { targetId: 'syn4', targetVersionNumber: undefined },
    ])
  })

  it('has no entities when neither is given', () => {
    expect(getProvenanceWidgetRefs({})).toEqual([])
  })
})
