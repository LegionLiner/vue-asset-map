import { computed, type ComputedRef } from 'vue'
import { clusterGraph, levelIndexForZoom, type ClusterGraphResult } from '../core/cluster'
import type { AssetEntity, XY } from '../types/entity'
import type { CollapsedGroup, CollapsedLink, CollapseResult } from '../types/collapse'
import type { DetailLevel, MapCluster } from '../types/cluster'
import type { AssetGraph } from '../types/graph'
import type { NodeSize } from './useLayout'

/** Parameters of {@link useDetailLevels}. */
export interface UseDetailLevelsParams<E, L> {
  graph: ComputedRef<AssetGraph<E, L>>
  /** The collapsed graph layout ran on. */
  collapsed: ComputedRef<CollapseResult<unknown>>
  /** Links as displayed: view, filter and selection mode already applied. */
  links: ComputedRef<readonly CollapsedLink<unknown>[]>
  /** Groups as displayed, by id. */
  groups: ComputedRef<ReadonlyMap<string, CollapsedGroup>>
  /** Nodes of the collapsed graph a filter leaves; `undefined` while none is active. */
  visibleIds: ComputedRef<ReadonlySet<string> | undefined>
  levels: ComputedRef<readonly DetailLevel[] | undefined>
  zoom: ComputedRef<number>
  /** Top-left of a node as laid out. */
  positionOf: (id: string) => XY | undefined
  /** Box of a node as laid out: its width centres the circle, its height reserves the label. */
  sizeOf: (id: string) => NodeSize
  /** Circle diameter of a node. */
  diameterOf: (id: string) => number
  /** Room the label takes under a cluster's circle, in px. */
  labelSpace: number
  /** Nodes that never fold. */
  keep: (id: string) => boolean
  /** Whether nodes keep their size on screen: clusters are then kept apart in screen px. */
  screenSized?: ComputedRef<boolean>
}

/** Return value of {@link useDetailLevels}. */
export interface UseDetailLevelsReturn {
  /** Whether any levels are declared. */
  active: ComputedRef<boolean>
  /** Index of the level on screen; `-1` without levels. */
  levelIndex: ComputedRef<number>
  level: ComputedRef<DetailLevel | undefined>
  /** The folded graph; `undefined` without levels. */
  result: ComputedRef<ClusterGraphResult<unknown> | undefined>
  clusterById: ComputedRef<ReadonlyMap<string, MapCluster>>
  /** The cluster a node of the collapsed graph is folded into at this level. */
  clusterOf: (id: string) => string | undefined
  /** What the map draws: the collapsed graph with clusters in place of their members. */
  topology: ComputedRef<CollapseResult<unknown>>
  /** Top-left of anything drawn: a cluster from its centre, a node from the layout. */
  positionOf: (id: string) => XY | undefined
  /** Box of anything drawn. */
  sizeOf: (id: string) => NodeSize
  /** Centre of a node's circle as laid out, before any folding. */
  centerOf: (id: string) => XY | undefined
  /** The entities behind a node of the collapsed graph. */
  entitiesOf: (id: string) => readonly AssetEntity[]
}

const NO_CLUSTERS: ReadonlyMap<string, MapCluster> = new Map()

/**
 * The zoom a level is typically seen at: its own target, else just above its
 * floor. A level that only fits has no number of its own — a fifth will do.
 */
function levelZoom(level: DetailLevel): number {
  if (typeof level.zoom === 'number' && level.zoom > 0) return level.zoom
  return level.minZoom > 0 ? level.minZoom * 1.15 : 0.2
}

/**
 * The detail ladder over the laid-out graph.
 *
 * Sits between layout and rendering: layout never sees a cluster, so zooming
 * across a level costs a regrouping, not a relayout, and every node comes back
 * exactly where it was. Without levels it passes the collapsed graph through
 * untouched, so a map that declares none renders as it always did.
 */
export function useDetailLevels<E, L>(params: UseDetailLevelsParams<E, L>): UseDetailLevelsReturn {
  const { graph, collapsed, links, groups, visibleIds, levels, zoom, positionOf, sizeOf, diameterOf, keep } =
    params

  const active = computed(() => (levels.value?.length ?? 0) > 0)

  // A number: crossing nothing while zooming yields the same value, and nothing
  // downstream recomputes on a plain zoom.
  const levelIndex = computed(() => (active.value ? levelIndexForZoom(levels.value ?? [], zoom.value) : -1))
  const level = computed(() => (levelIndex.value >= 0 ? levels.value?.[levelIndex.value] : undefined))

  const centerOf = (id: string): XY | undefined => {
    const position = positionOf(id)
    if (!position) return undefined
    const size = sizeOf(id)
    return { x: position.x + size.width / 2, y: position.y + diameterOf(id) / 2 }
  }

  const entitiesOf = (id: string): readonly AssetEntity[] => {
    const entity = graph.value.entities.get(id)
    if (entity) return [entity as AssetEntity]
    const group = groups.value.get(id)
    if (!group) return []
    const out: AssetEntity[] = []
    for (const memberId of group.memberIds) {
      const member = graph.value.entities.get(memberId)
      if (member) out.push(member as AssetEntity)
    }
    return out
  }

  const result = computed<ClusterGraphResult<unknown> | undefined>(() => {
    const current = level.value
    if (!current) return undefined
    const visible = visibleIds.value
    const nodeIds = visible
      ? collapsed.value.nodeIds.filter((id) => visible.has(id))
      : collapsed.value.nodeIds
    return clusterGraph({
      nodeIds,
      links: links.value,
      level: current,
      entitiesOf,
      centerOf,
      diameterOf,
      keep,
      unitsPerPixel: params.screenSized?.value ? 1 / levelZoom(current) : 1,
    })
  })

  const clusterById = computed<ReadonlyMap<string, MapCluster>>(() => {
    const current = result.value
    if (!current || current.clusters.length === 0) return NO_CLUSTERS
    return new Map(current.clusters.map((cluster) => [cluster.id, cluster]))
  })

  const topology = computed<CollapseResult<unknown>>(() => {
    const current = result.value
    if (current) return { ...collapsed.value, nodeIds: current.nodeIds, links: current.links }
    // Without levels: the collapsed graph, with the links as displayed — the
    // view's selection mode may have narrowed them.
    return links.value === collapsed.value.links
      ? collapsed.value
      : { ...collapsed.value, links: links.value }
  })

  const displayPositionOf = (id: string): XY | undefined => {
    const cluster = clusterById.value.get(id)
    if (!cluster) return positionOf(id)
    const width = sizeOf(id).width
    return { x: cluster.center.x - width / 2, y: cluster.center.y - cluster.size / 2 }
  }

  const displaySizeOf = (id: string): NodeSize => {
    const cluster = clusterById.value.get(id)
    if (!cluster) return sizeOf(id)
    return { width: sizeOf(id).width, height: cluster.size + params.labelSpace }
  }

  return {
    active,
    levelIndex,
    level,
    result,
    clusterById,
    clusterOf: (id) => result.value?.clusterOf.get(id),
    topology,
    positionOf: displayPositionOf,
    sizeOf: displaySizeOf,
    centerOf,
    entitiesOf,
  }
}
