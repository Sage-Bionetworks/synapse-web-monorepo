import { server } from '@/mocks/msw/server'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { SynapseClient } from '@sage-bionetworks/synapse-client'
import { http, HttpResponse } from 'msw'
import { fetchCroissantFile, fetchCroissantUrlIndex } from './croissantMetadata'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const TABLE_ID = 'syn100'
const FILE_ORIGIN = 'https://croissant-files.example.org'

/** Answers the table's query with the given columns and rows, recording the SQL it was asked */
function mockTableQuery(columnNames: string[], rows: (string | null)[][]) {
  const queries: unknown[] = []
  server.use(
    http.post(
      `${REPO}/repo/v1/entity/${TABLE_ID}/table/query/async/start`,
      async ({ request }) => {
        queries.push(await request.json())
        return HttpResponse.json({ token: 'job1' })
      },
    ),
    http.get(`${REPO}/repo/v1/asynchronous/job/job1`, () =>
      HttpResponse.json({
        jobState: 'COMPLETE',
        responseBody: {
          concreteType:
            'org.sagebionetworks.repo.model.table.QueryResultBundle',
          queryResult: {
            concreteType: 'org.sagebionetworks.repo.model.table.QueryResult',
            queryResults: {
              concreteType: 'org.sagebionetworks.repo.model.table.RowSet',
              tableId: TABLE_ID,
              headers: columnNames.map(name => ({
                name,
                columnType: 'STRING',
              })),
              rows: rows.map((values, rowId) => ({ rowId, values })),
            },
          },
        },
      }),
    ),
  )
  return queries
}

describe('fetchCroissantUrlIndex', () => {
  it("maps each dataset to its Croissant file's URL, skipping rows without either", async () => {
    const queries = mockTableQuery(
      ['DATASET', 'croissant_file_s3_object'],
      [
        ['syn1', `${FILE_ORIGIN}/syn1.json`],
        ['syn2', null],
        [null, `${FILE_ORIGIN}/orphan.json`],
      ],
    )

    const index = await fetchCroissantUrlIndex(new SynapseClient(), {
      tableId: TABLE_ID,
      fileUrlColumn: 'croissant_file_s3_object',
    })

    expect(Object.fromEntries(index)).toEqual({
      syn1: `${FILE_ORIGIN}/syn1.json`,
    })
    expect(queries).toEqual([
      expect.objectContaining({
        entityId: TABLE_ID,
        query: {
          sql: `SELECT dataset, croissant_file_s3_object FROM ${TABLE_ID}`,
        },
      }),
    ])
  })

  it('is empty for a table without the columns it names', async () => {
    mockTableQuery(['name', 'link'], [['A', 'B']])

    const index = await fetchCroissantUrlIndex(new SynapseClient(), {
      tableId: TABLE_ID,
      fileUrlColumn: 'minimal_croissant_file_s3_object',
    })

    expect(index.size).toBe(0)
  })
})

describe('fetchCroissantFile', () => {
  it('parses the JSON-LD at the URL', async () => {
    server.use(
      http.get(`${FILE_ORIGIN}/syn1.json`, () =>
        HttpResponse.text('{"@type":"sc:Dataset","name":"One"}'),
      ),
    )

    expect(await fetchCroissantFile(`${FILE_ORIGIN}/syn1.json`)).toEqual({
      '@type': 'sc:Dataset',
      name: 'One',
    })
  })

  it.each([
    [
      'is missing',
      () => HttpResponse.json({ message: 'Not found' }, { status: 404 }),
    ],
    ['is not JSON', () => HttpResponse.text('not json')],
  ])('is null when the file %s', async (_, respond) => {
    server.use(http.get(`${FILE_ORIGIN}/bad.json`, respond))

    expect(await fetchCroissantFile(`${FILE_ORIGIN}/bad.json`)).toBeNull()
  })
})
