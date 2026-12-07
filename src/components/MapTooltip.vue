<script setup lang="ts">
import { computed, ref, watchPostEffect } from 'vue'
import { useMapContext } from '../composables/useMapContext'
import { sublabelText } from '../core/sublabel'
import { isAggregatedLink } from '../core/collapse'
import type { MapTooltipTarget } from '../types/props'

/**
 * What is under the pointer, in a few lines.
 *
 * The package's own lines are deliberately plain — name, kind, addresses; the
 * size and make-up of a cluster; the two ends of a connection. Anything the
 * application knows better (open incidents, owners) goes in through `#tooltip`.
 */
const props = defineProps<{
  target: MapTooltipTarget
  /** Pointer position in canvas px. */
  x: number
  y: number
  /** Canvas size, to keep the tooltip inside it. */
  width: number
  height: number
}>()

const map = useMapContext()
const element = ref<HTMLElement>()
const size = ref({ width: 0, height: 0 })

watchPostEffect(() => {
  void props.target
  const box = element.value
  if (box) size.value = { width: box.offsetWidth, height: box.offsetHeight }
})

/** Offset from the pointer, flipped to the other side near an edge of the canvas. */
const OFFSET = 16

const position = computed(() => {
  let left = props.x + OFFSET
  let top = props.y + OFFSET
  if (props.width > 0 && left + size.value.width > props.width - 8) left = props.x - size.value.width - OFFSET
  if (props.height > 0 && top + size.value.height > props.height - 8)
    top = props.y - size.value.height - OFFSET
  return { left: `${Math.max(4, left)}px`, top: `${Math.max(4, top)}px` }
})

const slot = computed(() => map.slot('tooltip'))

/** Kinds inside a cluster or group, most common first: the top four. */
const makeUp = computed(() => {
  const target = props.target
  if (target.kind !== 'cluster' && target.kind !== 'group') return []
  const counts = new Map<string, number>()
  for (const member of target.members) counts.set(member.type, (counts.get(member.type) ?? 0) + 1)
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([type, count]) => ({ type, label: map.kindLabelOf(type), count }))
})

/** Members by status, in their status colours. */
const statuses = computed(() => {
  const target = props.target
  if (target.kind !== 'cluster' && target.kind !== 'group') return []
  const counts = new Map<string, number>()
  for (const member of target.members) {
    if (member.status === undefined) continue
    counts.set(member.status, (counts.get(member.status) ?? 0) + 1)
  }
  return [...counts].map(([status, count]) => ({ status, count, color: map.statusColorOf(status) }))
})

const edgeKind = computed(() => {
  const target = props.target
  if (target.kind !== 'edge') return undefined
  if (target.count > 1) return map.t('tooltip.links', { count: target.count })
  const type = target.link.type
  const declared = map.linkTypeOf(type)
  const speed = (target.link.meta as { speed?: unknown } | undefined)?.speed
  const kind = declared?.label ?? type
  if (isAggregatedLink(target.link)) return kind
  return [kind, typeof speed === 'string' && speed.length > 0 ? speed : undefined].filter(Boolean).join(', ')
})
</script>

<template>
  <div ref="element" class="vam-tooltip" :style="position" role="tooltip">
    <component :is="slot" v-if="slot" :target="target" />

    <template v-else-if="target.kind === 'node'">
      <div class="vam-tooltip__title">
        <b>{{ target.entity.label }}</b>
        <span class="vam-tooltip__muted">{{ map.kindLabelOf(target.entity.type) }}</span>
      </div>
      <div v-if="target.entity.sublabels?.length" class="vam-tooltip__muted">
        {{ target.entity.sublabels.map(sublabelText).join(', ') }}
      </div>
    </template>

    <template v-else-if="target.kind === 'cluster' || target.kind === 'group'">
      <div class="vam-tooltip__title">
        <b>{{ target.kind === 'cluster' ? target.cluster.label : target.group.bucket }}</b>
      </div>
      <div class="vam-tooltip__muted">{{ map.t('cluster.members', { count: target.members.length }) }}</div>
      <div v-if="makeUp.length" class="vam-tooltip__rows">
        <div v-for="row in makeUp" :key="row.type" class="vam-tooltip__row">
          <span>{{ row.label }}</span>
          <span class="vam-tooltip__muted">{{ row.count }}</span>
        </div>
      </div>
      <div v-if="statuses.length" class="vam-tooltip__statuses">
        <span v-for="entry in statuses" :key="entry.status" class="vam-tooltip__status">
          <i class="vam-tooltip__dot" :style="entry.color ? { backgroundColor: entry.color } : undefined" />
          {{ map.statusLabelOf(entry.status) }} {{ entry.count }}
        </span>
      </div>
      <div v-if="target.kind === 'cluster'" class="vam-tooltip__hint">{{ map.t('cluster.hint') }}</div>
    </template>

    <template v-else-if="target.kind === 'edge'">
      <div class="vam-tooltip__title">
        <b>{{ target.sourceLabel }} — {{ target.targetLabel }}</b>
      </div>
      <div v-if="edgeKind" class="vam-tooltip__muted">{{ edgeKind }}</div>
    </template>

    <template v-else-if="target.kind === 'marker'">
      <div class="vam-tooltip__title">
        <i class="vam-tooltip__dot" :style="{ backgroundColor: target.marker.color }" />
        <b>{{ target.marker.label }}</b>
      </div>
      <div class="vam-tooltip__muted">
        <template v-if="target.marker.description">{{ target.marker.description }},</template>
        {{ map.t('marker.count', { count: target.count }) }}
      </div>
      <div class="vam-tooltip__hint">{{ target.pinned ? map.t('marker.unpin') : map.t('marker.pin') }}</div>
    </template>
  </div>
</template>

<style>
.vam-tooltip {
  position: absolute;
  z-index: 45;
  max-width: 280px;
  padding: var(--vam-space-2) 10px;
  border: 1px solid var(--vam-window-border);
  border-radius: var(--vam-radius-md);
  background: var(--vam-surface);
  box-shadow: var(--vam-shadow-lg);
  color: var(--vam-fg);
  font-family: var(--vam-font);
  font-size: var(--vam-font-size-sm);
  line-height: 17px;
  pointer-events: none;
}

.vam-tooltip__title {
  display: flex;
  align-items: center;
  gap: 6px;
}

.vam-tooltip__title b {
  font-size: 13px;
  font-weight: var(--vam-font-weight-bold);
}

.vam-tooltip__muted {
  color: var(--vam-fg-subtle);
}

.vam-tooltip__rows {
  margin-top: 6px;
}

.vam-tooltip__row {
  display: flex;
  justify-content: space-between;
  gap: var(--vam-space-3);
}

.vam-tooltip__statuses {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin-top: 4px;
}

.vam-tooltip__status {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.vam-tooltip__dot {
  display: inline-block;
  flex: 0 0 auto;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--vam-status-unknown);
}

.vam-tooltip__hint {
  margin-top: 6px;
  color: var(--vam-fg-subtle);
  font-weight: var(--vam-font-weight-medium);
}
</style>
