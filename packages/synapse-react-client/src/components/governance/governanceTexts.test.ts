import { getWrongTypeText } from './governanceTexts'

describe('governance texts', () => {
  it("names the wrong type of an access requirement in SynapseWebClient's words", () => {
    expect(getWrongTypeText('org.X')).toBe(
      'Invalid Access Requirement ID: wrong type - org.X',
    )
  })
})
