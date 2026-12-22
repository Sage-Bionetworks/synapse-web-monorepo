import SynapseClient from '@/synapse-client'
import { useGetEntity } from '@/synapse-queries/entity/useEntity'
import useGetQueryResultBundle, {
  tableQueryUseQueryDefaults,
} from '@/synapse-queries/entity/useGetQueryResultBundle'
import { SynapseConstants } from '@/utils'
import { getFieldIndex } from '@/utils/functions/queryUtils'
import useShowDesktop from '@/utils/hooks/useShowDesktop'
import {
  FileHandleAssociation,
  QueryBundleRequest,
} from '@sage-bionetworks/synapse-types'
import { CardLink } from '../CardContainer/CardLink'
import { getColorPalette } from '../ColorGradient/ColorGradient'
import {
  getFileHandleAssociation,
  getLinkParams,
} from '../GenericCard/CardUtils'
import ProgramsDesktop from './Programs.Desktop'
import ProgramsMobile from './Programs.Mobile'
import { QueryClient } from '@tanstack/react-query'
import { KeyFactory } from '@/synapse-queries/KeyFactory'

export type ProgramsProps = {
  entityId: string
  rgbIndex: number
  titleColumnName: string
  linkColumnName: string
  summaryColumnName: string
  imageFileHandleColumnName: string
  linkConfig: CardLink
}

export type ProgramsDataProps = {
  title: string
  summary: string
  link: string
  exploreLink: string
  color: string
  fileHandleAssociation?: FileHandleAssociation
}

export function buildProgramsQueryBundleRequest(
  entityId: string,
): QueryBundleRequest {
  return {
    concreteType: 'org.sagebionetworks.repo.model.table.QueryBundleRequest',
    entityId,
    partMask:
      SynapseConstants.BUNDLE_MASK_QUERY_SELECT_COLUMNS |
      SynapseConstants.BUNDLE_MASK_QUERY_RESULTS,
    query: { sql: `select * from ${entityId}` },
  }
}

export function Programs(props: ProgramsProps) {
  const {
    entityId,
    titleColumnName,
    linkColumnName,
    summaryColumnName,
    imageFileHandleColumnName,
    linkConfig,
    rgbIndex,
  } = props
  const showDesktop = useShowDesktop()
  const entity = useGetEntity(entityId)
  const color: string = getColorPalette(rgbIndex ?? 0, 2).colorPalette[0]
  const queryBundleRequest = buildProgramsQueryBundleRequest(entityId)
  const { data: queryResultBundle } =
    useGetQueryResultBundle(queryBundleRequest)

  const titleColumnIndex = getFieldIndex(titleColumnName, queryResultBundle)
  const summaryColumnIndex = getFieldIndex(summaryColumnName, queryResultBundle)
  const linkColumnIndex = getFieldIndex(linkColumnName, queryResultBundle)
  const iconColumnIndex = getFieldIndex(
    imageFileHandleColumnName,
    queryResultBundle,
  )
  return (
    <div className={`Programs${showDesktop ? '__Desktop' : ''}`}>
      {queryResultBundle?.queryResult!.queryResults.rows.map(el => {
        const values = el.values as string[]
        if (values.some(value => value === null)) {
          // We cast values above assuming there are no null values, emit a warning just in case.
          console.warn('Row has null value(s) when no nulls expected')
        }

        const title = values[titleColumnIndex]
        const summary = values[summaryColumnIndex]
        const link = values[linkColumnIndex] ?? ''
        const iconFileHandleIdValue = values[iconColumnIndex]

        const schema: Record<string, number> = {}
        queryResultBundle?.queryResult!.queryResults.headers.forEach(
          (header, colIndex) => {
            schema[header.name] = colIndex
          },
        )
        const { href } = getLinkParams(link, linkConfig, values, schema)

        const fileHandleAssociation = getFileHandleAssociation(
          entity.data,
          iconFileHandleIdValue,
          `syn${el.rowId}`,
        )
        const ProgramsDataProps: ProgramsDataProps = {
          title,
          summary,
          link,
          color,
          exploreLink: href,
          fileHandleAssociation,
        }
        return showDesktop ? (
          <ProgramsDesktop key={el.rowId} {...ProgramsDataProps} />
        ) : (
          <ProgramsMobile key={el.rowId} {...ProgramsDataProps} />
        )
      })}
    </div>
  )
}

export default Programs

/** Prefetches the Programs table query into a QueryClient for use with HydrationBoundary. */
export async function prefetchPrograms(
  queryClient: QueryClient,
  entityId: string,
) {
  const keyFactory = new KeyFactory(undefined)
  const queryBundleRequest = buildProgramsQueryBundleRequest(entityId)
  await queryClient.prefetchQuery({
    ...tableQueryUseQueryDefaults,
    queryKey: keyFactory.getEntityTableQueryResultQueryKey(
      queryBundleRequest,
      false,
    ),
    queryFn: () =>
      SynapseClient.getQueryTableResults(queryBundleRequest, undefined),
  })
}
