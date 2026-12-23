import { defaultQueryClientConfig } from 'synapse-react-client/utils/context/FullContextProvider'
import { createAppQueryClient } from './createAppQueryClient'

describe('createAppQueryClient', () => {
  it('sets no garbage collection timers on the server, so a request’s cache is freed with its response', () => {
    expect(createAppQueryClient(true).getDefaultOptions().queries?.gcTime).toBe(
      Infinity,
    )
  })

  it('keeps synapse-react-client’s cache settings in the browser', () => {
    expect(createAppQueryClient(false).getDefaultOptions().queries).toEqual(
      defaultQueryClientConfig.defaultOptions.queries,
    )
  })
})
