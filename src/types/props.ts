import type { Component } from 'vue'
import type { Badge, EntityId, AssetEntity, Sublabel, XY } from './entity'
import type { AssetLink } from './link'
import type { AssetView, LegendItemDef, ProjectionResult } from './view'
import type { CollapsedGroup, CollapsedLink, CollapseRule } from './collapse'
import type { AssetGraph } from './graph'
import type { NodeMarkerDef, ResolvedNodeMarker } from './marker'
import type { ClusterRingFn, DetailLevel, MapCluster, RegionOptions } from './cluster'
import type { FilterOptions, FilterState } from './filter'
import type { FieldDef } from './field'
import type { LinkTypeDef } from './linkType'
import type { PartialLocaleMessages } from './locale'
import type { ThemeConfig, ThemeMode } from './theme'
import type { LayoutEngine } from '../layout/types'

/** Which layout engine to run, by registered name or as an instance. */
export interface AssetMapLayoutSpec {
  engine: string | LayoutEngine
  options?: unknown
}

/** How far an "infection" spreads from the entities marked as sources. */
export interface InfectionOptions {
  /**
   * Which way to follow links.
   *
   * @default 'downstream'
   */
  direction?: 'downstream' | 'upstream' | 'both'
  /**
   * Cap the spread at this many steps.
   *
   * @default unlimited
   */
  maxDepth?: number
  /**
   * Spread only across links on these layers.
   *
   * @default the layers of the current view
   */
  layers?: string[]
}

/** How the map looks for the path it highlights between two nodes. */
export interface PathOptions {
  /**
   * Give up after this many hops.
   *
   * @default 12
   */
  maxDepth?: number
  /**
   * Follow only links on these layers.
   *
   * @default the layers of the current view
   */
  layers?: string[]
}

/** Canvas viewport: pan offset in px plus the zoom factor. */
export interface Viewport extends XY {
  zoom: number
}

/**
 * One tab of a details window.
 *
 * `label` is a finished string rather than a locale key: the tabs a consumer
 * declares are their own, and the package's dictionary knows nothing about them.
 */
export interface DetailsTabDef {
  id: string
  label: string
  /** A count shown next to the label: how many links, how many files. */
  count?: number
}

/** What the tooltip is describing; the `tooltip` slot receives it as `target`. */
export type MapTooltipTarget<E = unknown, L = unknown> =
  | { kind: 'node'; id: string; entity: AssetEntity<E> }
  | { kind: 'group'; id: string; group: CollapsedGroup; members: readonly AssetEntity<E>[] }
  | { kind: 'cluster'; id: string; cluster: MapCluster; members: readonly AssetEntity<E>[] }
  | {
      kind: 'edge'
      id: string
      link: CollapsedLink<L>
      /** Captions of the two ends, as drawn: an entity label or a cluster's. */
      sourceLabel: string
      targetLabel: string
      /** How many original links the edge stands for. */
      count: number
    }
  | { kind: 'marker'; id: string; marker: ResolvedNodeMarker; count: number; pinned: boolean }

/**
 * Every input of `<AssetMap>`.
 *
 * @typeParam E - payload type of `entity.meta`.
 * @typeParam L - payload type of `link.meta`.
 */
export interface AssetMapProps<E = unknown, L = unknown> {
  /** Read-only: the map never mutates the array or the entities in it. */
  entities: AssetEntity<E>[]
  /** Read-only, same as `entities`. */
  links: AssetLink<L>[]
  /** Available projections. With none, every entity and link is drawn. */
  views?: AssetView[]
  /** Additional link predicate, intersected with the active view before traversal and aggregation. */
  linkFilter?: (link: AssetLink<L>) => boolean

  /** Node component registry: `type` → component. Merged over the built-in one. */
  nodeTypes?: Record<string, Component>
  edgeTypes?: Record<string, Component>

  layout?: AssetMapLayoutSpec
  /** `false` turns collapsing off; omitted means the default rule applies. */
  collapse?: CollapseRule | false
  filterOptions?: FilterOptions

  theme?: ThemeMode
  themeConfig?: ThemeConfig
  locale?: string | PartialLocaleMessages

  /**
   * The kinds of connection the data uses: colour, dash and human name.
   *
   * One declaration drives three things — how an edge of that kind is drawn, the
   * legend, and the options offered when a link's type is edited — so a colour
   * in the legend always belongs to an edge someone can actually draw.
   */
  linkTypes?: LinkTypeDef[]
  /**
   * Show the connection legend, bottom-left.
   *
   * Only kinds that are drawn differently appear in it: one with neither colour
   * nor dash is indistinguishable from the default and would be a row that
   * explains nothing.
   *
   * @default false
   */
  showLegend?: boolean

  /**
   * Render the built-in controls. Turn off to drive everything through slots.
   *
   * @default true
   */
  showToolbar?: boolean
  showDetailsPanel?: boolean
  showMinimap?: boolean

  /**
   * Show the status dot on the node circle — the "online / offline" indicator.
   *
   * Turn it off when status is conveyed some other way, or not at all. The value
   * stays in the data either way; only this indicator disappears.
   *
   * @default true
   */
  showNodeStatus?: boolean
  /**
   * Show the button that folds a node's subtree away.
   *
   * @default true
   */
  showNodeToggle?: boolean
  /**
   * Show the label plate under the circle — label and sublabels both.
   *
   * `false` leaves the circle alone on the canvas. Layout still reserves the
   * plate's height, so switching this off does not reshape the map.
   *
   * @default true
   */
  showNodeLabel?: boolean
  /**
   * Cap on how many sublabels a node draws. `0` hides them entirely.
   *
   * There is no built-in limit: a node renders every sublabel the entity carries.
   * The plate grows to fit, so a cap is the way to keep nodes an even height.
   *
   * @default unlimited
   */
  maxSublabels?: number

  /**
   * Caption of a details window's title bar.
   *
   * A string is used as-is; a function receives the entity. Omitted, the window
   * is titled with `entity.label`.
   */
  detailsTitle?: string | ((entity: AssetEntity<E>) => string)
  /**
   * Show the heading block inside a details window — the large label with the
   * type and status line under it.
   *
   * @default true
   */
  showDetailsHeading?: boolean
  /**
   * Tabs of a details window. `false` removes the tab strip.
   *
   * Omitted, the window shows its two built-in tabs (overview and links). A
   * custom array replaces them; the active id reaches the `#details` slot as its
   * `tab` prop, and the first entry is the one open at first.
   *
   * A function receives the entity, for tabs that carry a count of their own —
   * "Links 17", "Files 1".
   *
   * @default the built-in tabs
   */
  detailsTabs?: DetailsTabDef[] | false | ((entity: AssetEntity<E>) => DetailsTabDef[] | false)

  /**
   * Show a menu on right-click, over nodes and over edges.
   *
   * A node's offers "open in a new window" and "delete"; an edge's offers
   * "delete". Deleting always goes through a confirmation first. Both delete
   * items are hidden unless the matching `on…Delete` handling is wanted — see
   * `editable`.
   *
   * Off by default: the `node-context-menu` event has always been the way to
   * put an application's own menu there, and a built-in one appearing over it
   * would be a surprise for anyone already doing that.
   *
   * @default false
   */
  showContextMenu?: boolean
  /**
   * Allow editing from the map: the edit button in details windows, the delete
   * items in the context menus, and drawing new links between nodes.
   *
   * The map never writes to `entities` or `links` itself — it reports what was
   * asked for through `entity-update`, `entity-delete`, `link-create`,
   * `link-update` and `link-delete`, and the application decides.
   *
   * @default false
   */
  editable?: boolean
  /**
   * Fields offered when an entity is edited. Without them there is nothing to
   * edit and no edit button, however `editable` is set.
   */
  entityFields?: FieldDef[]
  /**
   * Fields offered when a link is edited.
   *
   * Omitted while `editable`, the map offers a sensible default: the type, as a
   * select over `linkTypes`, plus a label and a speed. That covers the shape
   * nearly every link has without the consumer restating it.
   */
  linkFields?: FieldDef[]

  /**
   * What a plain click on a node does to the open windows.
   *
   * `'replace'` swaps the window's contents for the node just clicked, so
   * clicking around the map reads one node at a time. `'stack'` opens another
   * window each time, up to `maxDetailsWindows`.
   *
   * Either way "open in a new window" from the context menu still stacks — that
   * is what it is for.
   *
   * @default 'replace'
   */
  detailsMode?: 'replace' | 'stack'

  /**
   * How many details windows may stay open at once.
   *
   * The oldest window closes once the limit is reached. `0` disables windows
   * entirely without removing the rest of the UI.
   *
   * @default 2
   */
  maxDetailsWindows?: number

  /**
   * How many steps of a selected node's links stay highlighted.
   *
   * Anything farther is dimmed. `0` disables selection highlighting.
   *
   * @default 1
   */
  neighborHighlightDepth?: number
  /** With a selection, show just its incident links up to neighborHighlightDepth. */
  selectionLinkMode?: 'all' | 'neighborhood'
  /** Preview an unselected entity's neighbourhood while the pointer is over it. */
  previewNeighborsOnHover?: boolean

  /**
   * Entities marked as infection sources.
   *
   * The map shows more than these: the affected set is computed with
   * `blastRadius`, so the whole spread is visible at once.
   */
  infected?: EntityId[]
  infectionOptions?: InfectionOptions

  /**
   * Trace the path between two selected nodes on its own.
   *
   * With exactly two nodes selected — Shift-click, or `v-model:selection` from
   * outside — the map finds the route between them and highlights it, the same
   * way the imperative `highlightPath` does; selecting anything else clears it.
   * The result also leaves through `path-change`, so an application can show the
   * hops without calling anything.
   *
   * Off by default: a map that traces paths by itself would fight an application
   * that highlights something of its own on selection.
   *
   * @default false
   */
  autoPath?: boolean
  /** Options for the automatic trace; also the defaults for `highlightPath`. */
  pathOptions?: PathOptions

  /**
   * Membership markers drawn under node labels.
   *
   * Dot order follows this array, so the same marker sits in the same slot on
   * every node.
   */
  markers?: NodeMarkerDef[]
  /**
   * Delay before hovering a dot highlights its members, in ms.
   *
   * @default 500
   */
  markerHoverDelay?: number

  /**
   * Mount only what is near the viewport, culled by the map itself.
   *
   * Node sizes are known before anything renders, so the map keeps a spatial
   * index of its own and hands VueFlow only the nodes on screen plus a margin —
   * and the far ends of edges crossing it. Nothing else is mounted, measured or
   * walked on a pan, and VueFlow's own `onlyRenderVisibleElements` is switched
   * off while this is on.
   *
   * `true` culls always, `false` never; a number culls once the map has more
   * nodes than that. Small maps gain nothing from it, so the default leaves them
   * exactly as they were.
   *
   * @default 300
   */
  virtualize?: boolean | number
  /**
   * VueFlow's own culling, used only while the map is not virtualized.
   *
   * It cannot help a large map: a node not measured yet is 0×0 to it and counts
   * as visible, so the first frame mounts everything anyway. `virtualize`
   * replaces it once a map is large enough to need culling at all.
   *
   * @default true
   */
  onlyRenderVisibleElements?: boolean
  /**
   * Zoom below which nodes render in their simplified form.
   *
   * @default 0.5
   */
  lodThreshold?: number
  /**
   * Below `lodThreshold` on a virtualized map, draw nodes as dots and links as
   * lines on a single `<canvas>` instead of mounting a simplified node each.
   *
   * Zoomed out, the viewport covers most of a large map and culling has nothing
   * left to remove. Clicking a dot still selects the node and opens its window;
   * clicking a group's dot unfolds it.
   *
   * @default true
   */
  lodCanvas?: boolean
  /**
   * Delay before a typed query is applied, in ms.
   *
   * @default 200
   */
  searchDebounce?: number
  /** Show a loading overlay above the canvas. */
  loading?: boolean

  /**
   * Fit the canvas to its content when the map first lays out, and again when
   * the view switches.
   *
   * Deliberately **not** on every reshape. Collapsing a group, unfolding a
   * subtree or narrowing a filter all change the visible set, and refitting on
   * those moves the viewport while someone is working one corner of the graph —
   * the map jumps and they lose their place. A view switch is different: it is a
   * different graph, and the old viewport describes a layout that is gone.
   *
   * Off by default: an application that manages its own `viewport` (a saved
   * position, a deliberate `focus` on load) should not have that overridden.
   * Waits on Vue Flow's own node-measurement signal rather than a fixed
   * delay, so it fires exactly once dimensions are known, never on a guess.
   *
   * @default false
   */
  autoFitView?: boolean

  /* ------------------------------------------------------ detail levels -- */

  /**
   * The detail ladder: which nodes fold into clusters at which zoom.
   *
   * Listed closest first. Zooming out walks down the list, folding nodes into
   * groups and groups into segments; zooming in hands them back. Nothing moves —
   * a cluster stands where its members are — so the layout is computed once and
   * zoom only changes how much of it is gathered up.
   *
   * While levels are set they replace the LOD: nodes are never simplified and
   * the canvas of dots is not used, since clusters already keep the number of
   * things on screen low when zoomed out.
   */
  detailLevels?: DetailLevel[]
  /**
   * Show the ladder control, bottom-right, while `detailLevels` are set.
   *
   * @default true
   */
  showDetailLadder?: boolean
  /** How a cluster's ring is split; by member status when omitted. */
  clusterRing?: ClusterRingFn

  /**
   * Outline regions — an office, a data centre — as soft shapes behind their
   * nodes. Shapes follow the nodes as they are dragged, and the overview map
   * draws them too.
   */
  regions?: RegionOptions

  /**
   * Entities under threat: drawn in the danger colour with a pulse, their
   * connections dashed red, and never folded into a cluster — a threat must not
   * disappear into a count.
   */
  threatened?: EntityId[]
  /**
   * Entities drawn faded: present in the data, but not the point right now —
   * not yet existing at the moment a history view shows, say.
   */
  faded?: EntityId[]
  /**
   * Entities kept in the data and in the layout but not drawn: hidden by hand,
   * or not yet existing at the moment a history view shows.
   *
   * They count towards the legend total — "Showing 334 of 454 nodes" — and the
   * layout keeps their place, so nodes do not shift when one comes back. Search
   * does not find them, and their connections are hidden with them.
   */
  hiddenNodes?: readonly EntityId[]

  /**
   * Circle diameter of a node, in px.
   *
   * @default 60 for root entities, 36 for the rest
   */
  nodeSize?: (entity: AssetEntity<E>) => number
  /**
   * Zoom from which a node's label plate is drawn.
   *
   * A map of hundreds of hosts zoomed out is unreadable with every name on it;
   * hubs can keep their names longer than leaves. Whatever the zoom, the label
   * of a selected, hovered, matched or threatened node is shown.
   *
   * @default every label is shown until `lodThreshold`
   */
  labelMinZoom?: number | ((entity: AssetEntity<E>) => number)
  /**
   * Edge geometry: a curve between the bottom of one node and the top of the
   * next, or a straight line from centre to centre.
   *
   * @default 'bezier'
   */
  edgePath?: 'bezier' | 'straight'
  /**
   * How nodes react to zoom.
   *
   * `'zoom'` scales them with the canvas, as a drawing would. `'screen'` keeps
   * circles, labels and line widths the same size on screen at any zoom —
   * positions still spread and gather, the things at them do not. A map with
   * detail levels reads best this way: zoomed out, the clusters stay legible.
   *
   * @default 'zoom'
   */
  nodeScaling?: 'zoom' | 'screen'

  /**
   * What the search box does to the map.
   *
   * `'filter'` hides what does not match, keeping neighbours for context.
   * `'highlight'` leaves the map as it is and dims everything but the matches —
   * the facets in the filter panel still hide.
   *
   * @default 'filter'
   */
  searchMode?: 'filter' | 'highlight'
  /**
   * Show a list of matches under the search box, up to this many. Picking one
   * selects the node and flies to it, unfolding whatever hides it. `0` shows no
   * list.
   *
   * @default 0
   */
  searchResults?: number

  /**
   * Zoom buttons — in, out, fit — bottom-right.
   *
   * @default false
   */
  showZoomControls?: boolean
  /**
   * Describe what is under the pointer: a node, a cluster, a connection or a
   * marker. Replace the contents through `#tooltip`.
   *
   * @default false
   */
  showTooltips?: boolean
  /**
   * Extra legend entries — states, marks — after the kinds of connection. A
   * view's own `legendItems` replace these while it is open.
   */
  legendItems?: LegendItemDef[]
  /**
   * Show how many nodes the map holds at the end of the legend, and how many of
   * them a filter left.
   *
   * @default true
   */
  legendCount?: boolean

  /**
   * Zoom limits.
   *
   * @default 0.1 and 2.5
   */
  minZoom?: number
  maxZoom?: number
}

/** Two-way bindings. Without a `v-model` the component owns the state itself. */
export interface AssetMapModels {
  view?: string
  selection?: EntityId[]
  expanded?: Set<string>
  filters?: FilterState
  viewport?: Viewport
  /**
   * Where the user moved nodes by hand, keyed by entity id.
   *
   * The layout someone arranged, and the one thing worth persisting: a plain
   * object so it serialises, and only the deliberate moves so it survives the
   * data changing underneath it.
   */
  positions?: Record<EntityId, XY>
  /**
   * Id of the detail level on screen. Follows the zoom; setting it flies to
   * that level.
   */
  detailLevel?: string
  /** Marker pinned from its dot or the legend: its members stay lit until it is cleared. */
  selectedMarker?: string
}

/**
 * What an edit-form slot receives.
 *
 * Everything needed to build the form out of a consumer's own controls: the
 * record, the declared fields, the draft, a writer for it, and the two actions
 * the built-in buttons perform. Nothing here is a component — a form tied to the
 * package's inputs would be exactly the thing these slots exist to escape.
 *
 * @typeParam T - the record being edited: an entity or a link.
 */
export interface EditSlotProps<T> {
  /** The record as it stands, before the draft is applied. */
  value: T
  fields: readonly FieldDef[]
  /** Draft values by field key; only the fields that have been touched. */
  values: Readonly<Record<string, unknown>>
  /** Writes one draft value. Keys are field paths, e.g. `'meta.speed'`. */
  setValue: (key: string, value: unknown) => void
  /** Applies the draft and leaves edit mode — what the Save button does. */
  save: () => void
  /** Drops the draft and leaves edit mode. */
  cancel: () => void
}

/** Parameters of the `link-details` slot: the body of a connection window. */
export interface LinkDetailsSlotProps<L = unknown> {
  link: AssetLink<L>
  /** `true` while the window is in edit mode. */
  editing: boolean
  close: () => void
}

/** Payload of the node events. Exactly one of `entity` / `group` is set. */
export interface NodeEventPayload {
  id: string
  entity: AssetEntity<unknown> | undefined
  group: CollapsedGroup | undefined
  event: MouseEvent
}

/** Options of the imperative `focus`. */
export interface FocusOptions {
  /** Open only the groups, pages and subtrees hiding this entity before centering. */
  reveal?: boolean
  /**
   * Zoom to settle on.
   *
   * @default the current zoom
   */
  zoom?: number
  /**
   * Animation duration in ms.
   *
   * @default 400
   */
  duration?: number
  /**
   * Select the node as well as centering on it.
   *
   * @default true
   */
  select?: boolean
}

/** Slot that receives no parameters. */
export type EmptySlotProps = Record<string, never>

/**
 * Parameters of the `node-*` slots.
 *
 * One type covers the whole family — both `#node-{type}` and `#node-badge`.
 * Otherwise they cannot share the `node-${string}` signature, and without that
 * signature TypeScript rejects an arbitrary slot name such as `#node-router`.
 */
export interface NodeSlotProps<E = unknown> {
  entity: AssetEntity<E> | undefined
  nodeId: string
  /** `true` when zoom is below the LOD threshold and the node renders simplified. */
  simplified: boolean
  /** Set for the `node-badge` slot only. */
  badge?: Badge
  /**
   * Set for the `node-label` slot only: the sublabels the node would have drawn,
   * already narrowed by the view and by `maxSublabels`.
   */
  sublabels?: readonly string[]
  /** The same lines with their colours and markers, for the `node-label` slot. */
  sublabelItems?: readonly Sublabel[]
  /** Set for the `node-status` slot only: `entity.status` and its resolved color. */
  status?: string
  statusColor?: string
}

/** Parameters of the `details` slot: the body of a details window. */
export interface DetailsSlotProps<E = unknown> {
  entity: AssetEntity<E>
  close: () => void
  /** Id of the active tab. */
  tab: string
}

/** Parameters of the `details-header` slot: the window's heading block. */
export interface DetailsHeaderSlotProps<E = unknown> {
  entity: AssetEntity<E>
  close: () => void
}

/** Parameters of the `details-title` slot: the caption in the window's title bar. */
export interface DetailsTitleSlotProps<E = unknown> {
  entity: AssetEntity<E>
  /** `true` while the window is folded down to its bar. */
  collapsed: boolean
  close: () => void
}

/** Parameters of the `details-tabs` slot: the window's tab strip. */
export interface DetailsTabsSlotProps<E = unknown> {
  entity: AssetEntity<E>
  /** The tabs that would have been drawn — the custom ones, or the built-ins. */
  tabs: readonly DetailsTabDef[]
  /** Id of the open tab; this is what the `#details` slot receives as `tab`. */
  active: string
  select: (id: string) => void
}

/** Parameters of the `details-footer` slot: a row of actions under the body. */
export interface DetailsFooterSlotProps<E = unknown> {
  entity: AssetEntity<E>
  close: () => void
  /** `true` while the window shows its edit form. */
  editing: boolean
  /** Whether there is anything to edit: `editable` plus fields. */
  canEdit: boolean
  /** Turns the body into the edit form — what the built-in Edit button does. */
  startEdit: () => void
  save: () => void
  cancel: () => void
}

/** Parameters of the `tooltip` slot. */
export interface TooltipSlotProps<E = unknown, L = unknown> {
  target: MapTooltipTarget<E, L>
}

/** Parameters of the `edge-label` slot; `count` is `1` unless `aggregated`. */
export interface EdgeLabelSlotProps<L = unknown> {
  link: AssetLink<L> | undefined
  aggregated: boolean
  count: number
}

/**
 * The public slot contract.
 *
 * Declared through `defineSlots` rather than inferred from the template: nodes
 * and edges render inside VueFlow and pull slots out of the map context, so
 * `AssetMap`'s own markup does not mention them.
 */
export type AssetMapSlots<E = unknown, L = unknown> = {
  'toolbar-left'?(props: EmptySlotProps): unknown
  'toolbar-right'?(props: EmptySlotProps): unknown
  empty?(props: EmptySlotProps): unknown
  loading?(props: EmptySlotProps): unknown
  /**
   * Custom floating windows above the canvas.
   *
   * Renders above the details windows. Build them out of the exported
   * `<MapWindow>` to inherit its title bar, dragging and theme tokens.
   */
  windows?(props: EmptySlotProps): unknown
  details?(props: DetailsSlotProps<E>): unknown
  'details-header'?(props: DetailsHeaderSlotProps<E>): unknown
  /** Replaces the caption inside `.vam-window__header`, `detailsTitle` included. */
  'details-title'?(props: DetailsTitleSlotProps<E>): unknown
  /** Replaces the whole tab strip. Rendered only while `detailsTabs` is not `false`. */
  'details-tabs'?(props: DetailsTabsSlotProps<E>): unknown
  'edge-label'?(props: EdgeLabelSlotProps<L>): unknown
  /** Body of a connection window, replacing the package's own rows. */
  'link-details'?(props: LinkDetailsSlotProps<L>): unknown
  /** The edit form of an entity window, replacing the package's own controls. */
  'details-edit'?(props: EditSlotProps<AssetEntity<E>>): unknown
  /** The edit form of a connection window. */
  'link-edit'?(props: EditSlotProps<AssetLink<L>>): unknown
  /**
   * A row of actions pinned under a details window's body, replacing the
   * built-in Edit and Save buttons.
   */
  'details-footer'?(props: DetailsFooterSlotProps<E>): unknown
  /** Contents of the tooltip, replacing the package's own. */
  tooltip?(props: TooltipSlotProps<E, L>): unknown
  /**
   * Pills at the top centre of the canvas, under the toolbar: a "viewing the
   * past" notice, say. Build them out of the exported `<MapPill>`.
   */
  'top-center'?(props: EmptySlotProps): unknown
  /**
   * A bar along the bottom of the canvas — a timeline. The legend and the
   * corner controls move up to stay clear of it.
   */
  bottom?(props: EmptySlotProps): unknown
} & {
  [type: `node-${string}`]: ((props: NodeSlotProps<E>) => unknown) | undefined
}

/**
 * The component's imperative API — what `defineExpose` returns.
 *
 * Kept as a standalone type so consumers can annotate a template ref:
 * `InstanceType<typeof AssetMap>` is not usable on a generic component.
 */
export interface AssetMapExposed<E = unknown, L = unknown> {
  /** Original ids after view, filters and the current link visibility mode, before folding. */
  getVisibleProjection: () => ProjectionResult
  fitView: () => Promise<void>
  focus: (id: EntityId, options?: FocusOptions) => Promise<void>
  relayout: () => Promise<void>
  /**
   * Returns the path in original entity ids, or an empty array if there is none.
   *
   * `options` override `pathOptions` for this one call.
   */
  highlightPath: (from: EntityId, to: EntityId, options?: PathOptions) => EntityId[]
  clearHighlight: () => void
  getGraph: () => AssetGraph<E, L>
  /**
   * Every node's current position, engine output included.
   *
   * A snapshot of the whole picture. To persist and restore a layout, bind
   * `v-model:positions` instead — it holds only the deliberate moves, which is
   * what keeps a saved arrangement valid after the data changes.
   *
   * Keyed by node id: a folded group reports under the group's own id, since
   * its members are not on screen and have no position of their own.
   */
  getPositions: () => Record<EntityId, XY>
  /** Forgets every hand-placed position, handing the map back to the engine. */
  resetPositions: () => void
  /**
   * Replaces one entity, by id, without a new `entities` array.
   *
   * For applications that keep a large dataset outside Vue's reactivity
   * (`shallowRef`, `markRaw`) and would rather say "this one changed" than hand
   * the map a fresh array of a hundred thousand records for one edit. Nothing is
   * laid out again and nothing is remounted; the node and any window showing it
   * pick up the new record.
   *
   * Only for an entity already on the map, with the same `parentId`: adding,
   * removing and re-parenting change the structure and go through the array.
   * Pass a new object rather than the old one mutated. The replacement holds
   * until `entities` changes. Returns whether it was applied.
   */
  updateEntity: (entity: AssetEntity<E>) => boolean
  /** Zooms in by a step, around the middle of the free part of the canvas. */
  zoomIn: () => Promise<void>
  /** Zooms out by a step. */
  zoomOut: () => Promise<void>
  /** Flies to a detail level by id; does nothing without `detailLevels`. */
  setDetailLevel: (id: string) => Promise<void>
  /**
   * Folds or unfolds a node's branch — the button on the node itself.
   * Returns whether the branch is folded now.
   */
  toggleSubtree: (id: EntityId) => boolean
  /** Unfolds every folded branch. */
  expandAllSubtrees: () => void
  /** Clusters on screen at the current detail level. */
  getClusters: () => readonly MapCluster[]
}
