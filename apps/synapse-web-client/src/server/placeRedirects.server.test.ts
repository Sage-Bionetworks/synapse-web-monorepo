// @vitest-environment node
import { http, HttpResponse } from 'msw'
import { server } from 'synapse-react-client/mocks/msw/server'
import { STACK_MAP } from 'synapse-react-client/utils/functions/getEndpoint'
import { ACCESS_TOKEN_COOKIE_KEY } from 'synapse-react-client/utils/SynapseConstants'
import { findProjectAliasRedirect } from './placeRedirects.server'

const ALIAS_PATH = `${STACK_MAP.production.REPO}/repo/v1/entity/alias/:alias`

function requestFor(
  path: string,
  token?: string,
  origin = 'https://www.synapse.org',
) {
  return new Request(`${origin}${path}`, {
    headers: token ? { Cookie: `${ACCESS_TOKEN_COOKIE_KEY}=${token}` } : {},
  })
}

describe('findProjectAliasRedirect', () => {
  it("looks the alias up on the request host's stack", async () => {
    server.use(
      http.get(
        `${STACK_MAP.development.REPO}/repo/v1/entity/alias/:alias`,
        () => HttpResponse.json({ id: 'syn456' }),
      ),
    )

    await expect(
      findProjectAliasRedirect(
        requestFor('/myProject', undefined, 'https://dev.synapse.org'),
      ),
    ).resolves.toBe('/Synapse:syn456')
  })

  it("redirects a project alias to the project, looked up with the user's session", async () => {
    let authorization: string | null = null
    server.use(
      http.get(ALIAS_PATH, ({ request, params }) => {
        authorization = request.headers.get('Authorization')
        return params.alias === 'myProject'
          ? HttpResponse.json({ id: 'syn123' })
          : HttpResponse.json({ reason: 'not found' }, { status: 404 })
      }),
    )

    await expect(
      findProjectAliasRedirect(requestFor('/myProject', 'user-token')),
    ).resolves.toBe('/Synapse:syn123')
    expect(authorization).toBe('Bearer user-token')
  })

  it('looks the alias up anonymously when Synapse rejects the session', async () => {
    const authorizations: (string | null)[] = []
    server.use(
      http.get(ALIAS_PATH, ({ request }) => {
        const authorization = request.headers.get('Authorization')
        authorizations.push(authorization)
        return authorization
          ? HttpResponse.json(
              { reason: 'Invalid access token' },
              { status: 401 },
            )
          : HttpResponse.json({ id: 'syn123' })
      }),
    )

    await expect(
      findProjectAliasRedirect(requestFor('/myProject', 'expired-token')),
    ).resolves.toBe('/Synapse:syn123')
    expect(authorizations).toEqual(['Bearer expired-token', null])
  })

  it('looks the alias up anonymously without a session', async () => {
    let authorization: string | null = 'not called'
    server.use(
      http.get(ALIAS_PATH, ({ request }) => {
        authorization = request.headers.get('Authorization')
        return HttpResponse.json({ id: 'syn123' })
      }),
    )

    await expect(
      findProjectAliasRedirect(requestFor('/myProject')),
    ).resolves.toBe('/Synapse:syn123')
    expect(authorization).toBeNull()
  })

  it('is null for an alias no project has', async () => {
    server.use(
      http.get(ALIAS_PATH, () =>
        HttpResponse.json(
          { reason: "No entity has the alias 'noSuchAlias'" },
          { status: 404 },
        ),
      ),
    )

    await expect(
      findProjectAliasRedirect(requestFor('/noSuchAlias')),
    ).resolves.toBeNull()
  })

  it('redirects to the Error place when Synapse fails otherwise', async () => {
    server.use(
      http.get(ALIAS_PATH, () =>
        HttpResponse.json({ reason: 'Access denied' }, { status: 403 }),
      ),
    )

    await expect(
      findProjectAliasRedirect(requestFor('/myProject')),
    ).resolves.toBe('/Error:Access+denied')
  })

  it.each([
    '/',
    '/Synapse:syn123',
    '/my-project',
    '/myProject/files',
    '/favicon.ico',
  ])('is null without calling Synapse for %s', async path => {
    const lookup = vi.fn(() => HttpResponse.json({ id: 'syn123' }))
    server.use(http.get(ALIAS_PATH, lookup))

    await expect(findProjectAliasRedirect(requestFor(path))).resolves.toBeNull()
    expect(lookup).not.toHaveBeenCalled()
  })
})
