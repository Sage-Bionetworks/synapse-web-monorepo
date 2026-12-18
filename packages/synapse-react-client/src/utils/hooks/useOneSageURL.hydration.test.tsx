import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { act } from '@testing-library/react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { ONE_SAGE_PRODUCTION_URL } from '../SynapseConstants'
import { useOneSageURL } from './useOneSageURL'

function RegisterLink() {
  return <a href={useOneSageURL('/register1').toString()}>Register</a>
}

describe('useOneSageURL hydration', () => {
  it("replaces the server's host-less URL with the browser host's URL once hydrated", () => {
    const Wrapper = createWrapper()
    const app = (
      <Wrapper>
        <RegisterLink />
      </Wrapper>
    )
    const container = document.createElement('div')
    container.innerHTML = renderToString(app)
    expect(container.querySelector('a')!.href).toContain(
      ONE_SAGE_PRODUCTION_URL,
    )

    // jsdom serves the page from localhost, whose accounts site is the local one
    act(() => {
      hydrateRoot(container, app)
    })

    expect(container.querySelector('a')!.href).toMatch(
      /^http:\/\/localhost:3000\/register1/,
    )
  })
})
