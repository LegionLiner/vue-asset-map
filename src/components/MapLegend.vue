<script setup lang="ts">
import { computed } from 'vue'
import { useTranslate } from '../composables/useTranslate'
import type { LinkTypeDef } from '../types/linkType'
import type { LegendItemDef } from '../types/view'
import type { ResolvedNodeMarker } from '../types/marker'

/**
 * The legend, bottom-left of the canvas: one line that explains the picture.
 *
 * It says what the lines mean — or, in a view about networks, which colour is
 * which network — then any states the application names, then how many nodes
 * the map holds and how many of them a filter left.
 *
 * Each line swatch draws the actual line the map draws — same colour, same
 * dash, same width — rather than a generic swatch. A legend that only
 * approximates what is on screen is worse than none, because it has to be
 * trusted to be read. Pointing at a kind of line lights up the lines of that
 * kind; clicking a network pins it.
 */
const props = withDefaults(
  defineProps<{
    types: readonly LinkTypeDef[]
    /** What the legend explains. */
    mode?: 'links' | 'markers'
    /** Caption at the start of the line. */
    title?: string
    /** States and marks after the lines. */
    items?: readonly LegendItemDef[]
    /** Markers with how many members are on the map, for `mode: 'markers'`. */
    markers?: readonly { marker: ResolvedNodeMarker; count: number }[]
    selectedMarker?: string
    /** Nodes on the map, and how many a filter left. */
    counts?: { total: number; visible: number }
    /** Folded branches, for "expand all". */
    collapsedCount?: number
  }>(),
  { mode: 'links', items: () => [], markers: () => [], collapsedCount: 0 },
)

const emit = defineEmits<{
  'hover-type': [id: string | undefined]
  'hover-marker': [id: string | undefined]
  'toggle-marker': [id: string]
  'expand-all': []
}>()

const t = useTranslate()

/** A kind with neither colour nor dash is indistinguishable from the default. */
const rows = computed(() => props.types.filter((type) => type.color ?? type.dash ?? type.width))

const caption = computed(() => props.title ?? t.value('legend.label'))

const countText = computed(() => {
  const counts = props.counts
  if (!counts) return undefined
  return counts.visible < counts.total
    ? t.value('legend.shown', { visible: counts.visible, total: counts.total })
    : t.value('legend.total', { count: counts.total })
})

const hasContent = computed(
  () =>
    rows.value.length > 0 ||
    props.items.length > 0 ||
    (props.mode === 'markers' && props.markers.length > 0) ||
    countText.value !== undefined,
)
</script>

<template>
  <div v-if="hasContent" class="vam-legend" :aria-label="caption" role="group">
    <span class="vam-legend__title">{{ caption }}</span>

    <template v-if="mode === 'links'">
      <span
        v-for="type in rows"
        :key="type.id"
        class="vam-legend__row vam-legend__row--interactive"
        @mouseenter="emit('hover-type', type.id)"
        @mouseleave="emit('hover-type', undefined)"
      >
        <svg class="vam-legend__swatch" viewBox="0 0 24 8" aria-hidden="true">
          <line
            x1="0"
            y1="4"
            x2="24"
            y2="4"
            :stroke="type.color ?? 'var(--vam-edge)'"
            :stroke-width="type.width ?? 2"
            :stroke-dasharray="type.dash"
          />
        </svg>
        <span class="vam-legend__label">{{ type.label ?? type.id }}</span>
      </span>
    </template>

    <template v-else>
      <button
        v-for="entry in markers"
        :key="entry.marker.id"
        type="button"
        class="vam-legend__row vam-legend__row--interactive vam-legend__marker"
        :class="{ 'vam-legend__row--on': selectedMarker === entry.marker.id }"
        :aria-pressed="selectedMarker === entry.marker.id"
        :title="entry.marker.description"
        @mouseenter="emit('hover-marker', entry.marker.id)"
        @mouseleave="emit('hover-marker', undefined)"
        @focus="emit('hover-marker', entry.marker.id)"
        @blur="emit('hover-marker', undefined)"
        @click="emit('toggle-marker', entry.marker.id)"
      >
        <i class="vam-legend__dot" :style="{ backgroundColor: entry.marker.color }" />
        <span class="vam-legend__label">{{ entry.marker.label }}</span>
      </button>
    </template>

    <template v-if="items.length > 0">
      <span class="vam-legend__separator" aria-hidden="true" />
      <span v-for="item in items" :key="item.id" class="vam-legend__row">
        <svg v-if="item.shape === 'line'" class="vam-legend__swatch" viewBox="0 0 24 8" aria-hidden="true">
          <line
            x1="0"
            y1="4"
            x2="24"
            y2="4"
            :stroke="item.color"
            stroke-width="2"
            :stroke-dasharray="item.dash"
          />
        </svg>
        <i v-else-if="item.shape === 'ring'" class="vam-legend__ring" :style="{ borderColor: item.color }" />
        <i v-else class="vam-legend__dot" :style="{ backgroundColor: item.color }" />
        <span class="vam-legend__label">{{ item.label }}</span>
      </span>
    </template>

    <template v-if="countText">
      <span class="vam-legend__separator" aria-hidden="true" />
      <span class="vam-legend__count">{{ countText }}</span>
    </template>

    <template v-if="collapsedCount > 0">
      <span class="vam-legend__separator" aria-hidden="true" />
      <span class="vam-legend__collapsed">
        {{ t('legend.collapsed', { count: collapsedCount }) }} ·
        <button type="button" class="vam-legend__action" @click="emit('expand-all')">
          {{ t('legend.expandAll') }}
        </button>
      </span>
    </template>
  </div>
</template>

<style>
.vam-legend {
  position: absolute;
  z-index: 10;
  bottom: calc(var(--vam-space-3) + var(--vam-inset-bottom));
  left: calc(var(--vam-space-3) + var(--vam-inset-left));
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 14px;
  box-sizing: border-box;
  max-width: calc(
    100% - var(--vam-space-5) - var(--vam-inset-left) - var(--vam-inset-right) -
      var(--vam-legend-reserve, 0px)
  );
  padding: var(--vam-space-2) var(--vam-space-3);
  border-radius: var(--vam-radius-lg);
  background: var(--vam-surface);
  box-shadow: var(--vam-window-shadow);
  color: var(--vam-fg);
  font-family: var(--vam-font);
  font-size: var(--vam-font-size-sm);
  line-height: var(--vam-line-height-sm);
  transition:
    left var(--vam-transition),
    bottom var(--vam-transition);
}

.vam-legend__title {
  color: var(--vam-fg-subtle);
  font-weight: var(--vam-font-weight-bold);
}

.vam-legend__row {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}

.vam-legend__row--interactive {
  margin: -2px -4px;
  padding: 2px 4px;
  border: 0;
  border-radius: var(--vam-radius-sm);
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: default;
}

.vam-legend__marker {
  cursor: pointer;
}

.vam-legend__row--interactive:hover,
.vam-legend__row--on {
  background: var(--vam-accent-soft);
}

.vam-legend__marker:focus-visible {
  outline: 2px solid var(--vam-focus-ring);
  outline-offset: 1px;
}

.vam-legend__swatch {
  flex: 0 0 auto;
  width: 20px;
  height: var(--vam-legend-swatch-size);
}

.vam-legend__dot {
  flex: 0 0 auto;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.vam-legend__ring {
  flex: 0 0 auto;
  box-sizing: border-box;
  width: 10px;
  height: 10px;
  border: 2px solid;
  border-radius: 50%;
  background: transparent;
}

.vam-legend__label {
  color: var(--vam-fg);
}

.vam-legend__separator {
  width: 1px;
  height: 14px;
  background: var(--vam-window-border);
}

.vam-legend__count,
.vam-legend__collapsed {
  color: var(--vam-fg-subtle);
  white-space: nowrap;
}

.vam-legend__collapsed {
  font-weight: var(--vam-font-weight-bold);
}

.vam-legend__action {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--vam-fg-subtle);
  font: inherit;
  cursor: pointer;
}

.vam-legend__action:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}
</style>
