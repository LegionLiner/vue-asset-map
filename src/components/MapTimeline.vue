<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useTranslate } from '../composables/useTranslate'
import { IconCross, IconPause, IconPlay } from './icons/index'

/** One moment on the timeline: a change, an incident. */
export interface TimelineEvent {
  id: string
  /** Epoch milliseconds. */
  at: number
  /** What happened, shown next to the time once the timeline reaches it. */
  label?: string
  /** Colour of its dot. Omitted, the accent colour. */
  color?: string
}

/**
 * A timeline for the `#bottom` slot: the moment the map shows, the events
 * along the way, and a play button.
 *
 * It does not play by itself. `v-model:playing` says whether it should, and the
 * application advances `v-model` at whatever pace suits its data — a history
 * of three changes and one of three thousand do not play at the same speed.
 * Dragging along the track seeks, snapping to an event when one is close.
 */
const props = withDefaults(
  defineProps<{
    events: readonly TimelineEvent[]
    /** Start of the track; the first event by default. */
    from?: number
    /** End of the track; the last event by default. */
    to?: number
    /** How many dates are marked under the track. */
    ticks?: number
    formatTime?: (at: number) => string
    formatTick?: (at: number) => string
    closable?: boolean
  }>(),
  { ticks: 16, closable: true },
)

/** The moment on screen, in epoch milliseconds. */
const model = defineModel<number>({ required: true })
const playing = defineModel<boolean>('playing', { default: false })

const emit = defineEmits<{ close: [] }>()

const t = useTranslate()

const sorted = computed(() => [...props.events].sort((a, b) => a.at - b.at))

const range = computed(() => {
  const list = sorted.value
  const from = props.from ?? list[0]?.at ?? model.value
  const to = props.to ?? list[list.length - 1]?.at ?? model.value
  return { from, to: to > from ? to : from + 1 }
})

const pct = (at: number): number => {
  const { from, to } = range.value
  return Math.min(100, Math.max(0, ((at - from) / (to - from)) * 100))
}

/** The last event at or before the current moment: what the map shows the result of. */
const currentEvent = computed(() => {
  let found: TimelineEvent | undefined
  for (const event of sorted.value) {
    if (event.at <= model.value) found = event
    else break
  }
  return found
})

const pad = (value: number): string => String(value).padStart(2, '0')

function defaultTime(at: number): string {
  const date = new Date(at)
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function defaultTick(at: number): string {
  const date = new Date(at)
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}`
}

const timeText = computed(() => (props.formatTime ?? defaultTime)(model.value))

const tickMarks = computed(() => {
  const count = Math.max(2, props.ticks)
  const { from, to } = range.value
  const format = props.formatTick ?? defaultTick
  return Array.from({ length: count }, (_, index) => {
    const at = from + ((to - from) * (index + 0.5)) / count
    return { at, left: pct(at), text: format(at) }
  })
})

/* ---------------------------------------------------------------- seeking -- */

const track = ref<HTMLElement>()
let seeking = false

/** Snap distance, in px along the track: closer than this to an event lands on it. */
const SNAP_PX = 8

function timeAt(clientX: number): number | undefined {
  const element = track.value
  if (!element) return undefined
  const rect = element.getBoundingClientRect()
  if (rect.width === 0) return undefined
  const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
  const { from, to } = range.value
  let at = from + ratio * (to - from)
  const snap = (SNAP_PX / rect.width) * (to - from)
  let best = snap
  for (const event of sorted.value) {
    const distance = Math.abs(event.at - at)
    if (distance <= best) {
      best = distance
      at = event.at
    }
  }
  return at
}

function onPointerDown(event: PointerEvent): void {
  seeking = true
  playing.value = false
  track.value?.setPointerCapture?.(event.pointerId)
  const at = timeAt(event.clientX)
  if (at !== undefined) model.value = at
}

function onPointerMove(event: PointerEvent): void {
  if (!seeking) return
  const at = timeAt(event.clientX)
  if (at !== undefined) model.value = at
}

function onPointerUp(event: PointerEvent): void {
  seeking = false
  track.value?.releasePointerCapture?.(event.pointerId)
}

/** Arrow keys step from event to event. */
function onKeydown(event: KeyboardEvent): void {
  const list = sorted.value
  if (event.key === 'ArrowRight') {
    const next = list.find((candidate) => candidate.at > model.value)
    if (next) model.value = next.at
    event.preventDefault()
  } else if (event.key === 'ArrowLeft') {
    const previous = [...list].reverse().find((candidate) => candidate.at < model.value)
    if (previous) model.value = previous.at
    event.preventDefault()
  } else if (event.key === 'Home') {
    model.value = range.value.from
    event.preventDefault()
  } else if (event.key === 'End') {
    model.value = range.value.to
    event.preventDefault()
  }
}

// Reaching the end stops playback: there is nothing left to show.
watch(model, (at) => {
  if (playing.value && at >= range.value.to) playing.value = false
})

onBeforeUnmount(() => {
  seeking = false
})
</script>

<template>
  <section class="vam-timeline" :aria-label="t('timeline.label')">
    <div class="vam-timeline__head">
      <button
        type="button"
        class="vam-timeline__play"
        :aria-label="playing ? t('timeline.pause') : t('timeline.play')"
        :aria-pressed="playing"
        @click="playing = !playing"
      >
        <IconPause v-if="playing" />
        <IconPlay v-else />
      </button>
      <b class="vam-timeline__time">{{ timeText }}</b>
      <span v-if="currentEvent?.label" class="vam-timeline__event">
        <i
          class="vam-timeline__event-dot"
          :style="currentEvent.color ? { backgroundColor: currentEvent.color } : undefined"
        />
        {{ currentEvent.label }}
      </span>
      <span class="vam-timeline__spacer" />
      <slot name="actions" />
      <button
        v-if="closable"
        type="button"
        class="vam-timeline__close"
        :aria-label="t('timeline.close')"
        :title="t('timeline.close')"
        @click="emit('close')"
      >
        <IconCross />
      </button>
    </div>

    <div
      ref="track"
      class="vam-timeline__track"
      role="slider"
      tabindex="0"
      :aria-label="t('timeline.seek')"
      :aria-valuemin="range.from"
      :aria-valuemax="range.to"
      :aria-valuenow="model"
      :aria-valuetext="timeText"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @keydown="onKeydown"
    >
      <span class="vam-timeline__rail" />
      <span class="vam-timeline__fill" :style="{ width: `${pct(model)}%` }" />
      <i
        v-for="event in sorted"
        :key="event.id"
        class="vam-timeline__dot"
        :class="{ 'vam-timeline__dot--ahead': event.at > model }"
        :style="{ left: `${pct(event.at)}%`, ...(event.color ? { backgroundColor: event.color } : {}) }"
        :title="event.label"
      />
      <span class="vam-timeline__handle" :style="{ left: `${pct(model)}%` }" />
    </div>

    <div class="vam-timeline__ticks" aria-hidden="true">
      <span
        v-for="tick in tickMarks"
        :key="tick.at"
        class="vam-timeline__tick"
        :style="{ left: `${tick.left}%` }"
      >
        {{ tick.text }}
      </span>
    </div>
  </section>
</template>

<style>
.vam-timeline {
  display: flex;
  flex-direction: column;
  gap: var(--vam-space-1);
  box-sizing: border-box;
  padding: 10px var(--vam-space-4) var(--vam-space-2);
  border-radius: var(--vam-radius-lg);
  background: var(--vam-surface);
  box-shadow: var(--vam-window-shadow);
  color: var(--vam-fg);
  font-family: var(--vam-font);
  font-size: var(--vam-font-size);
}

.vam-timeline__head {
  display: flex;
  align-items: center;
  gap: var(--vam-space-3);
  min-width: 0;
}

.vam-timeline__play {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--vam-accent);
  color: var(--vam-accent-fg);
  cursor: pointer;
}

.vam-timeline__play:focus-visible,
.vam-timeline__close:focus-visible,
.vam-timeline__track:focus-visible {
  outline: 2px solid var(--vam-focus-ring);
  outline-offset: 2px;
}

.vam-timeline__time {
  font-size: var(--vam-font-size-lg);
  font-weight: var(--vam-font-weight-bold);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.vam-timeline__event {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
  color: var(--vam-fg-subtle);
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vam-timeline__event-dot {
  flex: 0 0 auto;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--vam-accent);
}

.vam-timeline__spacer {
  flex: 1 1 auto;
}

.vam-timeline__close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: var(--vam-radius-md);
  background: transparent;
  color: var(--vam-fg-subtle);
  cursor: pointer;
}

.vam-timeline__close:hover {
  background: var(--vam-accent-soft);
}

.vam-timeline__track {
  position: relative;
  height: 18px;
  margin: 0 4px;
  cursor: pointer;
  touch-action: none;
}

.vam-timeline__rail,
.vam-timeline__fill {
  position: absolute;
  top: 50%;
  left: 0;
  height: 3px;
  border-radius: 2px;
  transform: translateY(-50%);
}

.vam-timeline__rail {
  right: 0;
  background: var(--vam-border);
}

.vam-timeline__fill {
  background: var(--vam-accent);
}

.vam-timeline__dot {
  position: absolute;
  top: 50%;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--vam-accent);
  transform: translate(-50%, -50%);
}

.vam-timeline__dot--ahead {
  opacity: 0.45;
}

.vam-timeline__handle {
  position: absolute;
  top: 50%;
  box-sizing: border-box;
  width: 16px;
  height: 16px;
  border: 2px solid var(--vam-accent);
  border-radius: 50%;
  background: var(--vam-surface);
  transform: translate(-50%, -50%);
  pointer-events: none;
}

.vam-timeline__ticks {
  position: relative;
  height: 16px;
  margin: 0 4px;
}

.vam-timeline__tick {
  position: absolute;
  color: var(--vam-fg-muted);
  font-size: 11px;
  white-space: nowrap;
  transform: translateX(-50%);
}
</style>
