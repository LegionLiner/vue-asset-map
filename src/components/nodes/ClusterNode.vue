<script setup lang="ts">
import { computed } from 'vue'
import { Handle, Position } from '@vue-flow/core'
import { useMapContext } from '../../composables/useMapContext'
import type { AssetNodeData } from '../../composables/useFlowElements'
import { IconOpen } from '../icons/index'

/**
 * A cluster of the detail ladder: several nodes standing as one.
 *
 * The count takes the middle — folding must not look like data going missing —
 * and the ring around it says what the count is made of: online against
 * offline by default, or whatever `clusterRing` splits it by. The icon is the
 * kind most members share, drawn once the circle is big enough to hold both.
 *
 * Clicking does not select anything: there is no single record behind a
 * cluster. It zooms in until the cluster comes apart.
 */
const props = defineProps<{
  id: string
  data?: AssetNodeData
}>()

const map = useMapContext()

const cluster = computed(() => (props.data?.variant === 'cluster' ? props.data.cluster : undefined))

const count = computed(() => cluster.value?.entityIds.length ?? 0)
const size = computed(() => cluster.value?.size ?? 44)

/** Gap between two arcs, in px along the ring: enough to tell them apart. */
const ARC_GAP = 2.5
/** Below this diameter the circle holds the count alone. */
const ICON_MIN_SIZE = 54

const ring = computed(() => {
  const current = cluster.value
  if (!current) return []
  const segments = map.clusterRingOf(current).filter((segment) => segment.value > 0)
  const total = segments.reduce((sum, segment) => sum + segment.value, 0)
  if (total === 0) return []

  const radius = size.value / 2 - 3
  const circumference = 2 * Math.PI * radius
  const gap = segments.length > 1 ? ARC_GAP : 0
  let offset = 0
  return segments.map((segment) => {
    const length = (segment.value / total) * circumference
    const arc = {
      color: segment.color,
      radius,
      dash: `${Math.max(0, length - gap)} ${circumference - Math.max(0, length - gap)}`,
      offset: -(offset + gap / 2),
    }
    offset += length
    return arc
  })
})

/** The kind most members share, for the icon. */
const dominantType = computed(() => {
  const current = cluster.value
  if (!current) return undefined
  const counts = new Map<string, number>()
  let best: string | undefined
  let bestCount = 0
  for (const entityId of current.entityIds) {
    const type = map.entityById(entityId)?.type
    if (type === undefined) continue
    const next = (counts.get(type) ?? 0) + 1
    counts.set(type, next)
    if (next > bestCount) {
      bestCount = next
      best = type
    }
  }
  return best
})

const icon = computed(() =>
  size.value >= ICON_MIN_SIZE && dominantType.value ? map.iconFor(dominantType.value) : undefined,
)

const matches = computed(() => map.matchCountOf(props.id))

const classes = computed(() => [
  'vam-node',
  'vam-cluster',
  {
    'vam-node--dimmed': map.isDimmed(props.id),
    'vam-node--faded': map.isFaded(props.id),
    'vam-node--hovered': map.isHovered(props.id),
    'vam-node--highlighted': map.isHighlighted(props.id),
    'vam-cluster--active': matches.value > 0 || map.containsSelection(props.id),
    'vam-cluster--selected': map.containsSelection(props.id),
  },
])

const showLabel = computed(() => cluster.value?.showLabel === true && map.isLabelShown(props.id))

const ariaLabel = computed(
  () =>
    `${cluster.value?.label ?? props.id}. ${map.t('cluster.members', { count: count.value })}. ${map.t('cluster.hint')}`,
)

function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Enter' && event.key !== ' ') return
  event.preventDefault()
  map.onClusterClick(props.id, new MouseEvent('click'))
}
</script>

<template>
  <div
    :class="classes"
    :style="{ '--vam-node-d': `${size}px` }"
    role="button"
    tabindex="0"
    :aria-label="ariaLabel"
    @click="map.onClusterClick(id, $event)"
    @keydown="onKeydown"
  >
    <div
      class="vam-node__circle vam-cluster__circle"
      @mouseenter="map.onHover({ kind: 'node', id }, $event)"
      @mousemove="map.onHover({ kind: 'node', id }, $event)"
      @mouseleave="map.onHover(undefined)"
    >
      <Handle type="target" :position="Position.Top" class="vam-node__handle" />
      <Handle type="source" :position="Position.Bottom" class="vam-node__handle" />

      <svg
        class="vam-cluster__ring"
        :viewBox="`0 0 ${size} ${size}`"
        :width="size"
        :height="size"
        aria-hidden="true"
      >
        <circle
          v-for="(arc, index) in ring"
          :key="index"
          :cx="size / 2"
          :cy="size / 2"
          :r="arc.radius"
          :stroke="arc.color"
          :stroke-dasharray="arc.dash"
          :stroke-dashoffset="arc.offset"
          class="vam-cluster__arc"
        />
      </svg>

      <span class="vam-cluster__body">
        <component :is="icon" v-if="icon" class="vam-cluster__icon" />
        <span class="vam-cluster__count" :class="{ 'vam-cluster__count--large': size >= 72 }">
          {{ count }}
        </span>
      </span>

      <span class="vam-cluster__open" aria-hidden="true"><IconOpen /></span>

      <span
        v-if="matches > 0"
        class="vam-cluster__matches"
        :title="map.t('cluster.matches', { count: matches })"
      >
        {{ matches }}
      </span>
    </div>

    <div v-if="showLabel" class="vam-node__below vam-cluster__below">
      <div class="vam-node__info vam-cluster__label">
        <span class="vam-node__label">{{ cluster?.label }}</span>
      </div>
    </div>
  </div>
</template>

<style>
.vam-cluster__circle {
  box-shadow: var(--vam-shadow-sm);
}

.vam-cluster:hover .vam-cluster__circle,
.vam-cluster.vam-node--hovered .vam-cluster__circle,
.vam-cluster--active .vam-cluster__circle {
  box-shadow: 0 0 0 7px var(--vam-node-halo);
}

.vam-cluster--selected .vam-cluster__circle {
  border-color: var(--vam-node-strong);
  border-width: 1.5px;
}

/* The ring runs from twelve o'clock, clockwise. */
.vam-cluster__ring {
  position: absolute;
  inset: -1px;
  transform: rotate(-90deg);
  pointer-events: none;
}

.vam-cluster__arc {
  fill: none;
  stroke-width: var(--vam-cluster-ring-width);
}

.vam-cluster__body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  pointer-events: none;
}

.vam-cluster__icon {
  width: 16px;
  height: 16px;
  color: var(--vam-node-icon);
}

.vam-cluster__count {
  color: var(--vam-fg);
  font-family: var(--vam-font-map);
  font-size: 12px;
  font-weight: var(--vam-font-weight-medium);
  line-height: 14px;
  font-variant-numeric: tabular-nums;
}

.vam-cluster__count--large {
  font-size: 14px;
  line-height: 16px;
}

/* The "open" chip on the ring, top-right: what clicking will do. */
.vam-cluster__open {
  position: absolute;
  top: calc(var(--vam-node-d) * 0.13 - 8px);
  right: calc(var(--vam-node-d) * 0.13 - 8px);
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 16px;
  height: 16px;
  border: 1px solid var(--vam-node-border);
  border-radius: 50%;
  background: var(--vam-node-bg);
  color: var(--vam-fg-subtle);
  pointer-events: none;
}

/* Search hits inside, top-left: the cluster is where to look. */
.vam-cluster__matches {
  position: absolute;
  top: calc(var(--vam-node-d) * 0.13 - 9px);
  left: calc(var(--vam-node-d) * 0.13 - 14px);
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  box-sizing: border-box;
  border-radius: 9px;
  background: var(--vam-accent);
  color: var(--vam-accent-fg);
  font-family: var(--vam-font-map);
  font-size: 11px;
  font-weight: var(--vam-font-weight-medium);
  line-height: 18px;
  text-align: center;
}

/* A cluster's caption names a place, not a host: bolder, and allowed to run
   wider than a node's plate. */
.vam-cluster__below,
.vam-cluster__label {
  max-width: 240px;
}

.vam-cluster__label .vam-node__label {
  font-weight: var(--vam-font-weight-medium);
}

/* Clusters and the nodes they give back come in softly as the level changes. */
.vam-cluster,
.vam-node {
  animation: vam-appear 220ms ease-out;
}

@keyframes vam-appear {
  from {
    opacity: 0;
    transform: scale(0.85);
  }
}

@media (prefers-reduced-motion: reduce) {
  .vam-cluster,
  .vam-node {
    animation: none;
  }
}
</style>
