/**
 * The library core: plain TypeScript, free of Vue and VueFlow.
 *
 * This subpath (`vue-asset-map/core`) is usable without the renderer — to compute
 * a projection or a blast radius on the server, for instance.
 *
 * @packageDocumentation
 */

export { buildGraph, emptyGraph } from './graph'
export type { BuildGraphOptions } from './graph'
export { ancestorsOf, descendantsOf, incidentLinks, matchesLayers, otherEnd, parentIdOf } from './graph'

export { defaultLinkFilter, projectGraph, resolveView } from './project'

export {
  applyFilters,
  defaultSearchFields,
  emptyFilterState,
  facetCounts,
  groupValuesOf,
  isFilterActive,
  matchesQuery,
  selectedGroupCount,
} from './filter'

export { collapseGraph, groupIdFor, isAggregatedLink, isPageIdOf, pageIdFor } from './collapse'
export type { CollapseOptions } from './collapse'

export { sublabelText, toSublabel } from './sublabel'

export { clusterDiameter, clusterGraph, levelIndexForZoom, levelTargetZoom } from './cluster'
export type { ClusterGraphInput, ClusterGraphResult } from './cluster'
export { convexHull, polygonBounds, polygonPath, regionOutline, smoothPolygon } from './hull'
export { buildRegions, DEFAULT_REGION_PADDING } from './regions'
export { placeLabels } from './labels'
export type { LabelCandidate, LabelObstacle } from './labels'
export type { RegionMember } from './regions'

export { intersects, SpatialIndex, unionRect } from './spatial'
export type { Rect, SpatialIndexOptions } from './spatial'

export { blastRadius, findPaths, findShortestPath, neighborhood, neighbors } from './traverse'

export { connectionMarkers, topAnchors } from './markers'

// Field reading and writing: pure, and the only part of editing that has any
// logic worth testing without a DOM.
export { applyFields, fieldFromInput, fieldLabel, fieldToInput, readField, writeField } from './field'
export type { BlastRadiusOptions, FindPathsOptions, ShortestPathResult, TraversalScope } from './traverse'

export {
  cidrContains,
  extractIPv4,
  isIPv4Wildcard,
  matchesCidr,
  matchesWildcard,
  parseCidr,
  parseIPv4,
  wildcardToRegExp,
} from './ip'
export type { CidrRange } from './ip'

// Types come from their own modules rather than the `types/index` barrel: the
// barrel pulls in `types/theme`, which references Vue's `Component`. Even in a
// type-only import that would make "core without Vue" a matter of trust.
export type { Badge, EntityId, AssetEntity, Sublabel, XY } from '../types/entity'
export type { AssetLink } from '../types/link'
export type { AssetView, LegendItemDef, ProjectionResult } from '../types/view'
export type { GraphIssue, GraphIssueCode, AssetGraph } from '../types/graph'
export type {
  AggregatedLink,
  CollapsedGroup,
  CollapsedLink,
  CollapseResult,
  CollapseRule,
} from '../types/collapse'
export type {
  FacetCounts,
  FilterGroupDef,
  FilterGroupOption,
  FilterOptions,
  FilterResult,
  FilterState,
} from '../types/filter'
export type {
  ConnectionMarkerOptions,
  MarkerAnchor,
  NodeMarkerDef,
  ResolvedNodeMarker,
} from '../types/marker'
export type {
  ClusterRingFn,
  ClusterRingSegment,
  DetailLevel,
  MapCluster,
  RegionOptions,
  RegionShape,
} from '../types/cluster'
