<script setup lang="ts">
import { computed, ref } from 'vue'
import { useTranslate } from '../../composables/useTranslate'
import { useDraggableWindow } from '../../composables/useDraggableWindow'
import { IconChevron, IconChevronRight, IconDragHandle } from '../icons/index'
import type { DetailLevel } from '../../types/cluster'

/**
 * The detail ladder: which level is on screen, and a way to jump to another.
 *
 * It follows the zoom rather than driving it — scroll and the rung lights up on
 * its own; pick a rung and the map flies there. It can be dragged out of the
 * way by its grip and folded to a chip that still names the level.
 */
const props = defineProps<{
  levels: readonly DetailLevel[]
  /** Index of the level on screen. */
  current: number
}>()

const emit = defineEmits<{ select: [id: string] }>()

const t = useTranslate()
const { style, dragging, onPointerDown } = useDraggableWindow()

const collapsed = ref(false)

const currentLabel = computed(() => props.levels[props.current]?.label ?? '')
</script>

<template>
  <section
    class="vam-ladder"
    :class="{ 'vam-ladder--collapsed': collapsed, 'vam-ladder--dragging': dragging }"
    :style="style"
    :aria-label="t('ladder.label')"
  >
    <header class="vam-ladder__head" @pointerdown="onPointerDown">
      <span class="vam-ladder__grip" :aria-label="t('window.drag')" role="img"><IconDragHandle /></span>
      <span class="vam-ladder__title">{{ t('ladder.label') }}</span>
      <b v-if="collapsed" class="vam-ladder__current">{{ currentLabel }}</b>
      <button
        type="button"
        class="vam-ladder__toggle"
        :aria-label="collapsed ? t('ladder.expand') : t('ladder.collapse')"
        :aria-expanded="!collapsed"
        @click="collapsed = !collapsed"
      >
        <IconChevronRight v-if="collapsed" />
        <IconChevron v-else />
      </button>
    </header>

    <div v-if="!collapsed" class="vam-ladder__list">
      <button
        v-for="(level, index) in levels"
        :key="level.id"
        type="button"
        class="vam-ladder__item"
        :class="{ 'vam-ladder__item--current': index === current }"
        :aria-current="index === current ? 'true' : undefined"
        @click="emit('select', level.id)"
      >
        <i class="vam-ladder__dot" aria-hidden="true" />
        <span class="vam-ladder__label">{{ level.label }}</span>
        <!-- A bold copy, invisible, so the rung does not widen when it becomes current. -->
        <span class="vam-ladder__sizer" aria-hidden="true">{{ level.label }}</span>
      </button>
    </div>
  </section>
</template>

<style>
.vam-ladder {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 150px;
  padding: 6px;
  box-sizing: border-box;
  border-radius: var(--vam-radius-lg);
  background: var(--vam-surface);
  box-shadow: var(--vam-window-shadow);
  font-family: var(--vam-font);
}

.vam-ladder--collapsed {
  min-width: 0;
}

.vam-ladder__head {
  display: flex;
  align-items: center;
  gap: var(--vam-space-1);
  padding: 2px 2px 4px var(--vam-space-1);
  color: var(--vam-fg-subtle);
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.vam-ladder--collapsed .vam-ladder__head {
  padding-bottom: 2px;
}

.vam-ladder--dragging .vam-ladder__head {
  cursor: grabbing;
}

.vam-ladder__grip {
  display: flex;
  color: var(--vam-fg-muted);
  transform: scale(0.8);
}

.vam-ladder__title {
  flex: 1 1 auto;
  font-size: var(--vam-font-size-sm);
  font-weight: var(--vam-font-weight-bold);
  white-space: nowrap;
}

.vam-ladder__current {
  color: var(--vam-fg);
  font-size: var(--vam-font-size-sm);
  font-weight: var(--vam-font-weight-bold);
  white-space: nowrap;
}

.vam-ladder__toggle {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 0;
  border-radius: var(--vam-radius-sm);
  background: transparent;
  color: var(--vam-fg-subtle);
  cursor: pointer;
}

.vam-ladder__toggle svg {
  width: 16px;
  height: 16px;
}

.vam-ladder__toggle:hover {
  background: var(--vam-accent-soft);
}

.vam-ladder__list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.vam-ladder__item {
  display: grid;
  grid-template-columns: 6px 1fr;
  align-items: center;
  column-gap: var(--vam-space-2);
  height: 26px;
  padding: 0 var(--vam-space-2);
  border: 0;
  border-radius: var(--vam-radius-md);
  background: transparent;
  color: var(--vam-fg-subtle);
  font-family: var(--vam-font);
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

.vam-ladder__item:hover {
  background: var(--vam-accent-soft);
}

.vam-ladder__item:focus-visible {
  outline: 2px solid var(--vam-focus-ring);
  outline-offset: -2px;
}

.vam-ladder__label,
.vam-ladder__sizer {
  grid-row: 1;
  grid-column: 2;
  white-space: nowrap;
}

.vam-ladder__sizer {
  font-weight: var(--vam-font-weight-bold);
  visibility: hidden;
}

.vam-ladder__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--vam-border);
}

.vam-ladder__item--current {
  background: var(--vam-accent-soft);
  color: var(--vam-fg);
  font-weight: var(--vam-font-weight-bold);
}

.vam-ladder__item--current .vam-ladder__dot {
  background: var(--vam-accent);
}
</style>
