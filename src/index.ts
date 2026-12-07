/**
 * Public API of the `vue-asset-map` package.
 *
 * The core is also available on its own subpath, `vue-asset-map/core`, free of
 * both Vue and VueFlow and therefore usable on the server. Styles are imported
 * separately: `import 'vue-asset-map/style.css'`.
 *
 * @packageDocumentation
 */

export * from './core/index'

// `manual` and `radial` are built in; `dagre` lives on the
// `vue-asset-map/layout-dagre` subpath so its optional dependency stays out of
// the main bundle.
export {
  applyPinned,
  builtinLayoutEngines,
  createWorkerLayout,
  isLayoutAborted,
  isLayoutLimit,
  LayoutAbortedError,
  LayoutLimitError,
  manualLayout,
  radialLayout,
  resolveLayoutEngine,
  throwIfAborted,
} from './layout/index'
export type {
  LayoutEngine,
  LayoutGraph,
  LayoutNode,
  LayoutWorker,
  ManualLayoutOptions,
  RadialLayoutOptions,
} from './layout/index'

export { default as AssetMap } from './components/AssetMap.vue'
export { default as BaseNode } from './components/nodes/BaseNode.vue'
export { default as GroupNode } from './components/nodes/GroupNode.vue'
export { default as ClusterNode } from './components/nodes/ClusterNode.vue'
export { default as AssetEdge } from './components/edges/AssetEdge.vue'
export { default as MiniMap } from './components/MiniMap.vue'
// Floating-window chrome: build custom windows for the `#windows` slot from it.
export { default as MapWindow } from './components/MapWindow.vue'
export type { MiniMapNode } from './components/MiniMap.vue'
export { default as DetailsPanel } from './components/panel/DetailsPanel.vue'
export { default as LinkDetailsPanel } from './components/panel/LinkDetailsPanel.vue'
export { default as DetailsSection } from './components/panel/DetailsSection.vue'
export { default as EditableFields } from './components/panel/EditableFields.vue'
// Menu, confirmation and legend: usable on their own, and the reason the map
// needs neither a dialog library nor a `window.confirm`.
export { default as ContextMenu } from './components/ContextMenu.vue'
export type { ContextMenuItem } from './components/ContextMenu.vue'
export { default as ConfirmDialog } from './components/ConfirmDialog.vue'
export { default as MapLegend } from './components/MapLegend.vue'
// Pills over the canvas and the timeline bar: for the `#top-center` and `#bottom` slots.
export { default as MapPill } from './components/MapPill.vue'
export { default as MapTimeline } from './components/MapTimeline.vue'
export type { TimelineEvent } from './components/MapTimeline.vue'
export { default as RegionLayer } from './components/RegionLayer.vue'
// The controls also work outside the map: they read the locale from context and
// fall back to the built-in one when there is none.
export { default as SearchInput } from './components/controls/SearchInput.vue'
export { default as ViewSwitcher } from './components/controls/ViewSwitcher.vue'
export { default as FilterMenu } from './components/controls/FilterMenu.vue'
export type { SearchResultItem } from './components/controls/SearchInput.vue'
export { default as ZoomControls } from './components/controls/ZoomControls.vue'
export { default as DetailLadder } from './components/controls/DetailLadder.vue'

// Node type registry, for assembling a custom set of components.
export {
  buildEdgeTypes,
  buildNodeTypes,
  EDGE_TYPE_BASE,
  edgeTypeFor,
  NODE_TYPE_BASE,
  NODE_TYPE_CLUSTER,
  NODE_TYPE_GROUP,
  nodeTypeFor,
} from './registry/nodeRegistry'

// Composables: the map can also be assembled by hand from the same pieces.
export { useAssetGraph } from './composables/useAssetGraph'
export { useViewProjection } from './composables/useViewProjection'
export { useFilters } from './composables/useFilters'
export { useCollapse } from './composables/useCollapse'
export { useLayout } from './composables/useLayout'
export { useFlowElements } from './composables/useFlowElements'
export { useVirtualization } from './composables/useVirtualization'
export { useDetailLevels } from './composables/useDetailLevels'
export type { UseDetailLevelsParams, UseDetailLevelsReturn } from './composables/useDetailLevels'
export { useRegions } from './composables/useRegions'
export type { VisibleSet } from './composables/useVirtualization'
export { useSelection } from './composables/useSelection'
export { resolveTheme } from './composables/useTheme'
export { useNodeMarkers } from './composables/useNodeMarkers'
export type { NodeMarkerDef, ResolvedNodeMarker, MarkerAnchor } from './types/marker'
export { useTranslate } from './composables/useTranslate'
export { useMapContext } from './composables/useMapContext'
export type { MapContext } from './composables/useMapContext'
export type {
  ClusterNodeData,
  EntityNodeData,
  GroupNodeData,
  AssetEdgeData,
  AssetNodeData,
} from './composables/useFlowElements'
export type { NodeSize } from './composables/useLayout'

export {
  builtinLocales,
  createTranslator,
  defaultLocale,
  en,
  pluralForm,
  resolveLocale,
  ru,
} from './locale/index'

export type { FieldDef, FieldOption } from './types/field'
export type { LinkTypeDef } from './types/linkType'

export type {
  DetailsFooterSlotProps,
  DetailsHeaderSlotProps,
  DetailsSlotProps,
  MapTooltipTarget,
  TooltipSlotProps,
  DetailsTabDef,
  LinkDetailsSlotProps,
  EditSlotProps,
  DetailsTabsSlotProps,
  DetailsTitleSlotProps,
  EdgeLabelSlotProps,
  EmptySlotProps,
  FocusOptions,
  InfectionOptions,
  AssetMapExposed,
  AssetMapLayoutSpec,
  AssetMapModels,
  AssetMapProps,
  AssetMapSlots,
  NodeEventPayload,
  PathOptions,
  NodeSlotProps,
  Viewport,
} from './types/props'

export type {
  LocaleKey,
  LocaleMessages,
  PartialLocaleMessages,
  ResolvedTheme,
  ThemeConfig,
  ThemeMode,
  Translate,
} from './types/index'
