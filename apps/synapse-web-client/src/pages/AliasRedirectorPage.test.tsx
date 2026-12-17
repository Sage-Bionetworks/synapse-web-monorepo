import { render, screen } from '@testing-library/react'
import type { UserGroupHeader } from '@sage-bionetworks/synapse-client'
import { http, HttpResponse } from 'msw'
import {
  createRoutesStub,
  createStaticHandler,
  type LoaderFunctionArgs,
} from 'react-router'
import { NOT_FOUND_TITLE } from 'synapse-react-client/components/error/ErrorPage'
import { server } from 'synapse-react-client/mocks/msw/server'
import { STACK_MAP } from 'synapse-react-client/utils/functions/getEndpoint'
import { ACCESS_TOKEN_COOKIE_KEY } from 'synapse-react-client/utils/SynapseConstants'
import { NO_CACHE_CONTROL } from '../server/securityHeaders.server'
import AliasRedirectorPage, { loader } from './AliasRedirectorPage'

const REPO = STACK_MAP.production.REPO
const ALIAS_REDIRECTOR_PATH = '/Portal/aliasredirector'
const PRODUCTION_ORIGIN = 'https://www.synapse.org'
const USER: UserGroupHeader = {
  ownerId: '111',
  userName: 'jdoe',
  isIndividual: true,
}
const TEAM: UserGroupHeader = {
  ownerId: '222',
  userName: 'My Team',
  isIndividual: false,
}

function serveUserGroupHeaders(repo = REPO) {
  server.use(
    http.post<never, { list: string[] }>(
      `${repo}/repo/v1/userGroupHeaders/aliases`,
      async ({ request }) => {
        const [alias] = (await request.json()).list
        return HttpResponse.json({
          list: [USER, TEAM].filter(header => header.userName === alias),
        })
      },
    ),
  )
}

function aliasRedirectorUrl(alias?: string, origin = PRODUCTION_ORIGIN) {
  const url = new URL(ALIAS_REDIRECTOR_PATH, origin)
  if (alias !== undefined) {
    url.searchParams.set('alias', alias)
  }
  return url
}

function load(
  alias?: string,
  headers: HeadersInit = {},
  origin = PRODUCTION_ORIGIN,
) {
  const url = aliasRedirectorUrl(alias, origin)
  return loader({
    request: new Request(url, { headers }),
    params: {},
    context: {},
  } as unknown as LoaderFunctionArgs)
}

/** The loader's redirect for an alias */
async function get(
  alias?: string,
  headers: HeadersInit = {},
  origin = PRODUCTION_ORIGIN,
) {
  const result = await load(alias, headers, origin)
  expect(result).toBeInstanceOf(Response)
  return result as Response
}

describe('/Portal/aliasredirector', () => {
  it("redirects a user name to the user's profile, never cached", async () => {
    serveUserGroupHeaders()

    const response = await get(USER.userName)

    expect(response?.status).toBe(302)
    expect(response?.headers.get('Location')).toBe('/Profile:111')
    expect(response?.headers.get('Cache-Control')).toBe(NO_CACHE_CONTROL)
  })

  it("redirects a team name to the team's page", async () => {
    serveUserGroupHeaders()

    const response = await get(TEAM.userName)

    expect(response?.status).toBe(302)
    expect(response?.headers.get('Location')).toBe('/Team:222')
  })

  it("looks the alias up on the request host's stack", async () => {
    serveUserGroupHeaders(STACK_MAP.development.REPO)

    const response = await get(TEAM.userName, {}, 'https://dev.synapse.org')

    expect(response?.headers.get('Location')).toBe('/Team:222')
  })

  it.each([
    ['a name no user or team has', 'nobody-has-this-name'],
    ['no alias', undefined],
  ])('answers 404 for %s', async (_, alias) => {
    serveUserGroupHeaders()

    const handler = createStaticHandler([
      { path: '/Portal/aliasredirector', loader },
    ])

    const context = await handler.query(new Request(aliasRedirectorUrl(alias)))

    expect(context).not.toBeInstanceOf(Response)
    expect((context as Exclude<typeof context, Response>).statusCode).toBe(404)
  })

  it('shows the not found page', async () => {
    serveUserGroupHeaders()
    const App = createRoutesStub([
      {
        path: '/Portal/aliasredirector',
        Component: AliasRedirectorPage,
        loader,
      },
    ])

    render(
      <App
        initialEntries={['/Portal/aliasredirector?alias=nobody-has-this-name']}
      />,
    )

    expect(await screen.findByText(NOT_FOUND_TITLE)).toBeVisible()
  })

  it('looks the alias up anonymously, so an expired session cannot break the link', async () => {
    const authorizations: (string | null)[] = []
    server.use(
      http.post(`${REPO}/repo/v1/userGroupHeaders/aliases`, ({ request }) => {
        authorizations.push(request.headers.get('Authorization'))
        return HttpResponse.json({ list: [] })
      }),
    )

    await load(USER.userName, {
      Cookie: `${ACCESS_TOKEN_COOKIE_KEY}=expired-token`,
    })

    expect(authorizations).toEqual([null])
  })

  it('redirects to the Error place with the message Synapse gave', async () => {
    server.use(
      http.post(`${REPO}/repo/v1/userGroupHeaders/aliases`, () =>
        HttpResponse.json({ reason: 'Bad alias list' }, { status: 400 }),
      ),
    )

    const response = await get('x')

    expect(response?.status).toBe(302)
    expect(response?.headers.get('Location')).toBe('/Error:Bad+alias+list')
  })
})
