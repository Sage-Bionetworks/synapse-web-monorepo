import { EntityPageTarget } from '@/components/entity/page/useEntityPageTarget'

/** An entity page whose entity and project are loaded */
export type ReadyEntityPageTarget = Extract<
  EntityPageTarget,
  { status: 'ready' }
>

/** What the content of each tab of an entity page receives */
export type EntityAreaProps = {
  target: ReadyEntityPageTarget
}
