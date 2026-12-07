<script setup lang="ts">
import { useTranslate } from '../../composables/useTranslate'
import { IconFit, IconMinus, IconPlus } from '../icons/index'

/**
 * Zoom in, zoom out, fit — a column of three buttons.
 *
 * The map decides what each does: zooming round the middle of the free part of
 * the canvas, fitting past the panels. The control only asks.
 */
const emit = defineEmits<{
  'zoom-in': []
  'zoom-out': []
  fit: []
}>()

const t = useTranslate()
</script>

<template>
  <div class="vam-zoom" role="group" :aria-label="t('controls.fitView')">
    <button
      type="button"
      class="vam-zoom__button"
      :aria-label="t('controls.zoomIn')"
      :title="`${t('controls.zoomIn')} (+)`"
      @click="emit('zoom-in')"
    >
      <IconPlus />
    </button>
    <button
      type="button"
      class="vam-zoom__button"
      :aria-label="t('controls.zoomOut')"
      :title="`${t('controls.zoomOut')} (−)`"
      @click="emit('zoom-out')"
    >
      <IconMinus />
    </button>
    <button
      type="button"
      class="vam-zoom__button"
      :aria-label="t('controls.fitView')"
      :title="`${t('controls.fitView')} (0)`"
      @click="emit('fit')"
    >
      <IconFit />
    </button>
  </div>
</template>

<style>
.vam-zoom {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: var(--vam-space-1);
  border-radius: var(--vam-radius-lg);
  background: var(--vam-surface);
  box-shadow: var(--vam-window-shadow);
}

.vam-zoom__button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: var(--vam-radius-md);
  background: transparent;
  color: var(--vam-fg-subtle);
  cursor: pointer;
  transition: background var(--vam-transition);
}

.vam-zoom__button:hover {
  background: var(--vam-accent-soft);
}

.vam-zoom__button:focus-visible {
  outline: 2px solid var(--vam-focus-ring);
  outline-offset: 1px;
}
</style>
