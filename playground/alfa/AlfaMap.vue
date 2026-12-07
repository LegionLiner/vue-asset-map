<script setup lang="ts">
/*
 * «Карта сети» по макетам «АльфаАктивы» — на одном только пакете.
 *
 * Здесь собрано всё, что видно на скриншотах: уровни детализации, сегменты,
 * подсети логического уровня, узлы под угрозой, фильтры, свёрнутые ветки,
 * карточка узла, история списком и таймлайном. Это же — образец того, как
 * подключить карту в приложении: данные, слоты и события, без правок пакета.
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  AssetMap,
  MapPill,
  MapTimeline,
  MapWindow,
  type AssetMapExposed,
  type ThemeMode,
} from 'vue-asset-map'
import {
  ALERTS,
  FILES,
  GROUPS,
  HISTORY,
  HISTORY_FROM,
  HISTORY_TO,
  INCIDENTS,
  LOGICAL,
  NODES,
  PHYSICAL,
  REGISTRY,
  SEGMENTS,
  SUBNETS,
  TYPES,
  branchSize,
  detailLevels,
  diameterOf,
  entities,
  filterGroups,
  kindLabels,
  links,
  linkSpeed,
  nodeState,
  regions,
  subnetMarkers,
  threatened,
  views,
  type AlfaNode,
  type SubnetId,
} from './data'
import { icon } from './icons'

const props = defineProps<{ theme: ThemeMode }>()

const map = ref<AssetMapExposed>()

const view = ref('physical')
const selection = ref<string[]>([])
const openDetails = ref<string[]>([])
const openLinks = ref<string[]>([])
const collapsedNodes = ref(new Set<string>())
const selectedMarker = ref<string>()
const detailLevel = ref<string>()

const kindIcons = Object.fromEntries(Object.entries(TYPES).map(([id, [, name]]) => [id, icon(name)]))

const themeConfig = {
  kindIcons,
  kindLabels,
  statusColors: { online: 'var(--vam-success)' },
  statusLabels: { online: 'В сети', offline: 'Не в сети' },
}

const filterOptions = { groups: filterGroups, neighborDepth: 0, keepPathToRoot: false }

const nodeSize = (entity: { meta?: unknown }): number => diameterOf(entity.meta as AlfaNode)

/** Имена держатся дольше у узлов периметра и «хабов», чем у листьев. */
const labelMinZoom = (entity: { meta?: unknown }): number => {
  const n = entity.meta as AlfaNode
  if (n.seg === 'perim') return 0.16
  return n.grp ? 0.95 : 0.42
}

/* --------------------------------------------------------------- details -- */

const node = (id: string): AlfaNode | undefined => NODES[id]
const neighbors = (id: string, layer: 'physical' | 'logical'): [string, SubnetId, string][] => {
  const list = layer === 'logical' ? LOGICAL : PHYSICAL
  const out: [string, SubnetId, string][] = []
  for (const [a, b, subnet, kind] of list) {
    if (a === id && NODES[b]) out.push([b, subnet, kind])
    else if (b === id && NODES[a]) out.push([a, subnet, kind])
  }
  return out
}

const detailsTabs = (entity: { id: string }) => {
  const incidents = INCIDENTS[entity.id]?.length ?? 0
  return [
    { id: 'props', label: 'Свойства' },
    {
      id: 'links',
      label: 'Связи',
      count: neighbors(entity.id, view.value as 'physical').length + incidents + (ALERTS[entity.id] ?? 0),
    },
    { id: 'files', label: 'Файлы', count: FILES[entity.id]?.length ?? 0 },
  ]
}

const plural = (n: number, one: string, few: string, many: string): string => {
  const m10 = n % 10
  const m100 = n % 100
  return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20) ? few : many
}
const nodesWord = (n: number): string => `${n} ${plural(n, 'узел', 'узла', 'узлов')}`

/** Под угрозой: соседи узла под угрозой по логическому уровню. */
const atRisk = (id: string): AlfaNode[] =>
  [...new Set(neighbors(id, 'logical').map(([other]) => other))]
    .map((other) => NODES[other])
    .filter((n): n is AlfaNode => n !== undefined && !n.ext)

function goTo(id: string): void {
  openDetails.value = [id]
  void map.value?.focus(id, { reveal: true })
}

function toggleBranch(id: string): void {
  map.value?.toggleSubtree(id)
}

/* --------------------------------------------------------------- history -- */

const historyOpen = ref(false)
const historyMode = ref<'list' | 'timeline'>('list')
const historyAt = ref<number>()
const playing = ref(false)

const SEGMENT_CREATED: Record<string, number> = Object.fromEntries(
  HISTORY.filter((change) => change.segment).map((change) => [change.segment!, change.at]),
)

/** Узлы, которых на выбранный момент ещё не было: на карте они бледные. */
const faded = computed(() => {
  const at = historyAt.value
  if (at === undefined) return []
  return Object.values(NODES)
    .filter((n) => (SEGMENT_CREATED[n.seg] ?? 0) > at)
    .map((n) => n.id)
})

const pad = (n: number): string => String(n).padStart(2, '0')
const formatAt = (at: number): string => {
  const d = new Date(at)
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function pickChange(at: number): void {
  historyAt.value = at
}

function closeHistory(): void {
  historyOpen.value = false
  historyAt.value = undefined
  playing.value = false
}

const timelineEvents = HISTORY.map((change) => ({
  id: change.id,
  at: change.at,
  label: change.text,
  color: change.kind === 'threat' ? 'var(--vam-danger)' : 'var(--vam-accent)',
}))

watch(historyMode, (mode) => {
  if (mode === 'timeline' && historyAt.value === undefined) historyAt.value = HISTORY[HISTORY.length - 4]!.at
})

let timer: ReturnType<typeof setInterval> | undefined
watch(playing, (on) => {
  if (timer) clearInterval(timer)
  timer = undefined
  if (!on) return
  timer = setInterval(() => {
    const now = historyAt.value ?? HISTORY_FROM
    const next = HISTORY.find((change) => change.at > now)
    historyAt.value = next ? next.at : HISTORY_TO
  }, 1200)
})
onBeforeUnmount(() => timer && clearInterval(timer))

const total = Object.keys(NODES).length

const linkMeta = (link: { meta?: unknown }): { kind: string; speed: string; subnet: SubnetId } =>
  link.meta as { kind: string; speed: string; subnet: SubnetId }
</script>

<template>
  <div class="alfa" :class="`alfa--${props.theme}`">
    <section class="alfa__card alfa__head">
      <h1 class="alfa__title">Корпоративная сеть «Альфа-Софт»</h1>
      <dl class="alfa__facts">
        <div>
          <dt>Создатель</dt>
          <dd>admin</dd>
        </div>
        <div>
          <dt>Дата создания</dt>
          <dd>29.10.2026</dd>
        </div>
        <div>
          <dt>Организация</dt>
          <dd>ООО «Альфа-Софт»</dd>
        </div>
        <div>
          <dt>Описание</dt>
          <dd>Офис в Санкт-Петербурге, ЦОД и резервный ЦОД, филиал в Новосибирске</dd>
        </div>
      </dl>
    </section>

    <nav class="alfa__card alfa__tabs">
      <span class="alfa__tab alfa__tab--on">Карта сети</span>
      <span class="alfa__tab">Таблица сети</span>
      <span class="alfa__tab">Документы</span>
      <span class="alfa__tab">Связи</span>
    </nav>

    <section class="alfa__map">
      <AssetMap
        ref="map"
        v-model:view="view"
        v-model:selection="selection"
        v-model:open-details="openDetails"
        v-model:open-links="openLinks"
        v-model:collapsed-nodes="collapsedNodes"
        v-model:selected-marker="selectedMarker"
        v-model:detail-level="detailLevel"
        :entities="entities"
        :links="links"
        :views="views"
        :theme="props.theme"
        :theme-config="themeConfig"
        :collapse="false"
        :detail-levels="detailLevels"
        :regions="regions"
        :threatened="threatened"
        :faded="faded"
        :node-size="nodeSize"
        :label-min-zoom="labelMinZoom"
        edge-path="straight"
        node-scaling="screen"
        :markers="subnetMarkers"
        :filter-options="filterOptions"
        search-mode="highlight"
        :search-results="8"
        :details-tabs="detailsTabs"
        :max-details-windows="1"
        :min-zoom="0.05"
        :max-zoom="2.2"
        :locale="{ 'search.placeholder': 'Поиск...' }"
        show-legend
        show-minimap
        show-zoom-controls
        show-tooltips
        auto-fit-view
      >
        <template #toolbar-right>
          <button
            type="button"
            class="alfa__btn"
            :class="{ 'alfa__btn--on': historyOpen }"
            @click="historyOpen = !historyOpen"
          >
            История
          </button>
          <button type="button" class="alfa__btn">Построить автоматически</button>
          <button type="button" class="alfa__btn" disabled>Упорядочить</button>
          <button type="button" class="alfa__btn">Из реестра ТС</button>
          <button type="button" class="alfa__btn alfa__btn--primary">
            <component :is="icon('plus', 18)" />
            Добавить
          </button>
        </template>

        <template #windows>
          <MapWindow v-if="historyOpen" title="История изменений" class="alfa-history" @close="closeHistory">
            <label class="alfa-field">
              <span>Начало периода</span>
              <span class="alfa-field__box">
                04.09.2026 15:51
                <component :is="icon('calendar', 18)" />
              </span>
            </label>
            <label class="alfa-field">
              <span>Конец периода (по умолчанию — сейчас)</span>
              <span class="alfa-field__box">
                04.12.2026 15:51
                <component :is="icon('calendar', 18)" />
              </span>
            </label>
            <div class="alfa-history__count">Изменений за период: {{ HISTORY.length }}</div>
            <div class="alfa-history__actions">
              <button type="button" class="alfa__btn">Просмотреть</button>
              <span class="alfa-seg">
                <button type="button" :class="{ on: historyMode === 'list' }" @click="historyMode = 'list'">
                  Список
                </button>
                <button
                  type="button"
                  :class="{ on: historyMode === 'timeline' }"
                  @click="historyMode = 'timeline'"
                >
                  Таймлайн
                </button>
              </span>
            </div>
            <ol v-if="historyMode === 'list'" class="alfa-history__list">
              <li
                v-for="change in HISTORY"
                :key="change.id"
                :class="{ on: historyAt === change.at }"
                @click="pickChange(change.at)"
              >
                <span class="alfa-history__when">{{ formatAt(change.at) }}</span>
                <span class="alfa-history__mark" :class="`alfa-history__mark--${change.kind}`">+</span>
                <span>
                  {{ change.text }}
                  <small>{{ change.author }}</small>
                </span>
              </li>
            </ol>
          </MapWindow>
        </template>

        <template #top-center>
          <MapPill v-if="historyAt !== undefined" variant="accent" closable @close="historyAt = undefined">
            <template #icon><component :is="icon('clock', 16)" /></template>
            История: карта на
            <b>{{ formatAt(historyAt) }}</b>
          </MapPill>
        </template>

        <template v-if="historyOpen && historyMode === 'timeline' && historyAt !== undefined" #bottom>
          <MapTimeline
            v-model="historyAt"
            v-model:playing="playing"
            :events="timelineEvents"
            :from="HISTORY_FROM"
            :to="HISTORY_TO"
            @close="historyMode = 'list'"
          />
        </template>

        <template #details="{ entity, tab }">
          <div v-if="node(entity.id)" class="alfa-card">
            <template v-if="tab === 'props'">
              <template v-if="node(entity.id)!.threat">
                <div class="alfa-fld">
                  <span class="alfa-fld__l alfa-fld__l--risk">
                    Связан с инцидентом ({{
                      (INCIDENTS[entity.id] ?? []).filter((i) => i.state !== 'Закрыт').length
                    }})
                  </span>
                  <button
                    v-for="incident in (INCIDENTS[entity.id] ?? []).filter((i) => i.state !== 'Закрыт')"
                    :key="incident.id"
                    type="button"
                    class="alfa-risk"
                  >
                    <span>{{ incident.id }} — {{ incident.title }}</span>
                    <component :is="icon('chevron-right', 16)" />
                  </button>
                </div>
                <div v-if="atRisk(entity.id).length" class="alfa-fld">
                  <span class="alfa-fld__l alfa-fld__l--risk">
                    Под угрозой ({{ atRisk(entity.id).length }})
                  </span>
                  <button
                    v-for="n in atRisk(entity.id).slice(0, 4)"
                    :key="n.id"
                    type="button"
                    class="alfa-risk"
                    @click="goTo(n.id)"
                  >
                    <span>{{ n.name }} — {{ n.ips[0]?.[0] ?? '—' }}</span>
                    <component :is="icon('chevron-right', 16)" />
                  </button>
                </div>
              </template>
              <div class="alfa-fld">
                <span class="alfa-fld__l">Тип</span>
                <span>{{ TYPES[node(entity.id)!.t]?.[0] }}</span>
              </div>
              <div v-if="branchSize(entity.id) > 0" class="alfa-fld">
                <span class="alfa-fld__l">Подключённые узлы</span>
                <span class="alfa-row">
                  {{ nodesWord(branchSize(entity.id)) }}
                  <button type="button" class="alfa__btn alfa__btn--sm" @click="toggleBranch(entity.id)">
                    <component :is="icon('arrows-pointing-in', 16)" />
                    {{ collapsedNodes.has(entity.id) ? 'Развернуть ветку' : 'Свернуть ветку' }}
                  </button>
                </span>
              </div>
              <div class="alfa-fld">
                <span class="alfa-fld__l">Подсети ({{ node(entity.id)!.ips.length }})</span>
                <button
                  v-for="[ip, subnet] in node(entity.id)!.ips"
                  :key="ip"
                  type="button"
                  class="alfa-subrow"
                  :class="{ on: selectedMarker === subnet }"
                  @click="selectedMarker = selectedMarker === subnet ? undefined : subnet"
                >
                  <span>
                    <i :style="{ background: SUBNETS[subnet].color }" />
                    {{ SUBNETS[subnet].name }}
                  </span>
                  <span>{{ ip }}</span>
                </button>
              </div>
              <div class="alfa-fld">
                <span class="alfa-fld__l">Источник (реестр)</span>
                <span>{{ node(entity.id)!.src }}</span>
              </div>
              <div v-if="node(entity.id)!.src === REGISTRY" class="alfa-reg">
                <span>
                  <b>{{ node(entity.id)!.name }}</b>
                  {{ TYPES[node(entity.id)!.t]?.[0] }}
                </span>
                <button type="button">
                  Посмотреть в реестре
                  <component :is="icon('chevron-right', 16)" />
                </button>
              </div>
              <div class="alfa-grid">
                <div class="alfa-fld">
                  <span class="alfa-fld__l">Сегмент</span>
                  <span>{{ SEGMENTS[node(entity.id)!.seg]?.name }}</span>
                </div>
                <div v-if="node(entity.id)!.grp" class="alfa-fld">
                  <span class="alfa-fld__l">Группа</span>
                  <span>{{ GROUPS[node(entity.id)!.grp!]?.name }}</span>
                </div>
                <div v-else class="alfa-fld">
                  <span class="alfa-fld__l">Домен</span>
                  <span>{{ node(entity.id)!.domain }}</span>
                </div>
                <div class="alfa-fld">
                  <span class="alfa-fld__l">Ответственный</span>
                  <span>{{ node(entity.id)!.owner }}</span>
                </div>
                <div class="alfa-fld">
                  <span class="alfa-fld__l">Состояние</span>
                  <span
                    class="alfa-state"
                    :class="{ threat: node(entity.id)!.threat, off: !node(entity.id)!.online }"
                  >
                    <i />
                    {{ nodeState(node(entity.id)!) }}
                  </span>
                </div>
              </div>
              <div v-if="node(entity.id)!.os" class="alfa-fld">
                <span class="alfa-fld__l">Операционная система</span>
                <span>{{ node(entity.id)!.os }}</span>
              </div>
              <div class="alfa-fld">
                <span class="alfa-fld__l">Критичность</span>
                <span>{{ node(entity.id)!.crit }}</span>
              </div>
            </template>

            <template v-else-if="tab === 'links'">
              <div class="alfa-fld__l">Связанные активы</div>
              <button
                v-for="[other, subnet, kind] in neighbors(entity.id, view as 'physical').slice(0, 40)"
                :key="other"
                type="button"
                class="alfa-lrow"
                @click="goTo(other)"
              >
                <component :is="kindIcons[NODES[other]!.t]" />
                <span>
                  <b>{{ NODES[other]!.name }}</b>
                  <small>{{ NODES[other]!.ips.map((p) => p[0]).join(', ') }}</small>
                </span>
                <small>{{ view === 'logical' ? SUBNETS[subnet].name : kind }}</small>
              </button>
            </template>

            <template v-else>
              <div v-if="FILES[entity.id]?.length" class="alfa-files">
                <div v-for="[name, size, date] in FILES[entity.id]" :key="name" class="alfa-file">
                  <component :is="icon('document-text')" />
                  <span>
                    <b>{{ name }}</b>
                    <small>{{ size }} · {{ date }}</small>
                  </span>
                  <component :is="icon('arrow-down-tray', 18)" />
                </div>
              </div>
              <div v-else class="alfa-empty">К активу пока не прикреплены файлы: паспорта, схемы, акты</div>
            </template>
          </div>
        </template>

        <template #details-footer="{ entity }">
          <button type="button" class="alfa__icon-btn" title="Скрыть с карты">
            <component :is="icon('eye-slash')" />
          </button>
          <span class="alfa__spacer" />
          <button v-if="!node(entity.id)?.ext" type="button" class="alfa__btn alfa__btn--ghost">
            Показать в таблице
          </button>
          <button v-if="!node(entity.id)?.ext" type="button" class="alfa__btn alfa__btn--primary">
            <component :is="icon('pencil-square', 18)" />
            Редактировать
          </button>
        </template>

        <template #link-details="{ link }">
          <div class="alfa-card">
            <div class="alfa-fld">
              <span class="alfa-fld__l">Тип</span>
              <span>{{ view === 'logical' ? 'Логическая связь (L3)' : linkMeta(link).kind }}</span>
            </div>
            <div v-if="view !== 'logical'" class="alfa-fld">
              <span class="alfa-fld__l">Скорость</span>
              <span>{{ linkMeta(link).speed }}</span>
            </div>
            <div class="alfa-fld">
              <span class="alfa-fld__l">Подсеть</span>
              <span>
                {{ SUBNETS[linkMeta(link).subnet].name }},
                {{ SUBNETS[linkMeta(link).subnet].cidr }}
              </span>
            </div>
            <div class="alfa-grid">
              <div class="alfa-fld">
                <span class="alfa-fld__l">От</span>
                <button type="button" class="alfa-link" @click="goTo(link.source)">
                  {{ NODES[link.source]?.name }}
                </button>
              </div>
              <div class="alfa-fld">
                <span class="alfa-fld__l">К</span>
                <button type="button" class="alfa-link" @click="goTo(link.target)">
                  {{ NODES[link.target]?.name }}
                </button>
              </div>
            </div>
          </div>
        </template>
      </AssetMap>
    </section>
    <p class="alfa__note">
      Узлов: {{ total }} · уровень: {{ detailLevel }} · {{ linkSpeed(PHYSICAL[0]!) }} на WAN
    </p>
  </div>
</template>

<style>
.alfa {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 16px;
  min-height: 0;
  padding: 16px 24px 12px;
  background: #f6f8fa;
  color: #1b2636;
  font-family: 'Nunito Sans', system-ui, sans-serif;
  font-size: 14px;
}

.alfa--dark {
  background: #1b1b1b;
  color: #e4e9f0;
}

.alfa__card {
  border-radius: 8px;
  background: #ffffff;
  box-shadow: 0 2px 4px rgba(27, 38, 54, 0.08);
}

.alfa--dark .alfa__card {
  background: #2a2f38;
}

.alfa__head {
  padding: 12px 20px 14px;
}

.alfa__title {
  margin: 0 0 6px;
  font-size: 22px;
  font-weight: 700;
}

.alfa__facts {
  display: flex;
  gap: 28px;
  margin: 0;
}

.alfa__facts dt {
  color: #4d6d9a;
  font-size: 12px;
}

.alfa__facts dd {
  margin: 0;
}

.alfa__tabs {
  display: flex;
  margin-bottom: -4px;
}

.alfa__tab {
  padding: 14px 12px;
  border-bottom: 2px solid transparent;
  color: #4d6d9a;
}

.alfa__tab--on {
  border-color: #4d6d9a;
  font-weight: 700;
}

.alfa__map {
  position: relative;
  flex: 1 1 auto;
  min-height: 620px;
  overflow: hidden;
  border-radius: 12px;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.08);
}

/* Линии на макете полупрозрачные: сочные цвета видов связи не перекрикивают узлы. */
.alfa .vam-root {
  --vam-edge-opacity: 0.55;
}

.alfa__note {
  margin: 0;
  color: #7c92b2;
  font-size: 12px;
}

.alfa__btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 12px;
  border: 0;
  border-radius: 6px;
  background: rgba(77, 109, 154, 0.2);
  color: #4d6d9a;
  font:
    700 14px/16px 'Nunito Sans',
    system-ui,
    sans-serif;
  white-space: nowrap;
  cursor: pointer;
}

.alfa__btn:disabled {
  opacity: 0.45;
  cursor: default;
}

.alfa__btn--on,
.alfa__btn--primary {
  background: #4d6d9a;
  color: #ffffff;
}

.alfa__btn--ghost {
  background: transparent;
}

.alfa__btn--sm {
  height: 30px;
  padding: 0 10px;
  font-size: 13px;
}

.alfa__icon-btn {
  display: grid;
  width: 32px;
  height: 32px;
  place-items: center;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #4d6d9a;
  cursor: pointer;
}

.alfa__spacer {
  flex: 1;
}

.alfa-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.alfa-fld {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.alfa-fld__l {
  color: #4d6d9a;
  font-size: 12px;
  line-height: 14px;
}

.alfa-fld__l--risk {
  color: #cb5555;
}

.alfa-risk {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  padding: 8px 12px;
  border: 1px solid #cb5555;
  border-radius: 8px;
  background: rgba(203, 85, 85, 0.1);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.alfa-risk span {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.alfa-risk svg {
  color: #cb5555;
}

.alfa-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.alfa-subrow {
  display: flex;
  justify-content: space-between;
  margin-top: 6px;
  padding: 0 0 4px;
  border: 0;
  border-bottom: 1px solid #cad3e1;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

.alfa-subrow.on {
  border-bottom: 2px solid #4d6d9a;
}

.alfa-subrow i {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 8px;
  border-radius: 50%;
}

.alfa-reg {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-radius: 8px;
  background: #f1f3f7;
  font-size: 16px;
}

.alfa--dark .alfa-reg {
  background: #202226;
}

.alfa-reg b {
  font-weight: 400;
}

.alfa-reg button {
  display: flex;
  align-items: center;
  gap: 2px;
  border: 0;
  background: transparent;
  color: #4d6d9a;
  font:
    600 14px 'Nunito Sans',
    system-ui,
    sans-serif;
  cursor: pointer;
}

.alfa-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px 16px;
}

.alfa-state {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.alfa-state i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #3daa5c;
}

.alfa-state.off i {
  background: #7c92b2;
}

.alfa-state.threat i {
  background: #cb5555;
}

.alfa-lrow {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 4px;
  border: 0;
  border-bottom: 1px solid #e4e9f0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.alfa-lrow > span {
  display: flex;
  flex: 1;
  flex-direction: column;
}

.alfa-lrow b {
  font-weight: 400;
}

.alfa-lrow small,
.alfa-file small {
  color: #7c92b2;
  font-size: 12px;
}

.alfa-file {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border-radius: 8px;
  background: #f1f3f7;
}

.alfa-file span {
  display: flex;
  flex: 1;
  flex-direction: column;
}

.alfa-file b {
  font-weight: 400;
}

.alfa-empty {
  padding: 24px 8px;
  color: #7c92b2;
  text-align: center;
}

.alfa-link {
  padding: 0;
  border: 0;
  background: transparent;
  color: #4d6d9a;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.alfa-history {
  top: 0;
  right: 12px;
}

.alfa-history .vam-window__body {
  gap: 12px;
  max-height: 600px;
  padding-bottom: 0;
}

.alfa-field {
  display: flex;
  flex-direction: column;
  gap: 2px;
  color: #4d6d9a;
  font-size: 12px;
}

.alfa-field__box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 46px;
  padding: 0 12px;
  border: 1px solid #cad3e1;
  border-radius: 6px;
  color: #1b2636;
  font-size: 16px;
}

.alfa--dark .alfa-field__box {
  color: #e4e9f0;
}

.alfa-history__count {
  color: #4d6d9a;
}

.alfa-history__actions {
  display: flex;
  justify-content: space-between;
}

.alfa-seg {
  display: inline-flex;
  gap: 4px;
  padding: 4px;
  border-radius: 6px;
  background: #f1f3f7;
}

.alfa-seg button {
  padding: 4px 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

.alfa-seg .on {
  background: #ffffff;
  font-weight: 700;
}

.alfa-history__list {
  max-height: 300px;
  margin: 0 -16px;
  padding: 0;
  overflow: auto;
  border-top: 1px solid #e4e9f0;
  list-style: none;
}

.alfa-history__list li {
  display: grid;
  grid-template-columns: 110px 22px 1fr;
  gap: 8px;
  padding: 12px 16px;
  border-bottom: 1px solid #e4e9f0;
  border-left: 3px solid transparent;
  cursor: pointer;
}

.alfa-history__list li.on {
  border-left-color: #4d6d9a;
  background: #edf0f5;
}

.alfa--dark .alfa-history__list li.on {
  background: #252a31;
}

.alfa-history__when {
  color: #7c92b2;
  font-size: 12px;
}

.alfa-history__list small {
  display: block;
  color: #7c92b2;
  font-size: 12px;
}

.alfa-history__mark {
  display: grid;
  width: 20px;
  height: 20px;
  place-items: center;
  border-radius: 50%;
  background: rgba(61, 170, 92, 0.12);
  color: #3daa5c;
}

.alfa-history__mark--threat {
  background: rgba(203, 85, 85, 0.1);
  color: #cb5555;
}
</style>
