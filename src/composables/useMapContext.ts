import { inject, provide, type Component, type ComputedRef, type InjectionKey, type Slot } from 'vue'
import type { EntityId, AssetEntity, Sublabel } from '../types/entity'
import type { ClusterRingSegment, MapCluster } from '../types/cluster'
import type { AssetGraph } from '../types/graph'
import type { ProjectionResult } from '../types/view'
import type { CollapsedGroup } from '../types/collapse'
import type { Translate } from '../types/locale'
import type { LinkTypeDef } from '../types/linkType'
import type { ResolvedNodeMarker } from '../types/marker'

/** Direction of an arrow-key move across the map. */
export type ArrowDirection = 'up' | 'down' | 'left' | 'right'

/**
 * Everything nodes and edges need from the map.
 *
 * Delivered through provide/inject rather than per-node props: these values are
 * shared by every node and change rarely (theme, locale, LOD), while
 * interactions have to reach the map directly, bypassing VueFlow's event system,
 * so behaviour does not depend on whether VueFlow's own selection is enabled.
 */
export interface MapContext {
  t: Translate
  graph: ComputedRef<AssetGraph<unknown, unknown>>
  projection?: ComputedRef<ProjectionResult>

  /** Whether sublabels are shown under the label in the current view. */
  showSublabels: ComputedRef<boolean>
  /** `true` when zoom is below the LOD threshold and nodes render simplified. */
  simplified: ComputedRef<boolean>

  /** Whether the default node draws the status dot on its circle. */
  showNodeStatus: ComputedRef<boolean>
  /** Whether the default node draws the subtree toggle. */
  showNodeToggle: ComputedRef<boolean>
  /** Whether the default node draws the label plate under its circle. */
  showNodeLabel: ComputedRef<boolean>
  /**
   * The sublabels a node should draw: the entity's own, narrowed by the view, the
   * LOD level and `maxSublabels`.
   *
   * Resolved here rather than in the node so a custom node inherits the same
   * rules instead of reimplementing them.
   */
  sublabelsOf: (id: EntityId) => readonly Sublabel[]

  /** Circle diameter of a node, in px: from `nodeSize`, or by depth. */
  diameterOf: (id: string) => number
  /**
   * Whether the label plate is drawn right now: by `labelMinZoom`, and always
   * for a node that is selected, hovered, matched or threatened.
   */
  isLabelShown: (id: string) => boolean
  /** Which geometry edges are drawn with. */
  edgePath: ComputedRef<'bezier' | 'straight'>
  /** Whether the map draws its own tooltips; native `title`s step aside while it does. */
  tooltips: ComputedRef<boolean>

  /**
   * Looks up a map slot by name.
   *
   * A function rather than the slots object itself: `AssetMap` describes its
   * slots with an exact type (`AssetMapSlots`), which is incompatible with
   * Vue's internal `Slots`. Lookup by name is all nodes, edges and the panel need.
   */
  slot: (name: string) => Slot | undefined

  statusColorOf: (status: string | undefined) => string | undefined
  iconFor: (type: string) => Component | undefined
  /** Human name of an entity type, from `themeConfig.kindLabels`. */
  kindLabelOf: (type: string) => string
  /** Human name of a status, from `themeConfig.statusLabels`. */
  statusLabelOf: (status: string) => string
  /** The declared kind behind a `link.type`, if the consumer declared one. */
  linkTypeOf: (type: string | undefined) => LinkTypeDef | undefined
  groupById: (groupId: string) => CollapsedGroup | undefined
  entityById: (id: EntityId) => AssetEntity<unknown> | undefined

  /** Root entities are drawn larger than children. */
  isRootNode: (id: string) => boolean
  /** Only nodes with descendants show the subtree toggle. */
  hasChildren: (id: string) => boolean
  isSubtreeCollapsed: (id: string) => boolean
  onToggleSubtree: (id: string) => void
  /** How many nodes a folded branch hides, for the "+N" badge. */
  hiddenCountOf: (id: string) => number
  /** The node's folded branch hides an entity under threat. */
  hidesThreat: (id: string) => boolean

  isSelected: (id: string) => boolean
  isMatched: (id: string) => boolean
  isDimmed: (id: string) => boolean
  isHighlighted: (id: string) => boolean
  isEdgeHighlighted: (edgeId: string) => boolean
  isEdgeDimmed: (edgeId: string) => boolean
  /** The edge touches what is selected or focused: drawn bolder, in its own colour. */
  isEdgeRelated: (edgeId: string) => boolean
  /** The edge was clicked and its window is open. */
  isEdgeSelected: (edgeId: string) => boolean
  /** One end of the edge is under threat. */
  isEdgeThreat: (edgeId: string) => boolean
  isEdgeFaded: (edgeId: string) => boolean

  /** The node is under threat — see `threatened`. */
  isThreatened: (id: string) => boolean
  /** The node is drawn faded — see `faded`. */
  isFaded: (id: string) => boolean
  isHovered: (id: string) => boolean
  /** A cluster holds the selected node. */
  containsSelection: (id: string) => boolean
  /** How many search hits a cluster holds. */
  matchCountOf: (id: string) => number
  /** Arcs of a cluster's ring. */
  clusterRingOf: (cluster: MapCluster) => readonly ClusterRingSegment[]
  onClusterClick: (id: string, event: MouseEvent) => void

  /**
   * The pointer entered or left something worth describing. `undefined` hides
   * the tooltip.
   */
  onHover: (target: { kind: 'node' | 'edge' | 'marker'; id: string } | undefined, event?: MouseEvent) => void

  /** Membership markers of a node: the dots under its label. */
  markersFor: (id: EntityId) => readonly ResolvedNodeMarker[]
  /**
   * A different marker is hovered, so this dot steps back.
   *
   * The dots fade along with the nodes rather than staying at full strength
   * while the map behind them dims: the dot is the control being pointed at, and
   * leaving every other one bright makes the row read as unaffected.
   */
  isMarkerDimmed: (markerId: string) => boolean
  /** The marker in effect — hovered or pinned — for colouring sublabel lines. */
  activeMarker: ComputedRef<string | undefined>
  isMarkerSelected: (markerId: string) => boolean
  /** A dot was clicked: pins its marker, or unpins it. */
  onMarkerClick: (markerId: string) => void
  onMarkerEnter: (markerId: string) => void
  onMarkerLeave: () => void
  onMarkerFocus: (markerId: string) => void

  /** The node falls inside the infection spread. */
  isInfected: (id: string) => boolean
  /** The node was marked by hand rather than captured by the spread. */
  isInfectionSource: (id: string) => boolean
  isEdgeInfected: (edgeId: string) => boolean

  onNodeClick: (id: string, event: MouseEvent) => void
  onNodeDoubleClick: (id: string, event: MouseEvent) => void
  onNodeContextMenu: (id: string, event: MouseEvent) => void
  onGroupToggle: (groupId: string, event: Event) => void
  onEdgeClick: (edgeId: string, event: MouseEvent) => void
  onEdgeContextMenu: (edgeId: string, event: MouseEvent) => void

  /** Keyboard: move to a neighbour in the given direction. */
  onArrowNavigate: (id: string, direction: ArrowDirection) => void
  registerNodeElement: (id: string, element: HTMLElement | undefined) => void
}

export const MAP_CONTEXT_KEY: InjectionKey<MapContext> = Symbol('vam-map-context')

/** Publishes the context; called by `<AssetMap>` and nothing else. */
export function provideMapContext(context: MapContext): void {
  provide(MAP_CONTEXT_KEY, context)
}

/**
 * Reads the map context inside a node or an edge.
 *
 * Throws a legible error when the component is rendered outside `<AssetMap>`;
 * without it a consumer would get `undefined is not a function` somewhere deep
 * inside the render of their custom node.
 */
export function useMapContext(): MapContext {
  const context = inject(MAP_CONTEXT_KEY, undefined)
  if (!context) {
    throw new Error('[vue-asset-map] Node and edge components must be rendered inside <AssetMap>')
  }
  return context
}
