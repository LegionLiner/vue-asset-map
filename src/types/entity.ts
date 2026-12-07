/** Identifier of an entity, unique across the whole dataset. */
export type EntityId = string

/** Point in canvas coordinates, in px — not screen coordinates. */
export interface XY {
  x: number
  y: number
}

/** Small marker drawn on top of a node, e.g. a vulnerability count or an alert. */
export interface Badge {
  id: string
  /** CSS color or a theme token name. */
  color?: string
  tooltip?: string
}

/**
 * A line under a node's label that carries more than text.
 *
 * In a view about addresses, each address belongs to a network, and the eye
 * looks for its colour before it reads the digits. `marker` ties the line to a
 * membership marker: while that marker is hovered or pinned, the lines of other
 * markers step back.
 */
export interface Sublabel {
  text: string
  /** CSS colour or a `var(--vam-*)` reference. */
  color?: string
  /** Id of the `NodeMarkerDef` this line belongs to. */
  marker?: string
}

/**
 * One node of the map. The library treats every field except `id` as
 * presentation data and never writes to it — entities passed in as props are
 * read-only.
 *
 * @typeParam M - shape of the consumer's own payload in `meta`.
 */
export interface AssetEntity<M = unknown> {
  id: EntityId
  /**
   * Selects the icon and the render component. An open string union: any value
   * is valid, unknown types fall back to the default node.
   */
  type: string
  label: string
  /** Extra lines under the label: IP, domain, FQDN — plain text or coloured lines. */
  sublabels?: (string | Sublabel)[]
  /** State indicator, mapped to a color through `themeConfig.statusColors`. */
  status?: string
  badges?: Badge[]
  /** Hierarchy used for grouping and collapsing. */
  parentId?: EntityId | null
  /** Pinned position; takes priority over whatever the layout engine computes. */
  position?: XY
  /** Consumer payload. Wrapped in `markRaw` internally — it is never made reactive. */
  meta?: M
}
