import { EntityArea } from '@/utils/places/SynapsePlaceToken'
import {
  EntityPathHeader,
  getEntityBreadcrumbItems,
} from '@/components/entity/page/entityPageAreas'
import { useMemo } from 'react'
import EntityPageBreadcrumbs from './EntityPageBreadcrumbs'

export type EntityPathBreadcrumbsProps = {
  /** The entity's path, root first and the entity last */
  path: EntityPathHeader[]
  /** The tab showing the entity, which names the project crumb */
  area?: EntityArea
  /** The name of the current crumb, when it isn't the entity's name in its path */
  currentName?: string
}

/** The breadcrumbs of an entity on its entity page, as router links. Must be rendered in a router. */
export default function EntityPathBreadcrumbs(
  props: EntityPathBreadcrumbsProps,
) {
  const { path, area, currentName } = props
  const items = useMemo(
    () => getEntityBreadcrumbItems(path, area, currentName),
    [path, area, currentName],
  )
  return <EntityPageBreadcrumbs items={items} />
}
