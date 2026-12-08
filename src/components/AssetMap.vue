<script setup lang="ts" generic="E = unknown, L = unknown">
import {
  computed,
  nextTick,
  onMounted,
  onScopeDispose,
  ref,
  shallowRef,
  useSlots,
  watch,
  type Slot,
} from 'vue'
// `ConnectionMode.Loose` lets a drag end on any handle rather than only on one
// typed `target`. The connectors are all sources — a side of a circle is not
// inherently an inbound or an outbound side — so strict mode would let a link
// start anywhere and land nowhere.
import { ConnectionMode, VueFlow, useNodesInitialized, useVueFlow, type NodeDragEvent } from '@vue-flow/core'
import type { EntityId, AssetEntity, Sublabel, XY } from '../types/entity'
import type { CollapsedGroup, CollapsedLink } from '../types/collapse'
import type { ClusterRingSegment, MapCluster } from '../types/cluster'
import type { LegendItemDef, ProjectionResult } from '../types/view'
import type { LinkTypeDef } from '../types/linkType'
import { isAggregatedLink } from '../core/collapse'
import { descendantsOf } from '../core/graph'
import { levelTargetZoom } from '../core/cluster'
import { sublabelText, toSublabel } from '../core/sublabel'
import { placeLabels, type LabelCandidate, type LabelObstacle } from '../core/labels'
import type { Rect } from '../core/spatial'
import type { FieldDef } from '../types/field'
import type { FilterState } from '../types/filter'
import type { AssetGraph } from '../types/graph'
import type { AssetLink } from '../types/link'
import type {
  DetailsTabDef,
  FocusOptions,
  AssetMapExposed,
  AssetMapProps,
  AssetMapSlots,
  MapTooltipTarget,
  NodeEventPayload,
  PathOptions,
  Viewport,
} from '../types/props'
import { useAssetGraph } from '../composables/useAssetGraph'
import { useViewProjection } from '../composables/useViewProjection'
import { useFilters } from '../composables/useFilters'
import { useCollapse } from '../composables/useCollapse'
import { useLayout, type NodeSize } from '../composables/useLayout'
import { useSelection } from '../composables/useSelection'
import { useNodeMarkers } from '../composables/useNodeMarkers'
import { useFlowElements, type AssetEdgeData, type AssetNodeData } from '../composables/useFlowElements'
import { useVirtualization } from '../composables/useVirtualization'
import { useDetailLevels, type UseDetailLevelsReturn } from '../composables/useDetailLevels'
import { useRegions } from '../composables/useRegions'
import { provideMapContext, type ArrowDirection, type MapContext } from '../composables/useMapContext'
import DetailsPanel from './panel/DetailsPanel.vue'
import LinkDetailsPanel from './panel/LinkDetailsPanel.vue'
import SearchInput from './controls/SearchInput.vue'
import ViewSwitcher from './controls/ViewSwitcher.vue'
import FilterMenu from './controls/FilterMenu.vue'
import ContextMenu, { type ContextMenuItem } from './ContextMenu.vue'
import ConfirmDialog from './ConfirmDialog.vue'
import MapLegend from './MapLegend.vue'
import MiniMap, { type MiniMapNode } from './MiniMap.vue'
import LodCanvas from './LodCanvas.vue'
import RegionLayer from './RegionLayer.vue'
import ZoomControls from './controls/ZoomControls.vue'
import DetailLadder from './controls/DetailLadder.vue'
import MapTooltip from './MapTooltip.vue'
import MapPill from './MapPill.vue'
import { buildEdgeTypes, buildNodeTypes } from '../registry/nodeRegistry'
import { createTranslator, resolveLocale } from '../locale/index'
import { blastRadius, findShortestPath, neighborhood, type ShortestPathResult } from '../core/traverse'
import { resolveTheme } from '../composables/useTheme'

const props = withDefaults(defineProps<AssetMapProps<E, L>>(), {
  showToolbar: true,
  showDetailsPanel: true,
  showMinimap: false,
  showNodeStatus: true,
  showNodeToggle: true,
  showNodeLabel: true,
  showDetailsHeading: true,
  showLegend: false,
  showContextMenu: false,
  editable: false,
  detailsMode: 'replace',
  // `boolean | number` reads as a boolean prop to Vue, which would cast an
  // absent value to `false` and switch culling off for everyone.
  virtualize: 300,
  onlyRenderVisibleElements: true,
  lodThreshold: 0.5,
  lodCanvas: true,
  loading: false,
  autoFitView: false,
  autoPath: false,
  // Same trap as `collapse`: `DetailsTabDef[] | false` reads as a boolean prop to
  // Vue, so an absent value would be cast to `false` and remove the tab strip
  // from every window instead of leaving the built-in tabs in place.
  detailsTabs: undefined,
  // `collapse` is typed `CollapseRule | false`, so Vue treats it as a boolean
  // prop and casts an absent value to `false`. Without an explicit
  // `default: undefined` collapsing would be off by default — the exact opposite
  // of the intended "a group of more than 10 children is collapsed".
  collapse: undefined,
  showDetailLadder: true,
  edgePath: 'bezier',
  nodeScaling: 'zoom',
  searchMode: 'filter',
  searchResults: 0,
  showZoomControls: false,
  showTooltips: false,
  legendCount: true,
  minZoom: 0.1,
  maxZoom: 2.5,
})

const emit = defineEmits<{
  'node-click': [payload: NodeEventPayload]
  'node-dblclick': [payload: NodeEventPayload]
  'node-context-menu': [payload: NodeEventPayload]
  'edge-click': [payload: { id: string; event: MouseEvent; sourceLinkIds: string[]; count: number }]
  'pane-click': [event: MouseEvent]
  expand: [payload: { groupId: string; group: CollapsedGroup | undefined }]
  collapse: [payload: { groupId: string; group: CollapsedGroup | undefined }]
  'node-expand': [payload: { id: EntityId; entity: AssetEntity<E> | undefined }]
  'node-collapse': [payload: { id: EntityId; entity: AssetEntity<E> | undefined }]
  'selection-change': [ids: EntityId[]]
  /** The traced path changed: entity ids in order, or empty when it was dropped. */
  'path-change': [ids: EntityId[]]
  'path-result': [result: ShortestPathResult | null]
  'projection-change': [projection: ProjectionResult]

  /**
   * An edit was saved. The payload is a **new** object — the map never writes to
   * the arrays it was given, so applying it is the application's move.
   */
  'entity-update': [payload: { id: EntityId; entity: AssetEntity<E> }]
  'link-update': [payload: { id: string; link: AssetLink<L> }]
  /** Delete was confirmed. The map has already closed any window showing it. */
  'entity-delete': [payload: { id: EntityId; entity: AssetEntity<E> | undefined }]
  'link-delete': [payload: { id: string; link: AssetLink<L> | undefined }]
  /**
   * A link was drawn between two nodes.
   *
   * `link` is a candidate the map made up, with a generated id: nothing exists
   * until the application puts it in `links`. Its window opens in edit mode
   * regardless, so the kind and speed can be filled in straight away.
   */
  'link-create': [payload: { link: AssetLink<L>; source: EntityId; target: EntityId }]

  /**
   * A node was dragged to a new place, once the drag finished.
   *
   * Fires per node, so persisting one moved asset does not mean diffing the
   * whole layout to work out which one it was. The full picture stays available
   * through `v-model:positions`.
   */
  'node-move': [payload: { id: EntityId; entity: AssetEntity<E> | undefined; position: XY }]
  'layout-start': [engine: string]
  'layout-done': [payload: { engine: string; positions: number }]
  error: [error: unknown]
  /** A cluster was clicked; the map zooms in on it. */
  'cluster-click': [payload: { id: string; cluster: MapCluster; event: MouseEvent }]
  /** A match was picked from the search list; the map selects it and flies there. */
  'search-pick': [payload: { id: EntityId; entity: AssetEntity<E> | undefined }]
}>()

/**
 * Two-way bindings.
 *
 * With a `v-model` attached the state is controlled from outside; without one
 * the ref stays local and the component owns the state itself.
 */
const viewId = defineModel<string | undefined>('view', { default: undefined })
const selection = defineModel<EntityId[]>('selection', { default: () => [] })
const expanded = defineModel<Set<string>>('expanded', { default: () => new Set<string>() })
const filters = defineModel<FilterState>('filters', {
  default: (): FilterState => ({ query: '', types: [], statuses: [] }),
})
const viewport = defineModel<Viewport>('viewport', { default: () => ({ x: 0, y: 0, zoom: 1 }) })
/** Entities with an open details window; the last one is on top. */
const openDetails = defineModel<EntityId[]>('openDetails', { default: () => [] })
/** Links with an open connection window; the last one is on top. */
const openLinks = defineModel<string[]>('openLinks', { default: () => [] })
/** Nodes whose descendants are folded by the button on the node itself. */
const collapsedNodes = defineModel<Set<EntityId>>('collapsedNodes', {
  default: () => new Set<EntityId>(),
})
/**
 * Where the user has moved nodes by hand.
 *
 * The layout someone arranged, and the thing to persist: bind it, store what
 * comes out, hand it back on the next mount and the map opens as they left it.
 *
 * Only the deliberate moves are in here, not every node's coordinates. That is
 * what makes it survive the data changing — an entity added later is laid out
 * by the engine instead of landing at whatever the file happened to remember,
 * and one that disappears leaves a harmless stale key rather than a hole. For
 * the whole picture, engine output included, call `getPositions()`.
 *
 * A plain object because it is meant to be serialised; a `Map` would
 * `JSON.stringify` to `{}`.
 */
const positions = defineModel<Record<EntityId, XY>>('positions', { default: () => ({}) })
/** Id of the detail level on screen; follows the zoom, and flies to a level when set. */
const detailLevelModel = defineModel<string | undefined>('detailLevel', { default: undefined })
/** Marker pinned from its dot or the legend. */
const selectedMarker = defineModel<string | undefined>('selectedMarker', { default: undefined })

defineSlots<AssetMapSlots<E, L>>()

const slots = useSlots()

const messages = computed(() => resolveLocale(props.locale))
const t = computed(() => createTranslator(messages.value))

const theme = resolveTheme(computed(() => props.theme))

const { graph, updateEntity } = useAssetGraph<E, L>(
  computed(() => props.entities),
  computed(() => props.links),
)

const { view, projection, showSublabels } = useViewProjection(
  graph,
  computed(() => props.views),
  viewId,
  computed(() => props.linkFilter),
)

const filterState = useFilters(
  graph,
  projection,
  filters,
  computed(() => props.filterOptions),
  computed(() => props.searchDebounce),
  computed(() => props.searchMode),
)

const collapseState = useCollapse(
  graph,
  // Collapsing follows the view projection, not the filter result: otherwise the
  // set of groups would change on every letter typed and the map would rebuild
  // under the user's hands. The filter only affects visibility and highlighting.
  computed(() => projection.value.entityIds),
  projection,
  computed(() => props.collapse),
  expanded,
  collapsedNodes,
)

const resolveVisual = (id: EntityId): string => collapseState.collapsed.value.groupOf.get(id) ?? id

/** `hiddenNodes`: in the graph and the layout, not on screen. */
const hiddenNodeIds = computed<ReadonlySet<EntityId>>(() => new Set(props.hiddenNodes ?? []))

/**
 * Whether anything is kept out of sight — by a filter or by `hiddenNodes`.
 *
 * Hidden nodes leave the picture exactly as a filter would, after the layout:
 * a node that comes back finds its place where it was.
 */
const narrowed = computed(() => filterState.active.value || hiddenNodeIds.value.size > 0)

const filteredProjection = computed<ProjectionResult>(() => {
  if (!narrowed.value) return projection.value
  const hidden = hiddenNodeIds.value
  const shown = filterState.active.value ? filterState.visibleIds.value : projection.value.entityIds
  const entityIds = hidden.size === 0 ? shown : new Set([...shown].filter((id) => !hidden.has(id)))
  const linkIds = new Set<string>()
  for (const id of projection.value.linkIds) {
    const link = graph.value.links.get(id)!
    if (entityIds.has(link.source) && entityIds.has(link.target)) linkIds.add(id)
  }
  return { entityIds, linkIds }
})

const hoveredNode = ref<string>()
const selectedNeighborhood = computed(() => {
  const depth = props.neighborHighlightDepth ?? 1
  if (depth <= 0) return undefined
  const ids = selection.value.length
    ? selection.value
    : props.previewNeighborsOnHover && hoveredNode.value
      ? [hoveredNode.value]
      : []
  if (!ids.length) return undefined
  const found = neighborhood(graph.value, ids, depth, filteredProjection.value)
  return found.entityIds.size ? found : undefined
})

const pathRequest = shallowRef<{ from: EntityId; to: EntityId; options?: PathOptions }>()
const pathResult = computed(() => {
  const request = pathRequest.value
  if (!request) return null
  const options = { ...props.pathOptions, ...request.options }
  return findShortestPath(graph.value, request.from, request.to, {
    ...filteredProjection.value,
    ...options,
    maxDepth: options.maxDepth ?? 12,
  })
})

const displayProjection = computed<ProjectionResult>(() => {
  const scope = filteredProjection.value
  if (props.selectionLinkMode !== 'neighborhood') return scope
  const local = selectedNeighborhood.value
  if (!local) return scope
  const linkIds = new Set(local.linkIds)
  if (selection.value.length > 1) {
    const selected = new Set(selection.value)
    for (const id of linkIds) {
      const link = graph.value.links.get(id)!
      if (!selected.has(link.source) || !selected.has(link.target)) linkIds.delete(id)
    }
  }
  for (const id of pathResult.value?.linkIds ?? []) linkIds.add(id)
  return { entityIds: scope.entityIds, linkIds }
})
watch(displayProjection, (scope) => emit('projection-change', scope), { immediate: true })

// Keep the layout and spatial index keyed by the original visual edge even
// when a filter leaves just a subset of the links represented by an aggregate.
const displayedLinks = computed(() => {
  const links = collapseState.collapsed.value.links
  if (displayProjection.value === projection.value) return links
  const allowed = displayProjection.value.linkIds
  const result: CollapsedLink[] = []
  for (const link of links) {
    if (isAggregatedLink(link)) {
      const ids = link.sourceLinkIds.filter((id) => allowed.has(id))
      if (ids.length) result.push({ ...link, sourceLinkIds: ids, count: ids.length })
    } else if (allowed.has(link.id)) result.push(link)
  }
  return result
})

const visibleNodeIds = computed(() =>
  narrowed.value ? new Set(Array.from(filteredProjection.value.entityIds, resolveVisual)) : undefined,
)

/** Search and filter hits that are on screen: a hidden node is never a hit. */
const shownMatchedIds = computed<ReadonlySet<EntityId>>(() => {
  const hidden = hiddenNodeIds.value
  const matched = filterState.matchedIds.value
  if (hidden.size === 0) return matched
  return new Set([...matched].filter((id) => !hidden.has(id)))
})
// Mapped onto what is drawn — a hit inside a cluster lights the cluster up.
// Lazy: `resolveDisplay` needs the detail ladder, which is set up further down.
const matchedVisualIds = computed(() => new Set(Array.from(shownMatchedIds.value, resolveDisplay)))

const displayedGroups = computed(() => {
  const groups = collapseState.groups.value
  const scope = displayProjection.value
  if (!groups.length || scope === projection.value) return groups
  const internal = new Map<string, number>()
  for (const id of scope.linkIds) {
    const link = graph.value.links.get(id)!
    const owner = resolveVisual(link.source)
    if (collapseState.groupById.value.has(owner) && owner === resolveVisual(link.target)) {
      internal.set(owner, (internal.get(owner) ?? 0) + 1)
    }
  }
  // A matching descendant keeps the direct member that represents its branch.
  const members = new Set<EntityId>()
  if (narrowed.value) {
    for (const id of scope.entityIds) {
      let cursor: EntityId | null = id
      while (cursor !== null && !members.has(cursor)) {
        members.add(cursor)
        cursor = graph.value.parentOf.get(cursor) ?? null
      }
    }
  }
  return groups.map((group) => ({
    ...group,
    memberIds: narrowed.value ? group.memberIds.filter((id) => members.has(id)) : group.memberIds,
    internalLinkCount: internal.get(group.id) ?? 0,
  }))
})

/**
 * Node size for layout, in canvas px.
 *
 * A node is a circle plus a fixed-size label plate, so height depends on neither
 * the view nor the number of sublabels: otherwise switching to a view that hides
 * sublabels would resize every node and the layout would jump.
 *
 * The numbers mirror the `--vam-node-*` tokens. Reading them from CSS during
 * layout is not an option: layout also runs without a DOM, in the core tests.
 */
const NODE_LABEL_WIDTH = 127.5
const NODE_LABEL_HEIGHT = 42
const NODE_LABEL_GAP = 6
const NODE_CIRCLE = 36
const NODE_CIRCLE_ROOT = 60

/**
 * Sublabels a node should draw.
 *
 * Three inputs narrow the entity's own list: the view may hide sublabels
 * altogether, a simplified node has no plate to put them on, and `maxSublabels`
 * caps how many lines fit the design. There is no limit of the package's own — an
 * entity with six sublabels draws six.
 */
function sublabelsOf(id: EntityId): readonly Sublabel[] {
  if (!showSublabels.value || simplified.value) return []

  const sublabels = graph.value.entities.get(id)?.sublabels
  if (!sublabels || sublabels.length === 0) return []

  const max = props.maxSublabels
  const kept = max === undefined ? sublabels : sublabels.slice(0, Math.max(0, max))
  return kept.map(toSublabel)
}

/**
 * The detail ladder, set up once the layout exists. Declared ahead so the size
 * functions the layout is given can see clusters without a temporal dead zone:
 * layout calls them during setup, before the ladder is built.
 */
const ladder: { current?: UseDetailLevelsReturn } = {}

/**
 * Circle diameter of a node, in px.
 *
 * `nodeSize` decides for an entity; a cluster carries its own; anything else —
 * a collapsed group, an unknown id — is a child-sized circle.
 */
function diameterOf(id: string): number {
  const entity = graph.value.entities.get(id)
  if (entity) {
    const custom = props.nodeSize?.(entity as AssetEntity<E>)
    if (custom !== undefined && custom > 0) return custom
    return graph.value.parentOf.get(id) === null ? NODE_CIRCLE_ROOT : NODE_CIRCLE
  }
  return ladder.current?.clusterById.value.get(id)?.size ?? NODE_CIRCLE
}

function sizeOf(nodeId: string): NodeSize {
  return {
    width: NODE_LABEL_WIDTH,
    height: diameterOf(nodeId) + NODE_LABEL_GAP + NODE_LABEL_HEIGHT,
  }
}

const layoutState = useLayout({
  graph,
  collapsed: collapseState.collapsed,
  spec: computed(() => props.layout),
  view,
  sizeOf,
  manual: positions,
  onStart: (engine) => emit('layout-start', engine),
  onDone: (engine, positions) => emit('layout-done', { engine, positions }),
  onError: (error) => emit('error', error),
})

/**
 * Always builds a new object: `filters` may be controlled from outside through
 * `v-model:filters`, where editing in place would raise no update event — and
 * would mutate an object belonging to the consumer.
 */
function patchFilters(patch: Partial<FilterState>): void {
  filters.value = { ...filters.value, ...patch }
}

const markerState = useNodeMarkers(
  graph,
  computed(() => props.markers),
  computed(() => props.markerHoverDelay),
  selectedMarker,
)

const selectionState = useSelection(selection)

watch(
  () => selection.value,
  (ids) => emit('selection-change', [...ids]),
)

const nodeTypes = computed(() => buildNodeTypes(props.nodeTypes))
const edgeTypes = computed(() => buildEdgeTypes(props.edgeTypes))

/**
 * Kinds of connection in effect: the open view's own, else the map's.
 *
 * A logical view colours its lines by network, a physical one by cable; one
 * list for both would put networks in the physical legend.
 */
const activeLinkTypes = computed<readonly LinkTypeDef[]>(() => view.value?.linkTypes ?? props.linkTypes ?? [])

/** Declared connection kinds by id, for the edges, the legend and the type select. */
const linkTypeById = computed(() => new Map(activeLinkTypes.value.map((type) => [type.id, type])))

const {
  fitView: flowFitView,
  fitBounds,
  setViewport,
  setCenter,
  viewport: flowViewport,
  dimensions: canvasSize,
  nodes: flowStoreNodes,
  edges: flowStoreEdges,
  findNode: findFlowNode,
  findEdge: findFlowEdge,
  setNodes: setFlowNodes,
  setEdges: setFlowEdges,
} = useVueFlow()

/* ------------------------------------------------------- detail levels -- */

/** Entities under threat: they never fold, whatever their bucket. */
const threatenedIds = computed<ReadonlySet<EntityId>>(() => new Set(props.threatened ?? []))

const displayedGroupById = computed(() => new Map(displayedGroups.value.map((group) => [group.id, group])))

/** Room a cluster's caption takes under its circle, in px. */
const CLUSTER_LABEL_SPACE = NODE_LABEL_GAP + 24

const levels = useDetailLevels({
  graph,
  collapsed: collapseState.collapsed,
  links: displayedLinks,
  groups: displayedGroupById,
  visibleIds: visibleNodeIds,
  levels: computed(() => props.detailLevels),
  zoom: computed(() => flowViewport.value.zoom),
  positionOf: layoutState.positionOf,
  sizeOf,
  diameterOf,
  labelSpace: CLUSTER_LABEL_SPACE,
  screenSized: computed(() => props.nodeScaling === 'screen'),
  keep: (id) => {
    if (threatenedIds.value.has(id)) return true
    // A group holding a threat keeps it in sight too.
    const group = displayedGroupById.value.get(id)
    return group !== undefined && group.memberIds.some((member) => threatenedIds.value.has(member))
  },
})
ladder.current = levels

/** Where an entity is drawn right now: itself, the group hiding it, or the cluster holding either. */
const resolveDisplay = (id: EntityId): string => {
  const visual = resolveVisual(id)
  return levels.clusterOf(visual) ?? visual
}

/** Display ids a filter leaves; `undefined` while none is active. */
const displayVisibleIds = computed(() => {
  const visual = visibleNodeIds.value
  if (!visual) return undefined
  if (!levels.active.value) return visual
  const out = new Set<string>()
  for (const id of visual) out.add(levels.clusterOf(id) ?? id)
  return out
})

/** Links as drawn: folded onto clusters at the current level. */
const drawnLinks = computed(() => levels.topology.value.links)

const regionShapes = useRegions({
  options: computed(() => props.regions),
  collapsed: collapseState.collapsed,
  visibleIds: visibleNodeIds,
  centerOf: levels.centerOf,
  entitiesOf: levels.entitiesOf,
})

const { nodes, edges, nodeTemplates, edgeTemplates, isVisible, materialize } = useFlowElements({
  graph,
  collapsed: levels.topology,
  positionOf: levels.positionOf,
  filterVisibleIds: computed(() => (narrowed.value ? filteredProjection.value.entityIds : undefined)),
  visibleNodeIds: displayVisibleIds,
  displayedLinks: drawnLinks,
  displayedGroups,
  clusters: levels.clusterById,
  nodeTypes,
  edgeTypes,
  draggable: ref(true),
  connectable: computed(() => props.editable),
})

/** Whether the map culls by itself; see the `virtualize` prop. */
const virtualized = computed(() => {
  const setting = props.virtualize
  if (typeof setting === 'boolean') return setting
  return layoutState.topology.value.nodeIds.length > setting
})

const virtualization = useVirtualization({
  enabled: virtualized,
  graph,
  // What is drawn, not what was laid out: at a detail level the index holds the
  // clusters, and a new level is a new topology — the index rebuilds with it.
  topology: computed(() => (levels.active.value ? levels.topology.value : layoutState.topology.value)),
  layoutPositions: layoutState.positions,
  manual: positions,
  positionOf: levels.positionOf,
  sizeOf: levels.sizeOf,
  viewport: flowViewport,
  canvas: canvasSize,
})

/** Zoomed out on a virtualized map: dots on a canvas instead of mounted nodes. */
const canvasLod = computed(() => virtualized.value && props.lodCanvas && simplified.value)

const NO_ELEMENTS = { nodes: [], edges: [] }

/**
 * What VueFlow actually receives.
 *
 * A small map gets every node, as it always did. A virtualized one gets only
 * what is near the viewport, finished from templates that do not change on a
 * pan, a drag or a keystroke — so none of those rebuild the map, and VueFlow's
 * `setNodes` works on a few hundred nodes instead of all of them.
 */
const flowElements = computed(() => {
  if (!virtualized.value) return { nodes: nodes.value, edges: edges.value }
  if (canvasLod.value) return NO_ELEMENTS
  const visible = virtualization.visible.value
  return materialize(visible.nodeIds, visible.edgeIds)
})

/**
 * True once every visible node has a measured size — Vue Flow gets this from a
 * `ResizeObserver` on each node, so it flips back to `false` and then `true`
 * again whenever the set of visible nodes changes, not just once at mount.
 */
const nodesReady = useNodesInitialized()

/**
 * Whether the next "nodes are measured" signal should refit the canvas.
 *
 * `nodesReady` cannot tell the difference between the map appearing and someone
 * unfolding one node's children — both change the visible set. Fitting on the
 * second is what made the whole map jump every time a subtree was expanded, and
 * a viewport that moves on its own while you are working one corner of the graph
 * loses your place. So the intent is recorded here by whatever caused it, and
 * anything not on this list leaves the viewport where the user put it.
 */
const fitRequested = ref(props.autoFitView)

watch(nodesReady, (ready) => {
  if (!ready || !fitRequested.value || virtualized.value) return
  fitRequested.value = false
  void fitView()
})

/**
 * The same request on a virtualized map, which cannot wait for measured nodes:
 * only what is near the viewport is ever mounted, and on a canvas LOD nothing
 * is. Sizes are known without the DOM, so it fits as soon as there is a layout
 * to fit and a canvas to fit it into.
 */
watch(
  [virtualization.version, virtualized, () => canvasSize.value.width, () => canvasSize.value.height],
  () => {
    if (!fitRequested.value || !virtualized.value) return
    if (canvasSize.value.width === 0 || canvasSize.value.height === 0) return
    if (!virtualization.bounds()) return
    fitRequested.value = false
    void fitView()
  },
  { flush: 'post' },
)

/**
 * A view switch is a different graph, so it does earn a refit — the previous
 * viewport describes a layout that is no longer on screen.
 *
 * It also drops the selection: a node selected in one view need not exist in the
 * next, and a selection you cannot see still dims everything around it.
 *
 * The refit waits for the new layout. When both views show the same nodes —
 * the clusters of a far detail level, say — they are measured already and
 * `nodesReady` never flips, so the fit happens here; otherwise the request
 * would linger until some unrelated change, the next rung of the ladder, and
 * throw the map back to the overview then.
 */
watch(view, async () => {
  selectionState.clear()
  clearHighlight()
  if (!props.autoFitView) return
  fitRequested.value = true
  await nextTick()
  await layoutState.whenReady()
  await nextTick()
  if (fitRequested.value && nodesReady.value && !virtualized.value) {
    fitRequested.value = false
    void fitView()
  }
})

/** Overview nodes: the visible ones, with positions already computed. */
const minimapNodes = computed<MiniMapNode[]>(() => {
  if (!props.showMinimap) return []
  const out: MiniMapNode[] = []

  // With regions, the overview is a map of places: the outlines carry the
  // picture, and only what stands outside them — or is under threat — is a dot.
  const regionOf = props.regions?.of
  if (regionOf) {
    const visible = visibleNodeIds.value
    for (const id of collapseState.collapsed.value.nodeIds) {
      if (visible && !visible.has(id)) continue
      const entities = levels.entitiesOf(id)
      const first = entities[0]
      if (!first) continue
      const threat = entities.some((entity) => threatenedIds.value.has(entity.id))
      const region = regionOf(first)
      if (!threat && region !== null && region !== undefined) continue
      const center = levels.centerOf(id)
      if (!center) continue
      out.push({ id, x: center.x, y: center.y, width: 0, height: 0, variant: threat ? 'danger' : 'dot' })
    }
    return out
  }

  for (const id of nodeTemplates.value.keys()) {
    if (!isVisible(id)) continue
    const position = levels.positionOf(id) ?? { x: 0, y: 0 }
    const size = levels.sizeOf(id)
    out.push({
      id,
      x: position.x,
      y: position.y,
      width: size.width,
      height: size.height,
      matched: matchedVisualIds.value.has(id),
      selected: selectionState.isSelected(id),
    })
  }
  return out
})

/**
 * A click on the overview centres the canvas on the point it reports. Instant
 * while dragging across it, so the view follows the pointer instead of lagging
 * a fifth of a second behind.
 */
function focusPoint(point: XY, options?: { instant?: boolean }): void {
  void setCenter(point.x, point.y, { zoom: flowViewport.value.zoom, duration: options?.instant ? 0 : 200 })
}

// Detail levels replace the LOD: clusters already keep the count of things on
// screen low when zoomed out, and a simplified node would drop its label just
// when the level asks for it.
const simplified = computed(
  () => (props.detailLevels?.length ?? 0) === 0 && flowViewport.value.zoom < props.lodThreshold,
)

/** Two-way viewport sync, guarded against an update loop. */
let syncingViewport = false

watch(flowViewport, (next) => {
  if (syncingViewport) return
  const current = viewport.value
  if (current.x === next.x && current.y === next.y && current.zoom === next.zoom) return
  viewport.value = { x: next.x, y: next.y, zoom: next.zoom }
})

watch(viewport, (next) => {
  const current = flowViewport.value
  if (current.x === next.x && current.y === next.y && current.zoom === next.zoom) return
  syncingViewport = true
  void setViewport(next).finally(() => {
    syncingViewport = false
  })
})

const highlightedNodeIds = computed(() => new Set((pathResult.value?.nodeIds ?? []).map(resolveDisplay)))
const highlightedEdgeIds = computed(() => {
  const originals = new Set(pathResult.value?.linkIds)
  const visual = new Set<string>()
  if (originals.size) {
    for (const link of drawnLinks.value) {
      if (
        isAggregatedLink(link) ? link.sourceLinkIds.some((id) => originals.has(id)) : originals.has(link.id)
      ) {
        visual.add(link.id)
      }
    }
  }
  return visual
})

let lastPath: EntityId[] = []
watch(
  pathResult,
  (result) => {
    emit('path-result', result)
    const ids = result?.nodeIds ?? []
    if (ids.length !== lastPath.length || ids.some((id, index) => id !== lastPath[index])) {
      lastPath = [...ids]
      emit('path-change', [...ids])
    }
  },
  { flush: 'sync' },
)

function clearHighlight(): void {
  pathRequest.value = undefined
}

function highlightPath(from: EntityId, to: EntityId, options?: PathOptions): EntityId[] {
  pathRequest.value = { from, to, ...(options ? { options } : {}) }
  return [...(pathResult.value?.nodeIds ?? [])]
}

const nodeElements = new Map<string, HTMLElement>()

function payloadFor(id: string, event: MouseEvent): NodeEventPayload {
  return {
    id,
    entity: graph.value.entities.get(id),
    group: collapseState.groupById.value.get(id),
    event,
  }
}

function onNodeClick(id: string, event: MouseEvent): void {
  // Shift is the primary additive modifier, not just a fallback: on macOS,
  // Ctrl+click is the system's own right-click emulation and is dispatched as
  // `contextmenu` instead of `click` in most browsers, so a handler keyed only
  // on `ctrlKey`/`metaKey` would never see it. Ctrl/Cmd are still honoured for
  // whoever's muscle memory expects them, but Shift is the one that always works.
  const additive = event.shiftKey || event.ctrlKey || event.metaKey

  selectionState.toggle(id, additive)
  selectedEdge.value = undefined

  // A modified click only builds up a selection: someone picking a second node to
  // trace a path to does not want a window over the map for every node they
  // touch, and by the time the pair is chosen the windows would be in the way of
  // the very path they asked for. A plain click still opens one.
  // A group node never gets a window either — there is no entity behind it.
  if (!additive && graph.value.entities.has(id)) openDetail(id)

  emit('node-click', payloadFor(id, event))
}

function onNodeDoubleClick(id: string, event: MouseEvent): void {
  emit('node-dblclick', payloadFor(id, event))
}

function onNodeContextMenu(id: string, event: MouseEvent): void {
  if (props.showContextMenu) openMenu('node', id, event)
  emit('node-context-menu', payloadFor(id, event))
}

function onEdgeContextMenu(id: string, event: MouseEvent): void {
  if (props.showContextMenu) openMenu('link', id, event)
}

function onGroupToggle(groupId: string): void {
  const group = collapseState.groupById.value.get(groupId)
  const nowExpanded = collapseState.toggle(groupId)
  if (nowExpanded) emit('expand', { groupId, group })
  else emit('collapse', { groupId, group })
}

/**
 * The edge last clicked. It stays lit, with its two ends, and everything else
 * steps back — reading one connection is the point of having clicked it.
 */
const selectedEdge = ref<string>()

function onEdgeClick(id: string, event: MouseEvent): void {
  // An aggregated edge stands for several links at once and has no single
  // record to describe, so it opens no window — the click still reports. A
  // bundle of one is still that one link, re-homed onto a cluster.
  const link = (edgeTemplates.value.get(id)?.data as AssetEdgeData | undefined)?.link
  if (!link) return
  const sourceLinkIds = isAggregatedLink(link) ? [...link.sourceLinkIds] : [link.id]
  const single = !isAggregatedLink(link) ? link.id : sourceLinkIds.length === 1 ? sourceLinkIds[0] : undefined
  if (single !== undefined && graph.value.links.has(single)) openLink(single)
  // The node selection stays: in the neighbourhood mode it decides which edges
  // are drawn at all. The edge's own focus outranks it while it lasts.
  selectedEdge.value = id
  emit('edge-click', { id, event, sourceLinkIds, count: sourceLinkIds.length })
}

/** A cluster opens by zooming in on it: its members, at least one rung closer. */
function onClusterClick(id: string, event: MouseEvent): void {
  const cluster = levels.clusterById.value.get(id)
  if (!cluster) return
  emit('cluster-click', { id, cluster, event })
  void zoomToCluster(cluster)
}

/** The button on a node itself: folds its subtree away and back. */
function onToggleSubtree(id: EntityId): void {
  const entity = graph.value.entities.get(id)
  const collapsedNow = collapseState.toggleSubtree(id)
  if (collapsedNow) emit('node-collapse', { id, entity })
  else emit('node-expand', { id, entity })
}

function onPaneClick(event: MouseEvent): void {
  // On the canvas LOD the dots are paint, not elements, so a click on one
  // reaches the pane. It is resolved against the index and treated as a click
  // on that node.
  const hit = canvasLod.value ? lodHitTest(event) : undefined
  if (hit !== undefined) {
    if (collapseState.groupById.value.has(hit)) onGroupToggle(hit)
    else onNodeClick(hit, event)
    return
  }
  const edge = canvasLod.value ? lodEdgeAt(event) : undefined
  if (edge !== undefined) {
    onEdgeClick(edge, event)
    return
  }

  selectionState.clear()
  clearHighlight()
  selectedEdge.value = undefined
  emit('pane-click', event)
}

/** Screen px of slack around a dot, so a node a few pixels across can be hit. */
const LOD_HIT_TOLERANCE_PX = 6

function canvasPoint(event: MouseEvent): XY | undefined {
  const bounds = canvasElement.value?.getBoundingClientRect()
  if (!bounds) return undefined
  const { x, y, zoom } = flowViewport.value
  const scale = zoom > 0 ? zoom : 1
  return {
    x: (event.clientX - bounds.left - x) / scale,
    y: (event.clientY - bounds.top - y) / scale,
  }
}

function lodHitTest(event: MouseEvent): string | undefined {
  const point = canvasPoint(event)
  if (!point) return undefined
  const hit = virtualization.hitTest(point, LOD_HIT_TOLERANCE_PX / flowViewport.value.zoom)
  return hit !== undefined && isVisible(hit) ? hit : undefined
}

function lodEdgeAt(event: MouseEvent): string | undefined {
  const point = canvasPoint(event)
  if (!point) return undefined
  const radius = LOD_HIT_TOLERANCE_PX / flowViewport.value.zoom
  const area = { x: point.x - radius, y: point.y - radius, width: 2 * radius, height: 2 * radius }
  let nearest: string | undefined
  let distance = radius ** 2
  for (const id of virtualization.edgesIn(area)) {
    const edge = edgeTemplates.value.get(id)
    if (!edge) continue
    const a = lodCentre(edge.source)
    const b = lodCentre(edge.target)
    if (!a || !b) continue
    const dx = b.x - a.x
    const dy = b.y - a.y
    const lengthSquared = dx * dx + dy * dy
    const fraction = lengthSquared ? ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared : 0
    const t = Math.min(1, Math.max(0, fraction))
    const squared = (point.x - a.x - t * dx) ** 2 + (point.y - a.y - t * dy) ** 2
    if (squared <= distance) {
      nearest = id
      distance = squared
    }
  }
  return nearest
}

/** A dragged position outranks everything; a relayout will not reset it. */
function onNodeDragStop(event: NodeDragEvent): void {
  for (const node of event.nodes) {
    const position = { x: node.position.x, y: node.position.y }
    layoutState.setManualPosition(node.id, position)
    // Reported per node as well as through `v-model:positions`: saving one
    // moved asset is a different request from saving the whole layout, and an
    // application should not have to diff two objects to find out which.
    emit('node-move', { id: node.id, entity: graph.value.entities.get(node.id), position })
  }
}

const ARROW_VECTORS: Readonly<Record<ArrowDirection, XY>> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
}

/**
 * Moves to a neighbour with the arrow keys.
 *
 * Of all neighbours in the collapsed graph it picks the one whose direction is
 * closest to the arrow's, and only within a half-circle — otherwise "up" could
 * take you to a node that sits to the side, or below.
 */
function onArrowNavigate(id: string, direction: ArrowDirection): void {
  const origin = levels.positionOf(id)
  if (!origin) return

  const vector = ARROW_VECTORS[direction]
  let best: string | undefined
  let bestScore = 0

  for (const link of drawnLinks.value) {
    const neighborId = link.source === id ? link.target : link.target === id ? link.source : undefined
    if (neighborId === undefined) continue

    const target = levels.positionOf(neighborId)
    if (!target) continue

    const dx = target.x - origin.x
    const dy = target.y - origin.y
    const length = Math.hypot(dx, dy)
    if (length === 0) continue

    // Cosine of the angle between the arrow direction and the neighbour.
    const alignment = (dx * vector.x + dy * vector.y) / length
    if (alignment <= 0.35) continue

    if (alignment > bestScore) {
      bestScore = alignment
      best = neighborId
    }
  }

  if (best === undefined) return
  const element = nodeElements.get(best)
  if (element) {
    element.focus()
    return
  }
  // Culled away: bring it on screen first, then focus it once it is mounted.
  const target = best
  void focus(target, { select: false, duration: 0 }).then(() =>
    nextTick(() => nodeElements.get(target)?.focus()),
  )
}

/** Keys typed into a field are text, not shortcuts. */
function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName.toLowerCase()
  return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable
}

function onRootKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    // Escape closes the topmost window rather than clearing the selection: the
    // windows are what covers the map, so they are what the user wants gone first.
    // One per press — closing them all at once is too blunt.
    const topmost = openDetails.value.at(-1)
    if (topmost !== undefined) {
      closeDetail(topmost)
      return
    }
    const topLink = openLinks.value.at(-1)
    if (topLink !== undefined) {
      closeLink(topLink)
      return
    }
    // Then whatever is lit, most specific first.
    if (selectedEdge.value !== undefined) {
      selectedEdge.value = undefined
      return
    }
    if (selection.value.length > 0) {
      selectionState.clear()
      return
    }
    if (selectedMarker.value !== undefined) selectedMarker.value = undefined
    return
  }

  // Zoom from the keyboard, as on any map — but only while nothing is being typed.
  if (!props.showZoomControls || isTyping(event.target) || event.ctrlKey || event.metaKey || event.altKey)
    return
  if (event.key === '+' || event.key === '=') {
    event.preventDefault()
    void zoomIn()
  } else if (event.key === '-') {
    event.preventDefault()
    void zoomOut()
  } else if (event.key === '0') {
    event.preventDefault()
    void fitView()
  }
}

/**
 * Which filter lists are expanded.
 *
 * Component state, not `localStorage`: the package never writes to browser
 * storage. It leaves through `v-model:openFilterGroups` — persisting it across
 * sessions is the application's decision.
 */
const openFilterGroups = defineModel<string[] | undefined>('openFilterGroups', {
  default: undefined,
})

const maxDetailWindows = computed(() => Math.max(0, props.maxDetailsWindows ?? 2))

const windowsLayer = ref<HTMLElement>()

/** The canvas box, for placing a context menu in canvas coordinates. */
const canvasElement = ref<HTMLElement>()

/** Height taken by the consumer's own windows at the top of their layer, in px. */
const customWindowsHeight = ref(0)

/**
 * A custom window counts as occupying the top only while its own top edge is
 * within this band of the layer edge, in px. One dragged to the middle of the
 * canvas must not keep pushing the details windows down.
 */
const TOP_BAND_PX = 24

function measureCustomWindows(): void {
  const layer = windowsLayer.value
  if (!layer) {
    customWindowsHeight.value = 0
    return
  }

  const bounds = layer.getBoundingClientRect()
  const layerTop = bounds.top
  // Top of the corner controls, the overview aside: it hides when the row moves
  // over, and counting it would make the row step back and forth.
  let cornerTop = Number.POSITIVE_INFINITY
  for (const control of cornerEl.value?.children ?? []) {
    if (control.classList.contains('vam-corner__minimap')) continue
    cornerTop = Math.min(cornerTop, control.getBoundingClientRect().top)
  }
  let occupied = 0
  let docked = 0
  for (const child of layer.children) {
    const rect = child.getBoundingClientRect()
    if (rect.height === 0) continue
    if (rect.top - layerTop > TOP_BAND_PX) continue
    occupied = Math.max(occupied, rect.bottom - layerTop)
    // Docked on the right, unfolded and reaching down to the corner row: it
    // covers the controls there, so they move clear of it. A window that ends
    // above them leaves them where they are — the row must not jump on open.
    const atRight = bounds.right - rect.right <= TOP_BAND_PX
    const reachesCorner = rect.bottom > cornerTop - PANEL_GAP
    if (atRight && reachesCorner && !child.classList.contains('vam-window--collapsed')) {
      docked = Math.max(docked, rect.width)
    }
  }

  customWindowsHeight.value = occupied
  customDockedWidth.value = docked
}

/** Width of the consumer's windows docked on the right, unfolded; `0` when none. */
const customDockedWidth = ref(0)

// Measured at start-up and before a window opens: that is when the space
// already taken up top has to be known. A custom window that folds to its bar
// or unfolds again changes that space too, so the layer is watched as well.
onMounted(measureCustomWindows)
watch(openDetails, () => void nextTick(measureCustomWindows))

let windowsObserver: ResizeObserver | undefined
let windowsMutations: MutationObserver | undefined
watch(
  windowsLayer,
  (layer) => {
    windowsObserver?.disconnect()
    windowsMutations?.disconnect()
    windowsObserver = undefined
    windowsMutations = undefined
    if (!layer || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => measureCustomWindows())
    windowsObserver = observer
    const observeAll = (): void => {
      for (const child of layer.children) observer.observe(child)
    }
    observeAll()
    observer.observe(layer)
    // Windows come and go with the application's own state; each newcomer is
    // watched from the moment it is mounted, and its arrival is measured.
    if (typeof MutationObserver !== 'undefined') {
      windowsMutations = new MutationObserver(() => {
        observeAll()
        measureCustomWindows()
      })
      windowsMutations.observe(layer, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class'],
      })
    }
  },
  { flush: 'post' },
)
onScopeDispose(() => {
  windowsObserver?.disconnect()
  windowsMutations?.disconnect()
})

/* ----------------------------------------------------------------- insets -- */

/** Whether the filter panel is open: it covers the left edge of the canvas. */
const filtersOpen = ref(false)

/** Width of docked windows by key: entity and link windows at their home spot. */
const dockedWidths = ref(new Map<string, number>())

function onDockChange(key: string, state: { docked: boolean; width: number }): void {
  const next = new Map(dockedWidths.value)
  if (state.docked && state.width > 0) next.set(key, state.width)
  else next.delete(key)
  dockedWidths.value = next
}

// A window that closes takes its width with it.
watch([openDetails, openLinks], ([details, linkIds]) => {
  const open = new Set([...details.map((id) => `entity:${id}`), ...linkIds.map((id) => `link:${id}`)])
  let changed = false
  const next = new Map(dockedWidths.value)
  for (const key of next.keys()) {
    if (!open.has(key)) {
      next.delete(key)
      changed = true
    }
  }
  if (changed) dockedWidths.value = next
})

/** Height of the bar in the `#bottom` slot. */
const bottomBar = ref<HTMLElement>()
const bottomHeight = ref(0)
let bottomObserver: ResizeObserver | undefined
watch(
  bottomBar,
  (element) => {
    bottomObserver?.disconnect()
    bottomObserver = undefined
    if (!element) {
      bottomHeight.value = 0
      return
    }
    bottomHeight.value = element.offsetHeight
    if (typeof ResizeObserver === 'undefined') return
    bottomObserver = new ResizeObserver(() => {
      bottomHeight.value = bottomBar.value?.offsetHeight ?? 0
    })
    bottomObserver.observe(element)
  },
  { flush: 'post' },
)
onScopeDispose(() => bottomObserver?.disconnect())

/**
 * Height of the bottom-right row — overview, ladder, zoom — exposed as
 * `--vam-corner-height`, so an application window can stop short of it. A
 * window that reaches down to the row pushes it left; one that ends above it
 * does not, so the height changing — the ladder folding — is measured too.
 */
const cornerEl = ref<HTMLElement>()
const cornerHeight = ref(0)
let cornerObserver: ResizeObserver | undefined
watch(
  cornerEl,
  (element) => {
    cornerObserver?.disconnect()
    cornerObserver = undefined
    cornerHeight.value = element?.offsetHeight ?? 0
    if (!element || typeof ResizeObserver === 'undefined') return
    cornerObserver = new ResizeObserver(() => {
      cornerHeight.value = cornerEl.value?.offsetHeight ?? 0
      measureCustomWindows()
    })
    cornerObserver.observe(element)
  },
  { flush: 'post' },
)
onScopeDispose(() => cornerObserver?.disconnect())

/** Gap kept between a panel and the controls beside it, in px. */
const PANEL_GAP = 12
/** The filter panel's width, mirroring `--vam-filter-width`. */
const FILTER_PANEL_WIDTH = 304

/**
 * Room panels take from each side of the canvas, in px.
 *
 * Fits and centring aim at the free middle, and the corner controls move clear
 * of whatever is open — a zoom button under a window cannot be pressed.
 */
const insets = computed(() => {
  let right = customDockedWidth.value > 0 ? customDockedWidth.value + PANEL_GAP : 0
  for (const width of dockedWidths.value.values()) right = Math.max(right, width + PANEL_GAP)
  return {
    left: filtersOpen.value ? FILTER_PANEL_WIDTH + PANEL_GAP : 0,
    right,
    bottom: bottomHeight.value > 0 ? bottomHeight.value + PANEL_GAP : 0,
  }
})

/**
 * Top offsets for the floating windows.
 *
 * `--vam-windows-top` drops the windows below the toolbar when its right slot has
 * anything in it: the map's own controls sit on the left, which a right-aligned
 * window already clears, but application buttons from `#toolbar-right` would be
 * covered and become unclickable.
 *
 * `--vam-details-top` drops the details windows further, below the consumer's own
 * windows, so a newly opened one does not cover, say, a history strip.
 */
const canvasStyle = computed<Record<string, string> | undefined>(() => {
  const style: Record<string, string> = {}

  if (props.showToolbar && slots['toolbar-right']) {
    style['--vam-windows-top'] = 'calc(var(--vam-space-3) + var(--vam-toolbar-height) + var(--vam-space-2))'
    // Restated here: a custom property that refers to another is resolved where
    // it is declared, so the root's `--vam-details-top` still holds the root's
    // windows offset and would put details windows over the toolbar buttons.
    style['--vam-details-top'] = 'var(--vam-windows-top)'
  }

  if (customWindowsHeight.value > 0) {
    style['--vam-details-top'] =
      `calc(var(--vam-windows-top) + ${customWindowsHeight.value}px + var(--vam-space-2))`
  }

  if (cornerHeight.value > 0) style['--vam-corner-height'] = `${cornerHeight.value}px`

  const { left, right, bottom } = insets.value
  if (left > 0) style['--vam-inset-left'] = `${left}px`
  if (right > 0) style['--vam-inset-right'] = `${right}px`
  if (bottom > 0) style['--vam-inset-bottom'] = `${bottom}px`

  if (props.nodeScaling === 'screen') {
    const zoom = flowViewport.value.zoom > 0 ? flowViewport.value.zoom : 1
    style['--vam-node-scale'] = String(1 / zoom)
  }

  if (canvasSize.value.height > 0) style['--vam-canvas-height'] = `${canvasSize.value.height}px`

  // Room the legend leaves for the corner row, so the two never overlap.
  let reserve = 0
  if (props.showMinimap && right === 0) reserve += 208
  if (props.showDetailLadder && (props.detailLevels?.length ?? 0) > 0) reserve += 166
  if (props.showZoomControls) reserve += 48
  if (reserve > 0) style['--vam-legend-reserve'] = `${reserve + PANEL_GAP}px`

  return Object.keys(style).length > 0 ? style : undefined
})

/**
 * Opens a window for an entity.
 *
 * An already open window is raised rather than duplicated. In `'replace'` mode
 * a plain click swaps whatever was open for this node, so clicking around the
 * map reads one node at a time instead of burying it under windows; `newWindow`
 * is the context menu asking for another one regardless. Once the limit is
 * reached the oldest closes — silently ignoring the click would be worse, as the
 * user would read it as the map not responding.
 */
function openDetail(id: EntityId, options?: { newWindow?: boolean }): void {
  if (!props.showDetailsPanel || maxDetailWindows.value === 0) return

  const stacking = options?.newWindow === true || props.detailsMode === 'stack'

  if (!stacking) {
    // Already the only window open: nothing to do, and reassigning would reset
    // the window's dragged position for no reason.
    if (openDetails.value.length === 1 && openDetails.value[0] === id) return
    openDetails.value = [id]
    shareCap('details', 1)
    return
  }

  const rest = openDetails.value.filter((candidate) => candidate !== id)
  const next = [...rest, id]
  const kept = next.length > maxDetailWindows.value ? next.slice(next.length - maxDetailWindows.value) : next
  openDetails.value = kept
  shareCap('details', kept.length)
}

/**
 * Entity and connection windows share one cap: they sit in the same corner. The
 * kind just opened keeps its windows; the other kind gives up its oldest ones.
 * With a cap of one, a connection clicked after a node replaces its window.
 */
function shareCap(kept: 'details' | 'links', keptCount: number): void {
  // The kept list's new length comes in as an argument: under `v-model` the
  // model still reads the old value until the parent passes the new one back.
  const other = kept === 'details' ? openLinks.value : openDetails.value
  const over = keptCount + other.length - maxDetailWindows.value
  if (over <= 0) return
  const trimmed = other.slice(Math.min(over, other.length))
  if (kept === 'details') openLinks.value = trimmed
  else openDetails.value = trimmed
}

function closeDetail(id: EntityId): void {
  if (!openDetails.value.includes(id)) return
  openDetails.value = openDetails.value.filter((candidate) => candidate !== id)
}

/**
 * Opens a connection window.
 *
 * Follows `detailsMode` the same way entity windows do, and shares the same cap:
 * the two kinds of window sit in the same corner and compete for the same space.
 */
function openLink(id: string, options?: { newWindow?: boolean }): void {
  if (!props.showDetailsPanel || maxDetailWindows.value === 0) return

  const stacking = options?.newWindow === true || props.detailsMode === 'stack'

  if (!stacking) {
    if (openLinks.value.length === 1 && openLinks.value[0] === id) return
    openLinks.value = [id]
    shareCap('links', 1)
    return
  }

  const rest = openLinks.value.filter((candidate) => candidate !== id)
  const next = [...rest, id]
  const kept = next.length > maxDetailWindows.value ? next.slice(next.length - maxDetailWindows.value) : next
  openLinks.value = kept
  shareCap('links', kept.length)
}

function closeLink(id: string): void {
  if (!openLinks.value.includes(id)) return
  openLinks.value = openLinks.value.filter((candidate) => candidate !== id)
  // A link abandoned before its first save leaves with its window: it was never
  // in the data, and keeping the id around would reopen an empty form later.
  if (pendingLinkId.value === id) pendingLinkId.value = undefined
  // Closing the window of the clicked edge puts the map back as it was.
  const lit = selectedEdge.value
  if (lit !== undefined) {
    const link = (edgeTemplates.value.get(lit)?.data as AssetEdgeData | undefined)?.link
    const originals = link ? (isAggregatedLink(link) ? link.sourceLinkIds : [link.id]) : []
    if (lit === id || originals.includes(id)) selectedEdge.value = undefined
  }
}

/**
 * Caption for a window's title bar.
 *
 * `undefined` leaves the window to fall back to `entity.label`, which is also
 * what a function returning nothing usable means.
 */
function detailsTitleOf(entity: AssetEntity<E>): string | undefined {
  const title = props.detailsTitle
  if (title === undefined) return undefined
  return typeof title === 'function' ? title(entity) : title
}

/** Entities of the open windows; ones that leave the data drop out by themselves. */
const detailWindows = computed(() =>
  openDetails.value
    .map((id) => graph.value.entities.get(id))
    .filter((entity): entity is AssetEntity<E> => entity !== undefined),
)

/**
 * Links of the open connection windows.
 *
 * A link drawn but not yet accepted by the application is not in the graph, so
 * it is carried separately until it either arrives in `links` or is abandoned.
 */
const linkWindows = computed<AssetLink<L>[]>(() =>
  openLinks.value
    .map((id) => graph.value.links.get(id) ?? (pendingLinkId.value === id ? pendingLink.value : undefined))
    .filter((link): link is AssetLink<L> => link !== undefined),
)

/* ------------------------------------------------------------------ menus -- */

type MenuTarget = { kind: 'node' | 'link'; id: string; x: number; y: number }

const menu = shallowRef<MenuTarget | undefined>(undefined)

function openMenu(kind: 'node' | 'link', id: string, event: MouseEvent): void {
  // Suppressing the browser menu is only justified once ours is actually going
  // to appear, which is why this sits here and not in the node component.
  event.preventDefault()
  event.stopPropagation()

  const bounds = canvasElement.value?.getBoundingClientRect()
  menu.value = {
    kind,
    id,
    // Canvas-relative: the menu is positioned inside the canvas, so it stays
    // put if the page scrolls under it.
    x: event.clientX - (bounds?.left ?? 0),
    y: event.clientY - (bounds?.top ?? 0),
  }
}

function closeMenu(): void {
  menu.value = undefined
}

/** Rows of the open menu, resolved against what the target actually is. */
const menuItems = computed<ContextMenuItem[]>(() => {
  const target = menu.value
  if (!target) return []

  if (target.kind === 'node') {
    // A group node has no entity behind it, so neither item applies to it.
    if (!graph.value.entities.has(target.id)) return []
    const items: ContextMenuItem[] = [{ id: 'open-new', label: t.value('menu.openInNewWindow') }]
    if (props.editable) items.push({ id: 'delete', label: t.value('menu.delete'), danger: true })
    return items
  }

  const items: ContextMenuItem[] = [{ id: 'open-new', label: t.value('menu.openDetails') }]
  if (props.editable) items.push({ id: 'delete', label: t.value('menu.deleteLink'), danger: true })
  return items
})

function onMenuSelect(action: string): void {
  const target = menu.value
  closeMenu()
  if (!target) return

  if (action === 'open-new') {
    if (target.kind === 'node') openDetail(target.id, { newWindow: true })
    else openLink(target.id, { newWindow: true })
    return
  }

  if (action === 'delete') confirming.value = { kind: target.kind, id: target.id }
}

/* --------------------------------------------------------------- deleting -- */

const confirming = shallowRef<{ kind: 'node' | 'link'; id: string } | undefined>(undefined)

const confirmText = computed(() => {
  const target = confirming.value
  if (!target) return undefined

  if (target.kind === 'node') {
    const entity = graph.value.entities.get(target.id)
    return {
      title: t.value('confirm.deleteEntity.title'),
      body: t.value('confirm.deleteEntity.body', { label: entity?.label ?? target.id }),
    }
  }

  const link = graph.value.links.get(target.id)
  return {
    title: t.value('confirm.deleteLink.title'),
    body: t.value('confirm.deleteLink.body', {
      source: graph.value.entities.get(link?.source ?? '')?.label ?? link?.source ?? '—',
      target: graph.value.entities.get(link?.target ?? '')?.label ?? link?.target ?? '—',
    }),
  }
})

function onConfirmDelete(): void {
  const target = confirming.value
  confirming.value = undefined
  if (!target) return

  if (target.kind === 'node') {
    // Its window goes first: leaving one open over a node that no longer exists
    // would show a record the application has just been told to drop.
    closeDetail(target.id)
    selectionState.deselect(target.id)
    emit('entity-delete', { id: target.id, entity: graph.value.entities.get(target.id) })
    return
  }

  closeLink(target.id)
  emit('link-delete', { id: target.id, link: graph.value.links.get(target.id) })
}

/* ---------------------------------------------------------------- editing -- */

/**
 * Link fields offered when the consumer declares none.
 *
 * Type, label and speed: the shape almost every link has. The type is a select
 * over the declared `linkTypes`, so the two features stay in step without the
 * consumer wiring them together.
 */
const resolvedLinkFields = computed<FieldDef[]>(() => {
  // `editable` gates first: declaring fields describes a form, it does not ask
  // for one. Without it there is no edit button, however many fields are named.
  if (!props.editable) return []
  if (props.linkFields) return props.linkFields

  return [
    {
      key: 'type',
      label: t.value('link.type'),
      type: 'select',
      options: activeLinkTypes.value.map((type) => ({ value: type.id, label: type.label ?? type.id })),
    },
    { key: 'label', label: t.value('details.title') },
    { key: 'meta.speed', label: t.value('link.speed') },
  ]
})

/**
 * Entity fields offered when the consumer declares none.
 *
 * The same courtesy links get: `editable` on its own is enough to put a working
 * Edit button on both windows, instead of one kind of record being editable out
 * of the box and the other silently not.
 *
 * Only the two fields the package actually knows the meaning of. `status` is a
 * select over the statuses the consumer already named in
 * `themeConfig.statusColors`, and falls back to free text when they named none —
 * offering an empty dropdown would be worse than offering a box to type in.
 * Anything in `meta` needs `entityFields`, since the package cannot guess either
 * the names or which of them matter.
 */
const entityFields = computed<FieldDef[]>(() => {
  if (!props.editable) return []
  if (props.entityFields) return props.entityFields

  const statuses = Object.keys(props.themeConfig?.statusColors ?? {})

  return [
    { key: 'label', label: t.value('details.title') },
    {
      key: 'status',
      label: t.value('details.status'),
      ...(statuses.length > 0
        ? { type: 'select' as const, options: statuses.map((status) => ({ value: status })) }
        : {}),
    },
  ]
})

function onEntitySave(entity: AssetEntity<E>): void {
  emit('entity-update', { id: entity.id, entity })
}

function onLinkSave(link: AssetLink<L>): void {
  // The first save of a drawn link is what brings it into being; after that it
  // is an ordinary update and the map stops carrying it.
  if (pendingLinkId.value === link.id) {
    pendingLinkId.value = undefined
    pendingLink.value = undefined
    emit('link-create', { link, source: link.source, target: link.target })
    return
  }
  emit('link-update', { id: link.id, link })
}

/* --------------------------------------------------------- drawing a link -- */

/** A link drawn on the canvas but not yet accepted into `links`. */
const pendingLink = shallowRef<AssetLink<L> | undefined>(undefined)
const pendingLinkId = shallowRef<string | undefined>(undefined)

/**
 * Vue Flow reports a completed drag between two handles.
 *
 * The candidate is given the current view's layer so it is visible in the view
 * it was drawn in — a new link that immediately disappears because it belongs to
 * no layer is the obvious trap here.
 */
function onConnect(connection: {
  source?: string | null
  target?: string | null
  sourceHandle?: string | null
  targetHandle?: string | null
}): void {
  const { source, target, sourceHandle, targetHandle } = connection
  if (!source || !target || source === target) return

  const id = `vam-link-${source}-${target}-${Date.now()}`
  const link = {
    id,
    source,
    target,
    layers: view.value ? [view.value.id] : [],
    // Carried through when the node draws more than one handle: which two were
    // joined is the whole content of the gesture, and it cannot be recovered
    // from the pair of node ids afterwards.
    ...(sourceHandle ? { sourceHandle } : {}),
    ...(targetHandle ? { targetHandle } : {}),
  } as AssetLink<L>

  // With no window to fill in — details switched off, or the cap set to zero —
  // the link is reported as drawn and that is the whole gesture. Holding it
  // pending would mean waiting for a save that can never be asked for, and the
  // drag would vanish without a word.
  if (!props.showDetailsPanel || maxDetailWindows.value === 0) {
    emit('link-create', { link, source, target })
    return
  }

  pendingLink.value = link
  pendingLinkId.value = id
  openLink(id, { newWindow: true })
}

const activeLayers = computed(() => (view.value ? [view.value.id] : undefined))

watch(
  [selection, () => props.autoPath],
  ([ids, enabled], previous) => {
    if (!enabled && !previous?.[1]) return
    const [from, to] = ids
    if (enabled && ids.length === 2 && from !== undefined && to !== undefined) {
      highlightPath(from, to)
    } else {
      clearHighlight()
    }
  },
  { immediate: true },
)

const selectionFocusIds = computed(
  () => new Set(Array.from(selectedNeighborhood.value?.entityIds ?? [], resolveDisplay)),
)

const selectionFocusActive = computed(() => selectionFocusIds.value.size > 0)

/** The marked entities plus everything they capture. */
const infectedIds = computed<ReadonlySet<EntityId>>(() => {
  const marked = props.infected
  if (!marked || marked.length === 0) return new Set()

  const options = props.infectionOptions
  const layers = options?.layers ?? activeLayers.value
  const spread = new Set<EntityId>()

  for (const id of marked) {
    for (const affected of blastRadius(graph.value, id, {
      direction: options?.direction ?? 'downstream',
      ...(options?.maxDepth !== undefined ? { maxDepth: options.maxDepth } : {}),
      ...(layers ? { layers } : {}),
    })) {
      spread.add(affected)
    }
  }
  return spread
})

const infectedVisualIds = computed<ReadonlySet<string>>(() => {
  const visual = new Set<string>()
  for (const id of infectedIds.value) visual.add(resolveDisplay(id))
  return visual
})

const infectionSourceIds = computed<ReadonlySet<string>>(() => {
  const sources = new Set<string>()
  for (const id of props.infected ?? []) sources.add(resolveDisplay(id))
  return sources
})

/**
 * An edge counts as infected only when both of its ends are.
 *
 * One infected end means the spread did not reach across it — direction or layer
 * did not allow it — so colouring it would mark the very link the capture did
 * **not** travel along.
 */
const infectedEdgeIds = computed<ReadonlySet<string>>(() => {
  const edges = new Set<string>()
  if (infectedVisualIds.value.size === 0) return edges

  for (const link of drawnLinks.value) {
    if (infectedVisualIds.value.has(link.source) && infectedVisualIds.value.has(link.target)) {
      edges.add(link.id)
    }
  }
  return edges
})

/**
 * Drawn nodes standing for a threatened entity: the entity itself, or a group
 * holding it. A node whose folded branch hides one is not itself under threat —
 * its "+N" badge says so instead.
 */
const threatDisplayIds = computed<ReadonlySet<string>>(() => {
  const out = new Set<string>()
  for (const id of threatenedIds.value) {
    const display = resolveDisplay(id)
    if (display === id || !graph.value.entities.has(display)) out.add(display)
  }
  return out
})

/** Nodes whose folded branch hides a threatened entity. */
const threatHiddenIn = computed<ReadonlySet<string>>(() => {
  const out = new Set<string>()
  for (const id of threatenedIds.value) {
    const display = resolveDisplay(id)
    if (display !== id && graph.value.entities.has(display)) out.add(display)
  }
  return out
})

/** Edges with an end under threat: the line carries the alarm too. */
const threatEdgeIds = computed<ReadonlySet<string>>(() => {
  const edges = new Set<string>()
  if (threatDisplayIds.value.size === 0) return edges
  for (const link of drawnLinks.value) {
    if (threatDisplayIds.value.has(link.source) || threatDisplayIds.value.has(link.target)) edges.add(link.id)
  }
  return edges
})

/** Drawn nodes every entity of which is faded. */
const fadedDisplayIds = computed<ReadonlySet<string>>(() => {
  const faded = new Set(props.faded ?? [])
  const out = new Set<string>()
  if (faded.size === 0) return out
  // A drawn node is faded only when nothing behind it is current: a cluster
  // with one asset that exists still stands.
  const partlyCurrent = new Set<string>()
  for (const id of filteredProjection.value.entityIds) {
    const display = resolveDisplay(id)
    if (faded.has(id)) out.add(display)
    else partlyCurrent.add(display)
  }
  for (const id of partlyCurrent) out.delete(id)
  return out
})

const fadedEdgeIds = computed<ReadonlySet<string>>(() => {
  const edges = new Set<string>()
  if (fadedDisplayIds.value.size === 0) return edges
  for (const link of drawnLinks.value) {
    if (fadedDisplayIds.value.has(link.source) || fadedDisplayIds.value.has(link.target)) edges.add(link.id)
  }
  return edges
})

/** The marker in effect — hovered or pinned — and its members, mapped onto what is drawn. */
const markerFocusIds = computed<ReadonlySet<string>>(() => {
  if (markerState.activeMarker.value === undefined) return new Set()
  const focus = new Set<string>()
  for (const id of markerState.memberIds.value) focus.add(resolveDisplay(id))
  return focus
})

const markerFocusActive = computed(() => markerState.activeMarker.value !== undefined)

/** A kind of connection pointed at in the legend. */
const hoveredLinkType = ref<string>()

/** Original link types of a drawn edge: its own, or every kind in a bundle. */
function typesOf(link: CollapsedLink<unknown>): readonly string[] {
  if (isAggregatedLink(link) && link.typeCounts) return Object.keys(link.typeCounts)
  return link.type !== undefined ? [link.type] : []
}

/** Edges of the hovered kind, and the nodes at their ends. */
const linkTypeFocus = computed(() => {
  const type = hoveredLinkType.value
  if (type === undefined) return undefined
  const edgeIds = new Set<string>()
  const nodeIds = new Set<string>()
  for (const link of drawnLinks.value) {
    if (!typesOf(link).includes(type)) continue
    edgeIds.add(link.id)
    nodeIds.add(link.source)
    nodeIds.add(link.target)
  }
  return { edgeIds, nodeIds }
})

/** The clicked edge and its two ends. */
const edgeFocus = computed(() => {
  const id = selectedEdge.value
  if (id === undefined) return undefined
  const edge = edgeTemplates.value.get(id)
  if (!edge) return undefined
  return { edgeId: id, nodeIds: new Set([edge.source, edge.target]) }
})

// The clicked edge goes when it leaves the map — a new level, a filter.
watch(edgeTemplates, (templates) => {
  if (selectedEdge.value !== undefined && !templates.has(selectedEdge.value)) selectedEdge.value = undefined
})

const dimmedNode = (id: string): boolean => {
  // Priority order. Hovering a dot is the most recent and shortest-lived action,
  // so while the pointer rests on one, membership is what gets shown; a kind of
  // connection pointed at in the legend comes next. Then a clicked edge, then
  // search: while it is active it decides what stands out. Selection comes last,
  // since it outlives all of them.
  if (highlightedNodeIds.value.has(id)) return false
  if (markerFocusActive.value) return !markerFocusIds.value.has(id)
  const byType = linkTypeFocus.value
  if (byType) return !byType.nodeIds.has(id)
  const byEdge = edgeFocus.value
  if (byEdge) return !byEdge.nodeIds.has(id)
  if (filterState.highlighting.value) return !matchedVisualIds.value.has(id)
  if (selectionFocusActive.value) return !selectionFocusIds.value.has(id)
  return false
}

const dimmedEdgeIds = computed<ReadonlySet<string>>(() => {
  const edges = new Set<string>()
  const links = drawnLinks.value

  if (markerFocusActive.value) {
    for (const link of links) {
      const inside = markerFocusIds.value.has(link.source) && markerFocusIds.value.has(link.target)
      if (!inside) edges.add(link.id)
    }
    return edges
  }

  const byType = linkTypeFocus.value
  if (byType) {
    for (const link of links) if (!byType.edgeIds.has(link.id)) edges.add(link.id)
    return edges
  }

  const byEdge = edgeFocus.value
  if (byEdge) {
    for (const link of links) if (link.id !== byEdge.edgeId) edges.add(link.id)
    return edges
  }

  if (filterState.highlighting.value) {
    const matched = matchedVisualIds.value
    for (const link of links) {
      // A link dims only when both ends do: one matching end keeps it visible.
      if (!matched.has(link.source) && !matched.has(link.target)) edges.add(link.id)
    }
    return edges
  }

  if (selectionFocusActive.value) {
    for (const link of links) {
      const inside = selectionFocusIds.value.has(link.source) && selectionFocusIds.value.has(link.target)
      if (!inside) edges.add(link.id)
    }
  }

  return edges
})

/**
 * Edges that touch what is in focus: drawn at full strength and a little
 * heavier, in their own colour — the selected node's links, the hovered kind,
 * the pinned network's.
 */
const relatedEdgeIds = computed<ReadonlySet<string>>(() => {
  const edges = new Set<string>()
  const links = drawnLinks.value

  if (markerFocusActive.value) {
    for (const link of links) {
      if (markerFocusIds.value.has(link.source) && markerFocusIds.value.has(link.target)) edges.add(link.id)
    }
    return edges
  }
  const byType = linkTypeFocus.value
  if (byType) return byType.edgeIds
  if (edgeFocus.value) return edges

  const selected = new Set(Array.from(selection.value, resolveDisplay))
  if (selected.size === 0) return edges
  for (const link of links) {
    if (selected.has(link.source) || selected.has(link.target)) edges.add(link.id)
  }
  return edges
})

/* ---------------------------------------------------------------- labels -- */

/**
 * Whether a node's label plate is drawn.
 *
 * `labelMinZoom` decides by zoom; whatever is selected, hovered, matched, on a
 * traced path or under threat keeps its name regardless — those are the nodes
 * someone is reading right now. A cluster's caption follows its level.
 */
function isLabelForced(id: string): boolean {
  if (selectionState.isSelected(id) || hoveredNode.value === id) return true
  if (threatDisplayIds.value.has(id) || highlightedNodeIds.value.has(id)) return true
  if (filterState.highlighting.value && matchedVisualIds.value.has(id)) return true
  return edgeFocus.value?.nodeIds.has(id) === true
}

/** Zoom from which a drawn node's label is wanted at all. */
function labelThreshold(id: string): number {
  const rule = props.labelMinZoom
  if (rule === undefined) return 0
  if (typeof rule === 'number') return rule
  const entity = graph.value.entities.get(id)
  return entity ? rule(entity as AssetEntity<E>) : 0
}

/** Rough width of a line of label text, in px: the face is set at 12px. */
const LABEL_CHAR_PX = 6.6
const LABEL_LINE_PX = 17
const LABEL_PAD_PX = 10

/**
 * Labels that fit, placed greedily so none covers another or a circle.
 *
 * Worked out in screen px against what is mounted, once per frame of a zoom or
 * pan — a few hundred rectangles in a grid. Only with `labelMinZoom`: without
 * it every label is drawn, as before.
 */
const labelPlacement = computed<ReadonlySet<string> | undefined>(() => {
  if (props.labelMinZoom === undefined) return undefined
  const { x: vx, y: vy, zoom } = flowViewport.value
  const area = freeArea()
  const scale = props.nodeScaling === 'screen' ? 1 : zoom
  const ids = virtualized.value ? virtualization.visible.value.nodeIds : [...nodeTemplates.value.keys()]

  const candidates: LabelCandidate[] = []
  const obstacles: LabelObstacle[] = []
  for (const id of ids) {
    if (!isVisible(id)) continue
    const position = levels.positionOf(id)
    if (!position) continue
    const diameter = diameterOf(id)
    const cx = (position.x + NODE_LABEL_WIDTH / 2) * zoom + vx
    const cy = (position.y + diameter / 2) * zoom + vy
    if (cx < -200 || cy < -200 || cx > area.width + 200 || cy > area.height + 200) continue
    const radius = (diameter / 2) * scale
    obstacles.push({ id, x: cx - radius, y: cy - radius, width: radius * 2, height: radius * 2 })

    const cluster = levels.clusterById.value.get(id)
    const forced = isLabelForced(id)
    if (!cluster && !forced && zoom < labelThreshold(id)) continue
    if (cluster && !cluster.showLabel) continue

    const entity = graph.value.entities.get(id)
    const lines = cluster
      ? [cluster.label]
      : [entity?.label ?? id, ...sublabelsOf(id).map((item) => item.text)]
    const longest = lines.reduce((max, line) => Math.max(max, line.length), 0)
    const width = (longest * LABEL_CHAR_PX + LABEL_PAD_PX) * scale
    const height = (lines.length * LABEL_LINE_PX + 6) * scale
    // Closer to the selection, and higher up the hierarchy, wins the space.
    const related = selectionFocusIds.value.has(id) ? 10 : 0
    const priority = cluster ? 70 : 60 - labelThreshold(id) * 10 + related
    candidates.push({
      id,
      x: cx - width / 2,
      y: cy + radius + NODE_LABEL_GAP * scale,
      width,
      height,
      priority,
      forced,
    })
  }
  return placeLabels(candidates, obstacles)
})

function isLabelShown(id: string): boolean {
  if (props.labelMinZoom === undefined) return true
  if (isLabelForced(id)) return true
  return labelPlacement.value?.has(id) ?? true
}

/* -------------------------------------------------------------- canvas LOD -- */

/** Smallest dot radius on screen, in px: below this a node stops being visible at all. */
const LOD_MIN_RADIUS_PX = 1.5

/**
 * Everything the canvas shows, as one value: a change in any of it repaints.
 *
 * Read only while the canvas is up, so a DOM-rendered map pays nothing for it.
 */
const lodRevision = computed(() => {
  if (!canvasLod.value) return undefined
  return [
    virtualization.version.value,
    nodeTemplates.value,
    edgeTemplates.value,
    filteredProjection.value.entityIds,
    shownMatchedIds.value,
    selection.value,
    highlightedNodeIds.value,
    highlightedEdgeIds.value,
    dimmedEdgeIds.value,
    selectionFocusIds.value,
    markerFocusIds.value,
    infectedVisualIds.value,
    theme.value,
    props.themeConfig,
    activeLinkTypes.value,
  ]
})

function circleOf(id: string): number {
  return graph.value.parentOf.get(id) === null ? NODE_CIRCLE_ROOT : NODE_CIRCLE
}

function lodCentre(id: string): XY | undefined {
  const rect = virtualization.rectOf(id)
  return rect ? { x: rect.x + rect.width / 2, y: rect.y + circleOf(id) / 2 } : undefined
}

/** Draw visible templates with the same state as SVG. Batch strokes and fills by colour. */
function paintLod(context: CanvasRenderingContext2D, token: (name: string) => string): void {
  const { nodeIds, edgeIds } = virtualization.onScreen()
  const zoom = flowViewport.value.zoom > 0 ? flowViewport.value.zoom : 1

  const strokes = new Map<string, number[]>()
  for (const edgeId of edgeIds) {
    const ends = virtualization.endsOf(edgeId)
    if (!ends || !edgeTemplates.value.has(edgeId)) continue
    const from = lodCentre(ends[0])
    const to = lodCentre(ends[1])
    if (!from || !to) continue

    const link = (edgeTemplates.value.get(edgeId)?.data as AssetEdgeData | undefined)?.link
    const color = highlightedEdgeIds.value.has(edgeId)
      ? token('--vam-edge-active')
      : infectedEdgeIds.value.has(edgeId)
        ? token('--vam-infected-edge')
        : dimmedEdgeIds.value.has(edgeId)
          ? token('--vam-edge-dimmed')
          : (linkTypeById.value.get(link?.type ?? '')?.color ?? token('--vam-edge'))

    let segments = strokes.get(color)
    if (!segments) {
      segments = []
      strokes.set(color, segments)
    }
    segments.push(from.x, from.y, to.x, to.y)
  }

  context.lineWidth = 1 / zoom
  for (const [color, segments] of strokes) {
    context.strokeStyle = color
    context.beginPath()
    for (let index = 0; index < segments.length; index += 4) {
      context.moveTo(segments[index] ?? 0, segments[index + 1] ?? 0)
      context.lineTo(segments[index + 2] ?? 0, segments[index + 3] ?? 0)
    }
    context.stroke()
  }

  const fills = new Map<string, number[]>()
  for (const id of nodeIds) {
    if (!isVisible(id)) continue
    const centre = lodCentre(id)
    if (!centre) continue

    const data = nodeTemplates.value.get(id)?.data as AssetNodeData | undefined
    const status = data?.variant === 'entity' ? data.entity.status : undefined
    const color = selectionState.isSelected(id)
      ? token('--vam-accent')
      : highlightedNodeIds.value.has(id)
        ? token('--vam-edge-active')
        : infectedVisualIds.value.has(id)
          ? token('--vam-infected-border')
          : matchedVisualIds.value.has(id)
            ? token('--vam-highlight')
            : data?.variant === 'group'
              ? token('--vam-fg-subtle')
              : (props.themeConfig?.statusColors?.[status ?? ''] ?? token('--vam-fg-muted'))
    // Alpha rides along in the key, so dimmed and lit dots of one colour are
    // still two batches.
    const key = `${dimmedNode(id) ? 'd' : 'l'}${color}`

    let dots = fills.get(key)
    if (!dots) {
      dots = []
      fills.set(key, dots)
    }
    dots.push(centre.x, centre.y, Math.max(circleOf(id) / 2, LOD_MIN_RADIUS_PX / zoom))
  }

  for (const [key, dots] of fills) {
    context.globalAlpha = key.startsWith('d') ? 0.25 : 1
    context.fillStyle = key.slice(1)
    context.beginPath()
    for (let index = 0; index < dots.length; index += 3) {
      const x = dots[index] ?? 0
      const y = dots[index + 1] ?? 0
      const radius = dots[index + 2] ?? 0
      context.moveTo(x + radius, y)
      context.arc(x, y, radius, 0, Math.PI * 2)
    }
    context.fill()
  }
  context.globalAlpha = 1
}

/* ------------------------------------------------------ clusters, markers -- */

/** Search hits per cluster, for the badge on it. */
const clusterMatchCounts = computed(() => {
  const counts = new Map<string, number>()
  if (!filterState.highlighting.value || levels.clusterById.value.size === 0) return counts
  for (const id of shownMatchedIds.value) {
    const display = resolveDisplay(id)
    if (levels.clusterById.value.has(display)) counts.set(display, (counts.get(display) ?? 0) + 1)
  }
  return counts
})

/**
 * Arcs of a cluster's ring: the consumer's split, or members by status in the
 * status colours — the part of a cluster that is down must show.
 */
function clusterRingOf(cluster: MapCluster): readonly ClusterRingSegment[] {
  const members: AssetEntity[] = []
  for (const id of cluster.entityIds) {
    const entity = graph.value.entities.get(id)
    if (entity) members.push(entity as AssetEntity)
  }
  if (props.clusterRing) return props.clusterRing(members, { view: view.value })

  const counts = new Map<string, number>()
  for (const member of members) {
    const color = (member.status ? props.themeConfig?.statusColors?.[member.status] : undefined) ?? ''
    counts.set(color, (counts.get(color) ?? 0) + 1)
  }
  return [...counts].map(([color, value]) => ({ value, color: color || 'var(--vam-cluster-ring-off)' }))
}

function toggleMarker(markerId: string): void {
  selectedMarker.value = selectedMarker.value === markerId ? undefined : markerId
}

/** Markers that have members on the map right now, for the legend. */
const visibleMarkers = computed(() => {
  const scope = filteredProjection.value.entityIds
  return markerState.resolved.value
    .map((marker) => {
      let count = 0
      for (const id of markerState.membersOf(marker.id)) if (scope.has(id)) count += 1
      return { marker, count }
    })
    .filter((entry) => entry.count > 0)
})

const pinnedMarker = computed(() => {
  const id = selectedMarker.value
  if (id === undefined) return undefined
  return visibleMarkers.value.find((entry) => entry.marker.id === id) ?? undefined
})

/* ---------------------------------------------------------------- tooltip -- */

const tooltip = shallowRef<{ kind: 'node' | 'edge' | 'marker'; id: string; x: number; y: number }>()

function onHover(
  target: { kind: 'node' | 'edge' | 'marker'; id: string } | undefined,
  event?: MouseEvent,
): void {
  if (!target) {
    hoveredNode.value = undefined
    tooltip.value = undefined
    return
  }
  if (target.kind === 'node') hoveredNode.value = target.id
  if (!props.showTooltips) return
  const bounds = canvasElement.value?.getBoundingClientRect()
  const previous = tooltip.value
  const x = event && bounds ? event.clientX - bounds.left : (previous?.x ?? 0)
  const y = event && bounds ? event.clientY - bounds.top : (previous?.y ?? 0)
  tooltip.value = { kind: target.kind, id: target.id, x, y }
}

/** Caption of a drawn node: an entity's label, a group's bucket, a cluster's name. */
function captionOf(id: string): string {
  const entity = graph.value.entities.get(id)
  if (entity) return entity.label
  const cluster = levels.clusterById.value.get(id)
  if (cluster) return cluster.label
  const group = collapseState.groupById.value.get(id)
  return group?.bucket ?? id
}

/** What the tooltip describes, resolved from what the pointer is over. */
const tooltipTarget = computed<MapTooltipTarget<E, L> | undefined>(() => {
  const hovered = tooltip.value
  if (!hovered) return undefined
  if (hovered.kind === 'marker') {
    const marker = markerState.resolved.value.find((candidate) => candidate.id === hovered.id)
    if (!marker) return undefined
    const entry = visibleMarkers.value.find((candidate) => candidate.marker.id === hovered.id)
    return {
      kind: 'marker',
      id: hovered.id,
      marker,
      count: entry?.count ?? 0,
      pinned: selectedMarker.value === hovered.id,
    }
  }
  if (hovered.kind === 'edge') {
    const link = (edgeTemplates.value.get(hovered.id)?.data as AssetEdgeData | undefined)?.link
    if (!link) return undefined
    return {
      kind: 'edge',
      id: hovered.id,
      link: link as CollapsedLink<L>,
      sourceLabel: captionOf(link.source),
      targetLabel: captionOf(link.target),
      count: isAggregatedLink(link) ? link.count : 1,
    }
  }
  const entity = graph.value.entities.get(hovered.id)
  if (entity) return { kind: 'node', id: hovered.id, entity: entity as AssetEntity<E> }
  const cluster = levels.clusterById.value.get(hovered.id)
  if (cluster) {
    const members = cluster.entityIds
      .map((id) => graph.value.entities.get(id))
      .filter((member): member is NonNullable<typeof member> => member !== undefined) as AssetEntity<E>[]
    return { kind: 'cluster', id: hovered.id, cluster, members }
  }
  const group = collapseState.groupById.value.get(hovered.id)
  if (group) {
    const members = group.memberIds
      .map((id) => graph.value.entities.get(id))
      .filter((member): member is NonNullable<typeof member> => member !== undefined) as AssetEntity<E>[]
    return { kind: 'group', id: hovered.id, group, members }
  }
  return undefined
})

const context: MapContext = {
  t: (key, params) => t.value(key, params),
  graph,
  projection: displayProjection,
  showSublabels,
  simplified,
  showNodeStatus: computed(() => props.showNodeStatus),
  showNodeToggle: computed(() => props.showNodeToggle),
  showNodeLabel: computed(() => props.showNodeLabel),
  sublabelsOf,
  // Cast: `defineSlots` narrows `useSlots()` to `AssetMapSlots`, while lookup by
  // an arbitrary name needs an indexable object. This is the only place that
  // widening to `Record` is required.
  slot: (name) => (slots as Record<string, Slot | undefined>)[name],
  statusColorOf: (status) => (status ? props.themeConfig?.statusColors?.[status] : undefined),
  iconFor: (type) => props.themeConfig?.kindIcons?.[type],
  linkTypeOf: (type) => (type ? linkTypeById.value.get(type) : undefined),
  groupById: (groupId) => collapseState.groupById.value.get(groupId),
  entityById: (id) => graph.value.entities.get(id),
  markersFor: (id) => (view.value?.showMarkers === false ? [] : markerState.markersFor(id)),
  isMarkerDimmed: (markerId) => {
    const active = markerState.activeMarker.value
    return active !== undefined && active !== markerId
  },
  activeMarker: markerState.activeMarker,
  isMarkerSelected: (markerId) => selectedMarker.value === markerId,
  onMarkerClick: toggleMarker,
  onMarkerEnter: markerState.onMarkerEnter,
  onMarkerLeave: markerState.onMarkerLeave,
  onMarkerFocus: markerState.onMarkerFocus,
  isRootNode: (id) => graph.value.parentOf.get(id) === null,
  hasChildren: (id) => (graph.value.childrenOf.get(id)?.length ?? 0) > 0,
  isSubtreeCollapsed: (id) => collapseState.isSubtreeCollapsed(id),
  onToggleSubtree,
  hiddenCountOf: (id) => descendantsOf(graph.value, id).length,
  hidesThreat: (id) => threatHiddenIn.value.has(id),
  diameterOf,
  isLabelShown,
  edgePath: computed(() => props.edgePath),
  tooltips: computed(() => props.showTooltips),
  kindLabelOf: (type) => props.themeConfig?.kindLabels?.[type] ?? type,
  statusLabelOf: (status) => props.themeConfig?.statusLabels?.[status] ?? status,
  isSelected: (id) => selectionState.isSelected(id),
  isMatched: (id) => matchedVisualIds.value.has(id),
  isDimmed: dimmedNode,
  isHighlighted: (id) => highlightedNodeIds.value.has(id),
  isEdgeHighlighted: (edgeId) => highlightedEdgeIds.value.has(edgeId),
  isEdgeDimmed: (edgeId) => !highlightedEdgeIds.value.has(edgeId) && dimmedEdgeIds.value.has(edgeId),
  isEdgeRelated: (edgeId) => relatedEdgeIds.value.has(edgeId),
  isEdgeSelected: (edgeId) => selectedEdge.value === edgeId,
  isEdgeThreat: (edgeId) => threatEdgeIds.value.has(edgeId),
  isEdgeFaded: (edgeId) => fadedEdgeIds.value.has(edgeId),
  isThreatened: (id) => threatDisplayIds.value.has(id),
  isFaded: (id) => fadedDisplayIds.value.has(id),
  isHovered: (id) => hoveredNode.value === id,
  containsSelection: (id) => {
    const cluster = levels.clusterById.value.get(id)
    return cluster !== undefined && selection.value.some((selected) => resolveDisplay(selected) === id)
  },
  matchCountOf: (id) => clusterMatchCounts.value.get(id) ?? 0,
  clusterRingOf,
  onClusterClick,
  onHover,
  isInfected: (id) => infectedVisualIds.value.has(id),
  isInfectionSource: (id) => infectionSourceIds.value.has(id),
  isEdgeInfected: (edgeId) => infectedEdgeIds.value.has(edgeId),
  onNodeClick,
  onNodeDoubleClick,
  onNodeContextMenu,
  onGroupToggle,
  onEdgeClick,
  onEdgeContextMenu,
  onArrowNavigate,
  registerNodeElement: (id, element) => {
    if (element) nodeElements.set(id, element)
    else nodeElements.delete(id)
  },
}

provideMapContext(context)

// Over the templates rather than `nodes`: that one positions every node, and
// would be rebuilt on each drag just to answer "is anything left".
const isEmpty = computed(() => {
  for (const id of nodeTemplates.value.keys()) {
    if (isVisible(id)) return false
  }
  return true
})

/* ----------------------------------------------------------------- camera -- */

/** Height the toolbar takes at the top of the canvas, in px. */
const TOOLBAR_SPACE = 48
/** Room kept around a fitted picture, in px. */
const FIT_PADDING = 40
const ZOOM_STEP = 1.5
const CAMERA_DURATION = 300

const clampZoom = (zoom: number): number => Math.min(props.maxZoom, Math.max(props.minZoom, zoom))

/** The part of the canvas no panel covers. */
function freeArea(): {
  left: number
  right: number
  top: number
  bottom: number
  width: number
  height: number
} {
  const width = canvasSize.value.width > 0 ? canvasSize.value.width : 1280
  const height = canvasSize.value.height > 0 ? canvasSize.value.height : 800
  return {
    left: insets.value.left,
    right: insets.value.right,
    top: props.showToolbar ? TOOLBAR_SPACE : 0,
    bottom: insets.value.bottom,
    width,
    height,
  }
}

/** A viewport putting `point` in the middle of the free area at `zoom`. */
function centeredOn(point: XY, zoom: number): Viewport {
  const area = freeArea()
  const x = area.left + (area.width - area.left - area.right) / 2
  const y = area.top + (area.height - area.top - area.bottom) / 2
  return { x: x - point.x * zoom, y: y - point.y * zoom, zoom }
}

/** A viewport fitting `rect` into the free area, no closer than `maxZoom`. */
function fitting(rect: Rect, maxZoom: number): Viewport {
  const area = freeArea()
  const width = Math.max(1, area.width - area.left - area.right - FIT_PADDING * 2)
  const height = Math.max(1, area.height - area.top - area.bottom - FIT_PADDING * 2)
  const zoom = clampZoom(
    Math.min(width / Math.max(1, rect.width), height / Math.max(1, rect.height), maxZoom),
  )
  return centeredOn({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }, zoom)
}

/**
 * Extent of the whole picture as laid out: every visible node, and the region
 * outlines around them. Not the clusters — a fit must land on the same zoom
 * whatever level happens to be on screen.
 */
function layoutBounds(): Rect | undefined {
  let minX = Number.POSITIVE_INFINITY
  let minY = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  let maxY = Number.NEGATIVE_INFINITY
  const visible = visibleNodeIds.value
  for (const id of collapseState.collapsed.value.nodeIds) {
    if (visible && !visible.has(id)) continue
    const position = layoutState.positionOf(id)
    if (!position) continue
    const size = sizeOf(id)
    minX = Math.min(minX, position.x)
    minY = Math.min(minY, position.y)
    maxX = Math.max(maxX, position.x + size.width)
    maxY = Math.max(maxY, position.y + size.height)
  }
  for (const shape of regionShapes.value) {
    minX = Math.min(minX, shape.bounds.x)
    minY = Math.min(minY, shape.bounds.y)
    maxX = Math.max(maxX, shape.bounds.x + shape.bounds.width)
    maxY = Math.max(maxY, shape.bounds.y + shape.bounds.height)
  }
  if (!Number.isFinite(minX)) return undefined
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}

/**
 * Whether fits have to be worked out here rather than left to VueFlow: it knows
 * nothing of the panels covering the canvas, the regions drawn behind it, or a
 * detail level whose clusters are smaller than the picture they stand for.
 */
const customFit = computed(
  () =>
    levels.active.value ||
    props.regions !== undefined ||
    insets.value.left > 0 ||
    insets.value.right > 0 ||
    insets.value.bottom > 0,
)

/** Closest zoom a fit of the whole map may land on: at the last level, with levels. */
function fitZoomCap(): number {
  const list = props.detailLevels ?? []
  if (list.length > 1) return (list[list.length - 2]?.minZoom ?? 1.2) * 0.95
  return 1.2
}

async function fitView(): Promise<void> {
  if (customFit.value) {
    const bounds = layoutBounds()
    if (bounds) await setViewport(fitting(bounds, fitZoomCap()), { duration: CAMERA_DURATION })
    return
  }
  if (!virtualized.value) {
    await flowFitView({ padding: 0.2 })
    return
  }
  // VueFlow fits what it has mounted, which on a virtualized map is whatever
  // happens to be on screen — so the extent comes from the index instead.
  const bounds = virtualization.bounds()
  if (bounds) await fitBounds(bounds, { padding: 0.2 })
}

/**
 * Whoever moves the viewport on purpose — a rung of the ladder, a cluster, the
 * zoom buttons, a wheel or a drag — has the last word: an auto-fit still
 * waiting for its signal would undo the move as soon as the next set of nodes
 * is measured.
 */
function cancelAutoFit(): void {
  fitRequested.value = false
}

/** A move with a pointer or wheel behind it; the package's own flights have none. */
function onMoveStart({ event }: { event: unknown }): void {
  tooltip.value = undefined
  const byHand = event instanceof Event || Boolean((event as { sourceEvent?: unknown } | null)?.sourceEvent)
  if (byHand) cancelAutoFit()
}

/** Zooms by a factor around the middle of the free area. */
async function zoomBy(factor: number): Promise<void> {
  cancelAutoFit()
  const { x, y, zoom } = flowViewport.value
  const area = freeArea()
  const sx = area.left + (area.width - area.left - area.right) / 2
  const sy = area.top + (area.height - area.top - area.bottom) / 2
  const point = { x: (sx - x) / zoom, y: (sy - y) / zoom }
  await setViewport(centeredOn(point, clampZoom(zoom * factor)), { duration: 260 })
}

const zoomIn = (): Promise<void> => zoomBy(ZOOM_STEP)
const zoomOut = (): Promise<void> => zoomBy(1 / ZOOM_STEP)

/** Flies to a rung of the detail ladder, keeping the middle of the view where it is. */
async function setDetailLevel(id: string): Promise<void> {
  const list = props.detailLevels ?? []
  const index = list.findIndex((level) => level.id === id)
  if (index < 0) return
  cancelAutoFit()
  const target = levelTargetZoom(list, index)
  if (target === 'fit') {
    const bounds = layoutBounds()
    const below = list[index - 1]
    const cap = below ? below.minZoom * 0.95 : 1.2
    if (bounds) await setViewport(fitting(bounds, cap), { duration: 420 })
    return
  }
  const { x, y, zoom } = flowViewport.value
  const area = freeArea()
  const sx = area.left + (area.width - area.left - area.right) / 2
  const sy = area.top + (area.height - area.top - area.bottom) / 2
  await setViewport(centeredOn({ x: (sx - x) / zoom, y: (sy - y) / zoom }, clampZoom(target)), {
    duration: 420,
  })
}

/**
 * Zooms in on a cluster: its members fill the view, and at least one rung of the
 * ladder comes off — a click on a cluster must always open it up.
 */
async function zoomToCluster(cluster: MapCluster): Promise<void> {
  cancelAutoFit()
  let minX = Number.POSITIVE_INFINITY
  let minY = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  let maxY = Number.NEGATIVE_INFINITY
  for (const id of cluster.memberIds) {
    const center = levels.centerOf(id)
    if (!center) continue
    minX = Math.min(minX, center.x)
    minY = Math.min(minY, center.y)
    maxX = Math.max(maxX, center.x)
    maxY = Math.max(maxY, center.y)
  }
  if (!Number.isFinite(minX)) return
  const rect = { x: minX - 120, y: minY - 100, width: maxX - minX + 240, height: maxY - minY + 240 }
  const fit = fitting(rect, 1.15)
  const list = props.detailLevels ?? []
  const closer = list[levels.levelIndex.value - 1]
  const zoom = clampZoom(Math.max(fit.zoom, closer ? closer.minZoom * 1.06 : fit.zoom))
  await setViewport(centeredOn({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }, zoom), {
    duration: 420,
  })
}

// The level on screen leaves through `v-model:detailLevel`; a level set from
// outside flies there. While a flight passes through the levels between, each
// goes out and comes back as the current one, which the second watcher skips.
watch(
  () => levels.level.value?.id,
  (id) => {
    if (id !== undefined && detailLevelModel.value !== id) detailLevelModel.value = id
  },
  { immediate: true },
)
watch(detailLevelModel, (id) => {
  if (id === undefined || id === levels.level.value?.id) return
  void setDetailLevel(id)
})

let focusSequence = 0
onScopeDispose(() => {
  focusSequence++
})

async function focus(id: EntityId, options?: FocusOptions): Promise<void> {
  const sequence = ++focusSequence
  if (options?.reveal) {
    if (!filteredProjection.value.entityIds.has(id)) return
    fitRequested.value = false
    if (!(await collapseState.reveal(id, () => sequence === focusSequence))) return
    await nextTick()
    await layoutState.whenReady()
    if (
      sequence !== focusSequence ||
      !filteredProjection.value.entityIds.has(id) ||
      !layoutState.positionOf(id)
    )
      return
  }
  const position = layoutState.positionOf(id)
  if (!position) return

  if (options?.select !== false) selectionState.select(id)

  // Folded into a cluster at this level, the node is not there to look at: the
  // flight goes on down to the first rung where it stands as itself.
  let zoom = options?.zoom ?? flowViewport.value.zoom
  const list = props.detailLevels ?? []
  if (list.length > 0 && levels.clusterOf(resolveVisual(id)) !== undefined) {
    zoom = Math.max(zoom, (list[0]?.minZoom ?? 1) * 1.05)
  }

  const size = sizeOf(id)
  const center = { x: position.x + size.width / 2, y: position.y + diameterOf(id) / 2 }
  const duration = options?.duration ?? 400
  if (customFit.value) {
    await setViewport(centeredOn(center, clampZoom(zoom)), { duration })
    return
  }
  await setCenter(center.x, center.y, { zoom, duration })
}

/* ----------------------------------------------------------------- search -- */

/** Matches listed under the search box; `undefined` while there is no list to show. */
const searchList = computed(() => {
  const limit = props.searchResults
  if (limit <= 0 || filterState.query.value.trim().length === 0) return undefined
  const items: {
    id: string
    label: string
    detail?: string
    hint?: string
    icon?: ReturnType<MapContext['iconFor']>
  }[] = []
  let total = 0
  for (const id of shownMatchedIds.value) {
    total += 1
    if (items.length >= limit) continue
    const entity = graph.value.entities.get(id)
    if (!entity) continue
    const display = resolveDisplay(id)
    const first = entity.sublabels?.[0]
    items.push({
      id,
      label: entity.label,
      ...(first !== undefined ? { detail: sublabelText(first) } : {}),
      ...(display !== id ? { hint: t.value('search.inGroup', { label: captionOf(display) }) } : {}),
      icon: props.themeConfig?.kindIcons?.[entity.type],
    })
  }
  return { items, total }
})

/** A match picked from the list: select it, open it, fly there, unfolding whatever hides it. */
function pickSearchResult(id: EntityId): void {
  emit('search-pick', { id, entity: graph.value.entities.get(id) as AssetEntity<E> | undefined })
  patchFilters({ query: '' })
  selectedEdge.value = undefined
  openDetail(id)
  // With levels, a picked match is shown as itself among its neighbours: the
  // flight lands on the closest rung, as a click on it in a list would expect.
  const first = props.detailLevels?.[0]
  const zoom = first ? Math.max(flowViewport.value.zoom, first.minZoom * 1.3) : undefined
  void focus(id, { reveal: true, ...(zoom !== undefined ? { zoom } : {}) })
}

/* ----------------------------------------------------------------- legend -- */

const legendMode = computed<'links' | 'markers' | false>(() => view.value?.legend ?? 'links')

/**
 * Kinds of connection on the map, in declaration order — every link the view
 * and the filter leave, folded into a cluster or not: zooming out must not make
 * fibre disappear from the legend just because it runs inside a data centre.
 */
const legendLinkTypes = computed(() => {
  const used = new Set<string>()
  for (const link of displayedLinks.value) for (const type of typesOf(link)) used.add(type)
  return activeLinkTypes.value.filter((type) => used.has(type.id))
})

const legendItems = computed<readonly LegendItemDef[]>(
  () => view.value?.legendItems ?? props.legendItems ?? [],
)

const legendTitle = computed(() => {
  if (view.value?.legendTitle) return view.value.legendTitle
  return legendMode.value === 'markers' ? t.value('legend.markers') : t.value('legend.label')
})

const legendCounts = computed(() =>
  props.legendCount
    ? { total: projection.value.entityIds.size, visible: filteredProjection.value.entityIds.size }
    : undefined,
)

/** Unfolds every folded branch: the "expand all" in the legend. */
function expandAllSubtrees(): void {
  if (collapsedNodes.value.size === 0) return
  collapsedNodes.value = new Set()
}

/** Folds or unfolds one branch. */
function toggleSubtree(id: EntityId): boolean {
  const entity = graph.value.entities.get(id)
  const collapsedNow = collapseState.toggleSubtree(id)
  if (collapsedNow) emit('node-collapse', { id, entity: entity as AssetEntity<E> | undefined })
  else emit('node-expand', { id, entity: entity as AssetEntity<E> | undefined })
  return collapsedNow
}

/** Tabs of a window for this entity: a list, or a list made for it. */
function detailsTabsOf(entity: AssetEntity<E>): DetailsTabDef[] | false | undefined {
  const tabs = props.detailsTabs
  return typeof tabs === 'function' ? tabs(entity) : tabs
}

/**
 * Every node's position right now, engine output included.
 *
 * The whole picture, for an export or a thumbnail — as opposed to
 * `v-model:positions`, which holds only what someone moved on purpose and is
 * the thing to persist and hand back.
 *
 * Keyed by node id, which for a folded group is the group's id rather than any
 * of its members': those are not on screen and have no position to report.
 */
function getPositions(): Record<EntityId, XY> {
  return layoutState.snapshot(collapseState.collapsed.value.nodeIds)
}

/** Forgets every hand-placed position, handing the map back to the engine. */
function resetPositions(): void {
  layoutState.clearManualPositions()
}

/* --------------------------------------------- what VueFlow actually holds -- */

/**
 * Makes sure VueFlow holds what it was handed.
 *
 * VueFlow syncs its `nodes` and `edges` props both ways, and while it writes
 * its own array back — a freshly mounted node reporting its size does that — it
 * ignores the props until the next tick. An update landing in that window is
 * lost for good: a cluster that came back while the layout was still running
 * stayed where it first appeared, at the corner of the map, with its region
 * outline drawn where it belonged. So after every update the store is checked
 * against the props and, if an update went missing, set directly. Not during a
 * drag: there the store is ahead of the props on purpose.
 *
 * Declared last: the watcher reads `flowElements` at once, and that reaches
 * computeds declared further down.
 */
function flowNodeStale(node: { id: string; position: XY; hidden?: boolean }): boolean {
  const held = findFlowNode(node.id)
  return (
    !held ||
    held.position.x !== node.position.x ||
    held.position.y !== node.position.y ||
    Boolean(held.hidden) !== Boolean(node.hidden)
  )
}

function flowEdgeStale(edge: { id: string; source: string; target: string; hidden?: boolean }): boolean {
  const held = findFlowEdge(edge.id)
  return (
    !held ||
    held.source !== edge.source ||
    held.target !== edge.target ||
    Boolean(held.hidden) !== Boolean(edge.hidden)
  )
}

watch(
  flowElements,
  async () => {
    await nextTick()
    const { nodes: handed, edges: handedEdges } = flowElements.value
    if (flowStoreNodes.value.some((node) => node.dragging)) return
    if (flowStoreNodes.value.length > handed.length || handed.some(flowNodeStale)) setFlowNodes(handed)
    if (flowStoreEdges.value.length > handedEdges.length || handedEdges.some(flowEdgeStale)) {
      setFlowEdges(handedEdges)
    }
  },
  { flush: 'post' },
)

defineExpose({
  getVisibleProjection: () => displayProjection.value,
  fitView,
  focus,
  relayout: (): Promise<void> => layoutState.relayout(),
  highlightPath,
  clearHighlight,
  getGraph: (): AssetGraph<E, L> => graph.value,
  getPositions,
  resetPositions,
  updateEntity,
  zoomIn,
  zoomOut,
  setDetailLevel,
  toggleSubtree,
  expandAllSubtrees,
  getClusters: (): readonly MapCluster[] => levels.result.value?.clusters ?? [],
} satisfies AssetMapExposed<E, L>)
</script>

<template>
  <div
    :class="['vam-root', `vam-theme-${theme}`, { 'vam-root--screen-nodes': nodeScaling === 'screen' }]"
    @keydown="onRootKeydown"
  >
    <div class="vam-body">
      <div
        ref="canvasElement"
        class="vam-canvas"
        role="application"
        :aria-label="t('canvas.label')"
        :style="canvasStyle"
      >
        <!-- The toolbar floats over the canvas with no background of its own;
             only the controls carry one, so the map loses no vertical space. -->
        <div v-if="showToolbar" class="vam-toolbar">
          <div class="vam-toolbar__group">
            <slot name="toolbar-left" />

            <FilterMenu
              v-model:open="filtersOpen"
              :model-value="filters"
              :facets="filterState.facets.value"
              :groups="filterOptions?.groups"
              :open-groups="openFilterGroups"
              @update:model-value="filters = $event"
              @update:open-groups="openFilterGroups = $event"
            />

            <div class="vam-toolbar__search">
              <SearchInput
                :model-value="filters.query"
                :result-count="shownMatchedIds.size"
                :results="searchList?.items"
                :total="searchList?.total"
                @update:model-value="patchFilters({ query: $event })"
                @pick="pickSearchResult"
              />
            </div>

            <!-- Nothing to switch with a single view, and toolbar space is finite. -->
            <ViewSwitcher
              v-if="views && views.length > 1"
              :model-value="viewId"
              :views="views"
              @update:model-value="viewId = $event"
            />
          </div>

          <div class="vam-toolbar__group vam-toolbar__group--end">
            <slot name="toolbar-right" />
          </div>
        </div>

        <!-- Under VueFlow's pane, which is transparent: the outlines read as the
             ground the nodes stand on, and never take a click. -->
        <RegionLayer
          v-if="regionShapes.length > 0"
          :regions="regionShapes"
          :viewport="{ x: flowViewport.x, y: flowViewport.y, zoom: flowViewport.zoom }"
        />

        <VueFlow
          :nodes="flowElements.nodes"
          :edges="flowElements.edges"
          :node-types="nodeTypes"
          :edge-types="edgeTypes"
          :only-render-visible-elements="!virtualized && onlyRenderVisibleElements"
          :nodes-draggable="true"
          :nodes-connectable="editable"
          :connection-mode="ConnectionMode.Loose"
          :elements-selectable="false"
          :min-zoom="minZoom"
          :max-zoom="maxZoom"
          :default-viewport="viewport"
          @node-drag-stop="onNodeDragStop"
          @move-start="onMoveStart"
          @node-mouse-enter="
            ({ node }) => {
              if (previewNeighborsOnHover) hoveredNode = node.id
            }
          "
          @node-mouse-leave="hoveredNode = undefined"
          @mousemove="
            (event: MouseEvent) => {
              if (previewNeighborsOnHover && canvasLod) hoveredNode = lodHitTest(event)
            }
          "
          @mouseleave="hoveredNode = undefined"
          @pane-click="onPaneClick"
          @connect="onConnect"
        />

        <LodCanvas
          v-if="canvasLod"
          :viewport="{ x: flowViewport.x, y: flowViewport.y, zoom: flowViewport.zoom }"
          :size="{ width: canvasSize.width, height: canvasSize.height }"
          :revision="lodRevision"
          :paint="paintLod"
        />

        <MapLegend
          v-if="showLegend && legendMode !== false"
          :types="legendLinkTypes"
          :mode="legendMode"
          :title="legendTitle"
          :items="legendItems"
          :markers="visibleMarkers"
          :selected-marker="selectedMarker"
          :counts="legendCounts"
          :collapsed-count="collapsedNodes.size"
          @hover-type="hoveredLinkType = $event"
          @hover-marker="
            $event === undefined ? markerState.onMarkerLeave() : markerState.onMarkerFocus($event)
          "
          @toggle-marker="toggleMarker"
          @expand-all="expandAllSubtrees"
        />

        <!-- Bottom-right, side by side: the overview, the detail ladder, zoom. A
             docked window pushes the row left instead of covering it. -->
        <div
          v-if="showMinimap || showZoomControls || (showDetailLadder && levels.active.value)"
          ref="cornerEl"
          class="vam-corner"
        >
          <MiniMap
            v-if="showMinimap"
            class="vam-corner__minimap"
            :class="{ 'vam-corner__minimap--hidden': insets.right > 0 }"
            :nodes="minimapNodes"
            :regions="regionShapes"
            :viewport="{ x: flowViewport.x, y: flowViewport.y, zoom: flowViewport.zoom }"
            :canvas="{ width: canvasSize.width, height: canvasSize.height }"
            @move="focusPoint"
          />
          <DetailLadder
            v-if="showDetailLadder && levels.active.value"
            :levels="detailLevels ?? []"
            :current="levels.levelIndex.value"
            @select="setDetailLevel"
          />
          <ZoomControls v-if="showZoomControls" @zoom-in="zoomIn" @zoom-out="zoomOut" @fit="fitView" />
        </div>

        <!-- Top centre, under the toolbar: the pinned network, then whatever the
             application puts there. Centred on the free part of the canvas. -->
        <div v-if="pinnedMarker || slots['top-center']" class="vam-top-center">
          <MapPill
            v-if="pinnedMarker"
            closable
            :close-label="t('marker.clear')"
            @close="selectedMarker = undefined"
          >
            <span class="vam-top-center__dot" :style="{ backgroundColor: pinnedMarker.marker.color }" />
            <span class="vam-top-center__text">
              <b>{{ pinnedMarker.marker.label }}</b>
              <template v-if="pinnedMarker.marker.description">
                · {{ pinnedMarker.marker.description }}
              </template>
              · {{ t('marker.count', { count: pinnedMarker.count }) }}
            </span>
          </MapPill>
          <slot name="top-center" />
        </div>

        <div v-if="slots.bottom" ref="bottomBar" class="vam-bottom">
          <slot name="bottom" />
        </div>

        <MapTooltip
          v-if="showTooltips && tooltip && tooltipTarget"
          :target="tooltipTarget"
          :x="tooltip.x"
          :y="tooltip.y"
          :width="canvasSize.width"
          :height="canvasSize.height"
        />

        <div v-if="loading" class="vam-overlay" role="status">
          <slot name="loading">{{ t('canvas.loading') }}</slot>
        </div>

        <div v-else-if="isEmpty" class="vam-overlay">
          <slot name="empty">{{ t('canvas.empty') }}</slot>
        </div>

        <!-- The window pulls the `details` and `details-header` slots out of the
             map context itself: forwarding them by hand would need a `v-if` on
             each, or an empty slot would shadow the default rendering. -->
        <DetailsPanel
          v-for="(entity, index) in detailWindows"
          :key="entity.id"
          :entity="entity"
          :offset="{ x: index * -24, y: index * 24 }"
          :style="{ zIndex: 20 + index }"
          :title="detailsTitleOf(entity)"
          :show-heading="showDetailsHeading"
          :tabs="detailsTabsOf(entity)"
          :fields="entityFields"
          @close="closeDetail(entity.id)"
          @save="onEntitySave($event as AssetEntity<E>)"
          @dock-change="onDockChange(`entity:${entity.id}`, $event)"
        />

        <!-- Connection windows are offset past the entity ones, so opening a
             link while a node is open does not bury it. -->
        <LinkDetailsPanel
          v-for="(link, index) in linkWindows"
          :key="link.id"
          :link="link"
          :offset="{ x: (detailWindows.length + index) * -24, y: (detailWindows.length + index) * 24 }"
          :style="{ zIndex: 20 + detailWindows.length + index }"
          :fields="resolvedLinkFields"
          :is-new="link.id === pendingLinkId"
          @close="closeLink(link.id)"
          @save="onLinkSave($event as AssetLink<L>)"
          @dock-change="onDockChange(`link:${link.id}`, $event)"
        />

        <!-- Consumer windows, above the details windows. The wrapper does not
             capture the pointer, so the canvas stays draggable between them. -->
        <div v-if="slots.windows" ref="windowsLayer" class="vam-windows">
          <slot name="windows" />
        </div>

        <ContextMenu
          v-if="menu && menuItems.length > 0"
          :x="menu.x"
          :y="menu.y"
          :items="menuItems"
          :aria-label="t('details.title')"
          @select="onMenuSelect"
          @close="closeMenu"
        />

        <ConfirmDialog
          v-if="confirming && confirmText"
          :title="confirmText.title"
          :body="confirmText.body"
          @confirm="onConfirmDelete"
          @cancel="confirming = undefined"
        />
      </div>
    </div>
  </div>
</template>

<style>
/* Tokens and themes are pulled in here rather than imported from JS.
 *
 * Reason: an `import './style.css'` inside a published ESM module breaks loading
 * the package in plain Node (SSR without a bundler). A CSS `@import`, by
 * contrast, is inlined by Vite at build time, so the tokens end up in
 * `dist/style.css` — without it a consumer would get components whose every
 * var(--vam-*) is undefined.
 *
 * It lives in this component specifically: it renders `.vam-root`, and the
 * tokens are declared on exactly that class. */
@import '../theme/index.css';

.vam-root {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  background: var(--vam-bg);
  color: var(--vam-fg);
  font-family: var(--vam-font);
  font-size: var(--vam-font-size);
  line-height: var(--vam-line-height);
  /* The map never shows scrollbars: everything above the canvas — toolbar,
     filter panel, details window — is absolutely positioned and may briefly
     exceed the bounds while opening. Without clipping that would flash a
     scrollbar on both the map and the page. */
  overflow: hidden;
}

/* The toolbar sits over the canvas with no background of its own; only the
   controls have one. `pointer-events` are handed back to the controls so the
   canvas can still be dragged in the gaps between them. */
.vam-toolbar {
  position: absolute;
  z-index: 10;
  top: var(--vam-space-3);
  right: var(--vam-space-3);
  left: var(--vam-space-3);
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--vam-space-3);
  pointer-events: none;
}

.vam-toolbar__group {
  display: flex;
  align-items: center;
  gap: var(--vam-space-1);
  min-width: 0;
}

.vam-toolbar__group > * {
  pointer-events: auto;
}

.vam-toolbar__group--end {
  justify-content: flex-end;
}

/* The search field is the only control with a fixed width in the design. */
.vam-toolbar__search {
  display: flex;
  width: 350px;
  max-width: 100%;
  align-items: center;
  height: var(--vam-toolbar-height);
  border-radius: var(--vam-radius-md);
  background: var(--vam-surface);
}

.vam-body {
  display: flex;
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
}

.vam-canvas {
  position: relative;
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  background-color: var(--vam-bg);
  /* Canvas dot grid drawn as a background, avoiding @vue-flow/background. */
  background-image: radial-gradient(var(--vam-canvas-dot) var(--vam-canvas-dot-size), transparent 0);
  background-size: var(--vam-canvas-grid) var(--vam-canvas-grid);
}

.vam-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--vam-fg-muted);
  pointer-events: none;
}

/* Layer for the consumer's windows. The layer itself is transparent to the
   pointer while the windows inside are not, or it would cover the whole canvas. */
.vam-windows {
  position: absolute;
  z-index: 40;
  /* Starts where the details windows do: consumer windows must not cover the
     toolbar buttons either. */
  inset: var(--vam-windows-top) 0 0 0;
  pointer-events: none;
}

.vam-windows > * {
  pointer-events: auto;
}

/* Bottom-right row: overview, ladder, zoom. Bottom-aligned, so controls of
   different heights sit on one line. */
.vam-corner {
  position: absolute;
  z-index: 10;
  right: calc(var(--vam-space-3) + var(--vam-inset-right));
  bottom: calc(var(--vam-space-3) + var(--vam-inset-bottom));
  display: flex;
  align-items: flex-end;
  gap: var(--vam-space-2);
  pointer-events: none;
  transition:
    right var(--vam-transition),
    bottom var(--vam-transition);
}

.vam-corner > * {
  pointer-events: auto;
}

/* A docked window takes the right side; the overview gives way rather than
   squeezing between it and the canvas. */
.vam-corner__minimap--hidden {
  display: none;
}

.vam-top-center {
  position: absolute;
  z-index: 12;
  top: calc(var(--vam-space-3) + var(--vam-toolbar-height) + var(--vam-space-2));
  left: calc(var(--vam-inset-left) + (100% - var(--vam-inset-left) - var(--vam-inset-right)) / 2);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--vam-space-2);
  max-width: calc(100% - var(--vam-inset-left) - var(--vam-inset-right) - var(--vam-space-5));
  transform: translateX(-50%);
  pointer-events: none;
}

.vam-top-center > * {
  pointer-events: auto;
}

.vam-top-center__dot {
  flex: 0 0 auto;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.vam-top-center__text {
  overflow: hidden;
  color: var(--vam-fg-subtle);
  text-overflow: ellipsis;
}

.vam-top-center__text b {
  color: var(--vam-fg);
  font-weight: var(--vam-font-weight-bold);
}

/* A bar along the bottom — a timeline. The legend and the corner row move up
   by its height. */
.vam-bottom {
  position: absolute;
  z-index: 15;
  right: var(--vam-space-3);
  bottom: var(--vam-space-3);
  left: var(--vam-space-3);
}

/*
 * Screen-sized nodes: the canvas zooms, the things on it keep their size. The
 * node scales round the centre of its circle — the box is exactly the circle's
 * height and centred on it — so the handles, and the edges on them, stay put.
 * `scale` rather than `transform`, so it composes with the entry animation.
 */
.vam-root--screen-nodes .vam-node {
  scale: var(--vam-node-scale, 1);
}

.vam-root--screen-nodes {
  --vam-node-plate-max-width: 200px;
}

.vam-root--screen-nodes .vam-edge,
.vam-root--screen-nodes .vam-edge__hit {
  vector-effect: non-scaling-stroke;
}

/* VueFlow wraps every node in an element of its own; strip its borders. */
.vam-canvas .vue-flow__node {
  border: 0;
  background: transparent;
  font-family: var(--vam-font);
}
</style>
