import { computed, type ComputedRef } from 'vue'
import { buildRegions, type RegionMember } from '../core/regions'
import type { AssetEntity, XY } from '../types/entity'
import type { CollapseResult } from '../types/collapse'
import type { RegionOptions, RegionShape } from '../types/cluster'

/** Parameters of {@link useRegions}. */
export interface UseRegionsParams {
  options: ComputedRef<RegionOptions | undefined>
  /** The collapsed graph as laid out. */
  collapsed: ComputedRef<CollapseResult<unknown>>
  /** Nodes a filter leaves; `undefined` while none is active. */
  visibleIds: ComputedRef<ReadonlySet<string> | undefined>
  centerOf: (id: string) => XY | undefined
  entitiesOf: (id: string) => readonly AssetEntity[]
}

/**
 * Region outlines over the laid-out graph.
 *
 * Drawn around the nodes as laid out, never around clusters: a region is a
 * place, and it should not change shape because someone zoomed out. A filter
 * does shrink it — an outline around nodes that are not there would mark empty
 * space as occupied.
 */
export function useRegions(params: UseRegionsParams): ComputedRef<readonly RegionShape[]> {
  const { options, collapsed, visibleIds, centerOf, entitiesOf } = params

  return computed(() => {
    const regionOf = options.value?.of
    if (!regionOf) return []
    const visible = visibleIds.value

    const members: RegionMember[] = []
    for (const id of collapsed.value.nodeIds) {
      if (visible && !visible.has(id)) continue
      const entities = entitiesOf(id)
      const first = entities[0]
      if (!first) continue
      const center = centerOf(id)
      if (!center) continue
      members.push({ region: regionOf(first), center, entityIds: entities.map((entity) => entity.id) })
    }

    return buildRegions(members, {
      ...(options.value?.padding !== undefined ? { padding: options.value.padding } : {}),
      ...(options.value?.labelOf ? { labelOf: options.value.labelOf } : {}),
    })
  })
}
