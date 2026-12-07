import { computed, onScopeDispose, ref, watch, type ComputedRef, type Ref } from 'vue'
import { applyFilters, facetCounts, isFilterActive } from '../core/filter'
import type { EntityId } from '../types/entity'
import type { FacetCounts, FilterOptions, FilterResult, FilterState } from '../types/filter'
import type { AssetGraph } from '../types/graph'
import type { ProjectionResult } from '../types/view'

/** Return value of {@link useFilters}. */
export interface UseFiltersReturn {
  result: ComputedRef<FilterResult>
  /** Counted over the projection, so counts do not collapse as you select. */
  facets: ComputedRef<FacetCounts>
  /** Whether anything is hidden: what decides which nodes stay on the map. */
  active: ComputedRef<boolean>
  /** Entities surviving both the view and the filter. */
  visibleIds: ComputedRef<ReadonlySet<EntityId>>
  /** Direct hits; these are the ones the render highlights. */
  matchedIds: ComputedRef<ReadonlySet<EntityId>>
  /**
   * Whether the hits are singled out — everything else dimmed.
   *
   * The same as `active` in `'filter'` mode. In `'highlight'` mode only a typed
   * query singles anything out: facets there hide, and what is left is all hits.
   */
  highlighting: ComputedRef<boolean>
  /** The debounced query, as applied. */
  query: ComputedRef<string>
}

const DEFAULT_DEBOUNCE_MS = 200

const NO_IDS: ReadonlySet<EntityId> = new Set()

/**
 * Search and facet filtering on top of the view projection.
 *
 * Debouncing lives here rather than in `core`: the core stays a synchronous pure
 * function, while "do not recompute the graph on every keystroke" is a property
 * of the UI. Only the text query is debounced — clicking a facet is a single
 * deliberate act, and delaying it would just feel sluggish.
 *
 * In `'highlight'` mode the query is kept apart from the facets: the facets
 * decide what is on the map, the query only what stands out on it. Searching
 * then never rearranges what someone is looking at.
 */
export function useFilters<E, L>(
  graph: Ref<AssetGraph<E, L>> | ComputedRef<AssetGraph<E, L>>,
  projection: Ref<ProjectionResult> | ComputedRef<ProjectionResult>,
  filters: Ref<FilterState>,
  options: Ref<FilterOptions | undefined>,
  debounceMs: Ref<number | undefined>,
  mode?: Ref<'filter' | 'highlight' | undefined>,
): UseFiltersReturn {
  const debouncedQuery = ref(filters.value.query)
  let timer: ReturnType<typeof setTimeout> | undefined

  const clearTimer = (): void => {
    if (timer !== undefined) {
      clearTimeout(timer)
      timer = undefined
    }
  }

  watch(
    () => filters.value.query,
    (query) => {
      clearTimer()
      const delay = debounceMs.value ?? DEFAULT_DEBOUNCE_MS
      // Clearing the field applies at once: no reason to wait to get the map back.
      if (delay <= 0 || query.length === 0) {
        debouncedQuery.value = query
        return
      }
      timer = setTimeout(() => {
        debouncedQuery.value = query
        timer = undefined
      }, delay)
    },
  )

  onScopeDispose(clearTimer)

  const highlightMode = computed(() => mode?.value === 'highlight')

  // State carrying the debounced query — this is what reaches the core. In
  // highlight mode the query stays out of it: it hides nothing there.
  const effectiveState = computed<FilterState>(() => ({
    ...filters.value,
    query: highlightMode.value ? '' : debouncedQuery.value,
  }))

  const scope = computed<FilterOptions>(() => ({
    ...options.value,
    restrictTo: projection.value.entityIds,
    restrictToLinks: projection.value.linkIds,
  }))

  const result = computed(() => applyFilters(graph.value, effectiveState.value, scope.value))

  // Facets are counted over the projection, not over the filter result: picking
  // "offline" would otherwise zero every other counter, leaving nowhere to go
  // back to. Group definitions come along, since values are collected from them.
  const facets = computed(() => facetCounts(graph.value, projection.value.entityIds, options.value?.groups))

  const active = computed(() => isFilterActive(effectiveState.value))

  const queryActive = computed(() => debouncedQuery.value.trim().length > 0)

  /** Query hits in highlight mode: only among what the facets left, and no neighbours. */
  const queryMatches = computed<ReadonlySet<EntityId>>(() => {
    if (!highlightMode.value || !queryActive.value) return NO_IDS
    return applyFilters(
      graph.value,
      { query: debouncedQuery.value, types: [], statuses: [] },
      {
        ...(options.value?.searchFields ? { searchFields: options.value.searchFields } : {}),
        neighborDepth: 0,
        keepPathToRoot: false,
        restrictTo: result.value.visibleIds,
      },
    ).matchedIds
  })

  const matchedIds = computed<ReadonlySet<EntityId>>(() =>
    highlightMode.value && queryActive.value ? queryMatches.value : result.value.matchedIds,
  )

  const highlighting = computed(() => (highlightMode.value ? queryActive.value : active.value))

  return {
    result,
    facets,
    active,
    visibleIds: computed(() => result.value.visibleIds),
    matchedIds,
    highlighting,
    query: computed(() => debouncedQuery.value),
  }
}
