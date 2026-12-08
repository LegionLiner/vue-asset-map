// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import { VueFlow, type Node } from '@vue-flow/core'
import AssetMap from '../../src/components/AssetMap.vue'
import MapTimeline from '../../src/components/MapTimeline.vue'
import MapPill from '../../src/components/MapPill.vue'
import type { AssetEntity } from '../../src/types/entity'
import type { AssetLink } from '../../src/types/link'
import type { AssetView } from '../../src/types/view'
import type { DetailLevel } from '../../src/types/cluster'
import type { NodeMarkerDef } from '../../src/types/marker'

vi.setConfig({ testTimeout: 30_000 })

/*
 * Небольшая сеть по образцу макета «Карта сети»: шлюз на периметре, офис
 * (коммутатор + шесть станций) и ЦОД (ядро + четыре сервера). Позиции
 * закреплены, так что кластеры и регионы считаются от известной геометрии.
 */
interface Meta {
  seg: string | null
  grp: string | null
  net: string
}

const node = (
  id: string,
  x: number,
  y: number,
  meta: Meta,
  extra: Partial<AssetEntity<Meta>> = {},
): AssetEntity<Meta> => ({
  id,
  type: extra.type ?? 'host',
  label: id,
  status: 'online',
  position: { x, y },
  meta,
  ...extra,
})

const entities: AssetEntity<Meta>[] = [
  node('gw', 0, -400, { seg: null, grp: null, net: 'inet' }, { type: 'gw' }),
  node('sw', -600, 0, { seg: 'office', grp: null, net: 'lan' }, { type: 'switch' }),
  ...[0, 1, 2, 3, 4, 5].map((i) =>
    node(
      `ws${i}`,
      -600 + Math.cos(i) * 150,
      Math.sin(i) * 150,
      { seg: 'office', grp: 'ws', net: 'lan' },
      {
        parentId: 'sw',
      },
    ),
  ),
  node('core', 600, 0, { seg: 'dc', grp: null, net: 'dc' }, { type: 'switch' }),
  ...[0, 1, 2, 3].map((i) =>
    node(
      `s${i}`,
      600 + Math.cos(i * 1.5) * 150,
      Math.sin(i * 1.5) * 150,
      { seg: 'dc', grp: 'srv', net: 'dc' },
      {
        parentId: 'core',
        sublabels: [{ text: `10.20.0.${i}`, color: '#2f9e4f', marker: 'dc' }],
      },
    ),
  ),
]

const link = (
  id: string,
  source: string,
  target: string,
  type: string,
  layers = ['physical'],
): AssetLink => ({
  id,
  source,
  target,
  type,
  layers,
})

const links: AssetLink[] = [
  link('gw-sw', 'gw', 'sw', 'wan'),
  link('gw-core', 'gw', 'core', 'vpn'),
  ...[0, 1, 2, 3, 4, 5].map((i) => link(`sw-ws${i}`, 'sw', `ws${i}`, 'eth')),
  ...[0, 1, 2, 3].map((i) => link(`core-s${i}`, 'core', `s${i}`, 'fiber')),
]

const meta = (entity: AssetEntity): Meta => entity.meta as Meta

const detailLevels: DetailLevel[] = [
  { id: 'nodes', label: 'Узлы', minZoom: 0.8, zoom: 1.1 },
  {
    id: 'groups',
    label: 'Группы',
    minZoom: 0.3,
    clusterBy: (e) => meta(e).grp,
    labelOf: (key) => `Группа ${key}`,
  },
  { id: 'segments', label: 'Сегменты', minZoom: 0, clusterBy: (e) => meta(e).seg },
]

const views: AssetView[] = [
  { id: 'physical', label: 'Физический' },
  { id: 'logical', label: 'Логический', legend: 'markers', legendTitle: 'Подсети' },
]

const markers: NodeMarkerDef[] = [
  {
    id: 'lan',
    label: 'Офис LAN',
    description: '10.12.0.0/22',
    color: '#0e9f99',
    match: (e) => meta(e).net === 'lan',
  },
  {
    id: 'dc',
    label: 'ЦОД',
    description: '10.20.0.0/24',
    color: '#2f9e4f',
    match: (e) => meta(e).net === 'dc',
  },
]

const linkTypes = [
  { id: 'eth', label: 'Ethernet', color: '#3f7ae0' },
  { id: 'fiber', label: 'Оптика', color: '#2f9e5a' },
  { id: 'wan', label: 'WAN', color: '#7c92b2' },
  { id: 'vpn', label: 'VPN', color: '#7c5cd6', dash: '5 4' },
]

async function settle() {
  await flushPromises()
  await nextTick()
  await flushPromises()
}

async function mountMap(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
  const wrapper = mount(AssetMap, {
    props: {
      entities,
      links,
      views,
      linkTypes,
      collapse: false,
      themeConfig: { statusColors: { online: '#3daa5c' } },
      onlyRenderVisibleElements: false,
      virtualize: false,
      searchDebounce: 0,
      ...props,
    },
    slots: slots as never,
    attachTo: document.body,
  })
  await settle()
  return wrapper
}

type Wrapper = Awaited<ReturnType<typeof mountMap>>

const flowNodes = (wrapper: Wrapper): Node[] =>
  (wrapper.findComponent(VueFlow).props('nodes') ?? []) as Node[]

async function zoom(wrapper: Wrapper, value: number) {
  await wrapper.setProps({ viewport: { x: 0, y: 0, zoom: value } })
  await settle()
}

describe('уровни детализации', () => {
  it('на мелком масштабе узлы сворачиваются в кластеры сегментов, на крупном — возвращаются', async () => {
    const wrapper = await mountMap({ detailLevels })

    await zoom(wrapper, 0.1)
    const ids = flowNodes(wrapper).map((n) => n.id)
    expect(ids).toContain('cluster:segments:office')
    expect(ids).toContain('cluster:segments:dc')
    // Узел без сегмента стоит сам по себе.
    expect(ids).toContain('gw')
    expect(ids).not.toContain('ws0')
    expect(wrapper.findAll('.vam-cluster')).toHaveLength(2)
    expect(wrapper.emitted('update:detailLevel')?.at(-1)).toEqual(['segments'])

    await zoom(wrapper, 1)
    expect(flowNodes(wrapper).some((n) => n.id.startsWith('cluster:'))).toBe(false)
    expect(wrapper.emitted('update:detailLevel')?.at(-1)).toEqual(['nodes'])

    wrapper.unmount()
  })

  it('кластер показывает число узлов и подпись уровня', async () => {
    const wrapper = await mountMap({ detailLevels })
    await zoom(wrapper, 0.5)

    const group = wrapper.findAll('.vam-cluster').find((c) => c.text().includes('Группа ws'))
    expect(group).toBeDefined()
    expect(group!.find('.vam-cluster__count').text()).toBe('6')
    expect(group!.findAll('.vam-cluster__arc').length).toBeGreaterThan(0)

    wrapper.unmount()
  })

  it('клик по кластеру сообщает о нём', async () => {
    const wrapper = await mountMap({ detailLevels })
    await zoom(wrapper, 0.1)

    await wrapper.find('.vam-cluster').trigger('click')
    const payload = wrapper.emitted('cluster-click')?.[0]?.[0] as { cluster: { key: string } }
    expect(['office', 'dc']).toContain(payload.cluster.key)

    wrapper.unmount()
  })

  it('узел под угрозой не сворачивается, а его связи помечены', async () => {
    const wrapper = await mountMap({ detailLevels, threatened: ['ws2'] })
    await zoom(wrapper, 0.1)

    expect(flowNodes(wrapper).map((n) => n.id)).toContain('ws2')
    expect(wrapper.find('[aria-label^="ws2"]').classes()).toContain('vam-node--threat')
    expect(wrapper.findAll('.vam-edge--threat').length).toBeGreaterThan(0)

    wrapper.unmount()
  })

  it('кластер нового сегмента встаёт к узлам, когда раскладка их расставит', async () => {
    // Перемотка истории: ветка была, пропала и вернулась, а раскладка ставит её
    // узлы не сразу. Кластер должен встать к ним — и в props VueFlow, и на экране.
    const engine = {
      name: 'late',
      async run(graph: { nodes: { id: string; pinned?: { x: number; y: number } }[] }) {
        await new Promise((resolve) => setTimeout(resolve, 0))
        return new Map(graph.nodes.map((n) => [n.id, n.pinned ?? { x: 0, y: 1200 }]))
      },
    }
    const wrapper = await mountMap({ detailLevels, layout: { engine } })
    await zoom(wrapper, 0.1)

    const branch = [0, 1, 2].map((i) =>
      node(`b${i}`, 0, 0, { seg: 'branch', grp: null, net: 'lan' }, { position: undefined }),
    )
    const settleLayout = async () => {
      await settle()
      await new Promise((resolve) => setTimeout(resolve, 10))
      await settle()
    }
    // Ветка была, пропала и вернулась — как при перемотке истории назад и вперёд.
    await wrapper.setProps({ entities: [...entities, ...branch] })
    await settleLayout()
    await wrapper.setProps({ entities })
    await settleLayout()
    await wrapper.setProps({ entities: [...entities, ...branch] })
    await settleLayout()

    const cluster = flowNodes(wrapper).find((n) => n.id === 'cluster:segments:branch')
    expect(cluster).toBeDefined()
    // Узлы ветки стоят на y = 1200, кластер — с ними, а не у начала координат.
    expect(cluster!.position.y).toBeGreaterThan(1000)
    // И нарисован там же: VueFlow рисует по computedPosition, а не по props.
    const drawn = wrapper.find('.vue-flow__node[data-id="cluster:segments:branch"]')
    const y = Number(/translate\([^,]+,\s*(-?[\d.]+)px\)/.exec(drawn.attributes('style') ?? '')?.[1])
    expect(y).toBeGreaterThan(1000)

    wrapper.unmount()
  })

  it('потерянное VueFlow обновление позиций восстанавливается следующим', async () => {
    // VueFlow глушит props, пока пишет свой массив узлов, и обновление в это
    // окно пропадает. Имитация: синхронизация props один раз ничего не делает.
    const wrapper = await mountMap()
    const flow = wrapper.findComponent(VueFlow)
    const provides = (flow.vm.$ as unknown as { provides: Record<string | symbol, unknown> }).provides
    const store = [...Object.getOwnPropertySymbols(provides), ...Object.keys(provides)]
      .map(
        (key) =>
          provides[key as never] as {
            findNode?: (id: string) => Node | undefined
            setNodes: (nodes: Node[]) => void
          },
      )
      .find((value) => typeof value?.findNode === 'function')!
    const setNodes = store.setNodes
    let dropped = 0
    store.setNodes = (nodes) => {
      if (dropped++ === 0) return
      setNodes(nodes)
    }

    const moved = entities.map((e) => (e.id === 'sw' ? { ...e, position: { x: -700, y: 40 } } : e))
    await wrapper.setProps({ entities: moved })
    await settle()
    store.setNodes = setNodes

    expect(dropped).toBeGreaterThan(0)
    expect(store.findNode!('sw')!.position).toEqual({ x: -700, y: 40 })

    wrapper.unmount()
  })

  it('лесенка показывает уровни и текущий', async () => {
    const wrapper = await mountMap({ detailLevels })
    await zoom(wrapper, 0.1)

    const items = wrapper.findAll('.vam-ladder__item')
    expect(items.map((item) => item.find('.vam-ladder__label').text())).toEqual([
      'Узлы',
      'Группы',
      'Сегменты',
    ])
    expect(items[2]!.classes()).toContain('vam-ladder__item--current')

    wrapper.unmount()
  })

  it('без уровней карта рисует узлы как раньше', async () => {
    const wrapper = await mountMap()
    await zoom(wrapper, 0.1)
    expect(wrapper.findAll('.vam-cluster')).toHaveLength(0)
    expect(wrapper.find('.vam-ladder').exists()).toBe(false)
    wrapper.unmount()
  })
})

describe('регионы и затухание', () => {
  it('у каждого региона свой контур под узлами', async () => {
    const wrapper = await mountMap({ regions: { of: (e: AssetEntity) => meta(e).seg } })

    const shapes = wrapper.findAll('.vam-regions__shape')
    expect(shapes.map((shape) => shape.attributes('data-region'))).toEqual(['office', 'dc'])
    expect(shapes[0]!.attributes('d')).toMatch(/^M/)

    wrapper.unmount()
  })

  it('faded приглушает узлы и их связи', async () => {
    const wrapper = await mountMap({ faded: ['ws1'] })

    expect(wrapper.find('[aria-label^="ws1"]').classes()).toContain('vam-node--faded')
    expect(wrapper.find('[aria-label^="ws2"]').classes()).not.toContain('vam-node--faded')
    expect(wrapper.findAll('.vam-edge--faded').length).toBeGreaterThan(0)

    wrapper.unmount()
  })
})

describe('легенда', () => {
  it('в одну строку: виды связей, состояния, число узлов', async () => {
    const wrapper = await mountMap({
      showLegend: true,
      legendItems: [{ id: 'on', label: 'В сети', color: '#3daa5c' }],
    })

    const legend = wrapper.find('.vam-legend')
    expect(legend.findAll('.vam-legend__row').map((row) => row.text())).toEqual([
      'Ethernet',
      'Оптика',
      'WAN',
      'VPN',
      'В сети',
    ])
    expect(legend.find('.vam-legend__count').text()).toBe('13 узлов')

    wrapper.unmount()
  })

  it('с фильтром показывает, сколько осталось', async () => {
    const wrapper = await mountMap({
      showLegend: true,
      filters: { query: '', types: ['switch'], statuses: [] },
      filterOptions: { neighborDepth: 0, keepPathToRoot: false },
    })
    expect(wrapper.find('.vam-legend__count').text()).toBe('Показано 2 из 13 узлов')
    wrapper.unmount()
  })

  it('скрытые узлы не рисуются, но идут в общий счёт', async () => {
    const wrapper = await mountMap({ showLegend: true, hiddenNodes: ['ws0', 'ws1'] })

    expect(wrapper.find('.vam-legend__count').text()).toBe('Показано 11 из 13 узлов')
    const shown = (id: string) => flowNodes(wrapper).find((n) => n.id === id)
    expect(shown('ws0')?.hidden).toBe(true)
    expect(shown('ws2')?.hidden).toBeFalsy()
    // Связи скрытого узла уходят вместе с ним.
    const edges = (wrapper.findComponent(VueFlow).props('edges') ?? []) as { id: string; hidden?: boolean }[]
    expect(edges.some((e) => e.id === 'sw-ws0' && !e.hidden)).toBe(false)
    expect(edges.some((e) => e.id === 'sw-ws2' && !e.hidden)).toBe(true)

    // Место узла сохраняется: вернувшись, он встаёт туда же.
    const before = shown('ws0')!.position
    await wrapper.setProps({ hiddenNodes: [] })
    await settle()
    expect(shown('ws0')!.position).toEqual(before)
    expect(wrapper.find('.vam-legend__count').text()).toBe('13 узлов')

    wrapper.unmount()
  })

  it('поиск скрытые узлы не находит', async () => {
    const wrapper = await mountMap({ searchMode: 'highlight', searchResults: 8, hiddenNodes: ['ws0', 'ws1'] })

    const input = wrapper.find('.vam-search__input')
    await input.trigger('focus')
    await input.setValue('ws')
    await settle()

    expect(wrapper.findAll('.vam-search__result')).toHaveLength(4)
    expect(wrapper.find('[aria-label^="ws0"]').exists()).toBe(false)

    wrapper.unmount()
  })

  it('свёрнутые ветки и «раскрыть все»', async () => {
    const wrapper = await mountMap({ showLegend: true, collapsedNodes: new Set(['sw']) })

    expect(wrapper.find('.vam-legend__collapsed').text()).toContain('Свёрнуто веток: 1')
    expect(wrapper.find('[aria-label^="sw"] .vam-node__toggle').text()).toBe('+6')

    await wrapper.find('.vam-legend__action').trigger('click')
    const next = wrapper.emitted('update:collapsedNodes')?.at(-1)?.[0] as Set<string>
    expect(next.size).toBe(0)

    wrapper.unmount()
  })

  it('в виде подсетей — маркеры, клик закрепляет подсеть и показывает пилюлю', async () => {
    const wrapper = await mountMap({ showLegend: true, markers, view: 'logical' })

    const items = wrapper.findAll('.vam-legend__marker')
    expect(items.map((item) => item.text())).toEqual(['Офис LAN', 'ЦОД'])
    expect(wrapper.find('.vam-legend__title').text()).toBe('Подсети')

    await items[1]!.trigger('click')
    expect(wrapper.emitted('update:selectedMarker')?.at(-1)).toEqual(['dc'])

    await wrapper.setProps({ selectedMarker: 'dc' })
    await settle()
    const pill = wrapper.find('.vam-top-center .vam-pill')
    expect(pill.text()).toContain('ЦОД')
    expect(pill.text()).toContain('10.20.0.0/24')
    expect(pill.text()).toContain('5 узлов')
    // Узлы вне подсети гаснут.
    expect(wrapper.find('[aria-label^="ws0"]').classes()).toContain('vam-node--dimmed')
    expect(wrapper.find('[aria-label^="s0"]').classes()).not.toContain('vam-node--dimmed')

    wrapper.unmount()
  })

  it('наведение на вид связи гасит остальные связи', async () => {
    const wrapper = await mountMap({ showLegend: true })

    const fiber = wrapper.findAll('.vam-legend__row').find((row) => row.text() === 'Оптика')!
    await fiber.trigger('mouseenter')
    await settle()

    expect(wrapper.findAll('.vam-edge--dimmed').length).toBe(links.length - 4)
    expect(wrapper.findAll('.vam-edge--related')).toHaveLength(4)

    wrapper.unmount()
  })
})

describe('поиск в режиме подсветки', () => {
  it('ничего не прячет, а гасит всё, кроме совпадений', async () => {
    const wrapper = await mountMap({
      searchMode: 'highlight',
      filters: { query: 's1', types: [], statuses: [] },
    })

    expect(flowNodes(wrapper)).toHaveLength(entities.length)
    expect(wrapper.find('[aria-label^="s1"]').classes()).not.toContain('vam-node--dimmed')
    expect(wrapper.find('[aria-label^="ws0"]').classes()).toContain('vam-node--dimmed')

    wrapper.unmount()
  })

  it('список совпадений и выбор из него', async () => {
    const wrapper = await mountMap({ searchMode: 'highlight', searchResults: 8 })

    const input = wrapper.find('.vam-search__input')
    await input.trigger('focus')
    await input.setValue('ws')
    await settle()

    const results = wrapper.findAll('.vam-search__result')
    expect(results).toHaveLength(6)

    await results[2]!.trigger('click')
    await settle()
    expect(wrapper.emitted('search-pick')?.[0]?.[0]).toMatchObject({ id: 'ws2' })
    expect(wrapper.emitted('update:openDetails')?.at(-1)).toEqual([['ws2']])

    wrapper.unmount()
  })
})

describe('выбор связи и окна', () => {
  it('клик по связи гасит остальное и подсвечивает её концы', async () => {
    const wrapper = await mountMap()

    const hit = wrapper.findAll('.vam-edge__hit')[0]!
    await hit.trigger('click')
    await settle()

    expect(wrapper.findAll('.vam-edge--selected')).toHaveLength(1)
    expect(wrapper.findAll('.vam-edge--dimmed')).toHaveLength(links.length - 1)

    wrapper.unmount()
  })

  it('с одним окном связь заменяет карточку узла', async () => {
    const wrapper = await mountMap({ maxDetailsWindows: 1 })

    await wrapper.find('[aria-label^="sw"]').trigger('click')
    await settle()
    expect(wrapper.emitted('update:openDetails')?.at(-1)).toEqual([['sw']])

    await wrapper.findAll('.vam-edge__hit')[0]!.trigger('click')
    await settle()
    expect(wrapper.emitted('update:openLinks')?.at(-1)?.[0]).toHaveLength(1)
    expect(wrapper.emitted('update:openDetails')?.at(-1)).toEqual([[]])

    wrapper.unmount()
  })

  it('табы со счётчиками и своя строка действий под окном', async () => {
    const wrapper = await mountMap(
      {
        detailsTabs: (entity: AssetEntity) => [
          { id: 'props', label: 'Свойства' },
          { id: 'links', label: 'Связи', count: entity.id === 'sw' ? 7 : 0 },
        ],
      },
      {
        'details-footer': ({ entity }: { entity: AssetEntity }) =>
          h('button', { class: 'own-action' }, `Править ${entity.label}`),
      },
    )

    await wrapper.find('[aria-label^="sw"]').trigger('click')
    await settle()

    const panel = wrapper.find('.vam-details')
    expect(panel.find('.vam-window__tab-count').text()).toBe('7')
    expect(panel.find('.vam-window__footer .own-action').text()).toBe('Править sw')
    expect(panel.find('.vam-window__actions').exists()).toBe(false)

    wrapper.unmount()
  })
})

describe('вид узлов', () => {
  it('nodeScaling: screen держит узлы одного размера на экране', async () => {
    const wrapper = await mountMap({ nodeScaling: 'screen' })
    await zoom(wrapper, 0.5)

    expect(wrapper.find('.vam-root').classes()).toContain('vam-root--screen-nodes')
    expect(wrapper.find('.vam-canvas').attributes('style')).toContain('--vam-node-scale: 2')

    wrapper.unmount()
  })

  it('nodeSize задаёт диаметр круга', async () => {
    const wrapper = await mountMap({ nodeSize: (e: AssetEntity) => (e.id === 'gw' ? 56 : 30) })
    expect(wrapper.find('[aria-label^="gw"]').attributes('style')).toContain('--vam-node-d: 56px')
    expect(wrapper.find('[aria-label^="ws0"]').attributes('style')).toContain('--vam-node-d: 30px')
    wrapper.unmount()
  })

  it('labelMinZoom прячет подписи на мелком масштабе, кроме выбранной', async () => {
    const wrapper = await mountMap({ labelMinZoom: 1, selection: ['sw'] })
    await zoom(wrapper, 0.5)

    expect(wrapper.find('[aria-label^="sw"] .vam-node__info').exists()).toBe(true)
    expect(wrapper.find('[aria-label^="ws0"] .vam-node__info').exists()).toBe(false)

    wrapper.unmount()
  })

  it('строки адресов окрашены по своей подсети', async () => {
    const wrapper = await mountMap({
      view: 'logical',
      views: [{ id: 'logical', label: 'L', showSublabels: true }],
    })
    const line = wrapper.find('[aria-label^="s1"] .vam-node__sublabel-overlay')
    expect(line.text()).toBe('10.20.0.1')
    expect(line.attributes('style')).toContain('rgb(47, 158, 79)')
    wrapper.unmount()
  })

  it('кнопки масштаба есть только по запросу', async () => {
    const off = await mountMap()
    expect(off.find('.vam-zoom').exists()).toBe(false)
    off.unmount()

    const on = await mountMap({ showZoomControls: true })
    expect(on.findAll('.vam-zoom__button')).toHaveLength(3)
    on.unmount()
  })
})

describe('слоты над холстом', () => {
  it('top-center и bottom рендерятся, нижняя полоса не мешает легенде', async () => {
    const wrapper = await mountMap(
      { showLegend: true },
      {
        'top-center': () => h(MapPill, { variant: 'accent' }, () => 'История: карта на 02.11'),
        bottom: () => h('div', { class: 'own-bar' }, 'таймлайн'),
      },
    )

    expect(wrapper.find('.vam-top-center .vam-pill--accent').text()).toContain('История')
    expect(wrapper.find('.vam-bottom .own-bar').exists()).toBe(true)

    wrapper.unmount()
  })
})

describe('MapTimeline', () => {
  const events = [
    { id: 'a', at: 1000, label: 'Создан сегмент' },
    { id: 'b', at: 2000, label: 'srv-ad-01 под угрозой', color: '#cb5555' },
    { id: 'c', at: 3000, label: 'Добавлен узел' },
  ]

  it('показывает события и событие текущего момента', () => {
    const wrapper = mount(MapTimeline, {
      props: { events, modelValue: 2500, formatTime: (at: number) => `t${at}` },
    })

    expect(wrapper.findAll('.vam-timeline__dot')).toHaveLength(3)
    expect(wrapper.find('.vam-timeline__time').text()).toBe('t2500')
    expect(wrapper.find('.vam-timeline__event').text()).toBe('srv-ad-01 под угрозой')
    expect(wrapper.findAll('.vam-timeline__dot--ahead')).toHaveLength(1)

    wrapper.unmount()
  })

  it('стрелки переходят от события к событию, кнопка включает воспроизведение', async () => {
    const wrapper = mount(MapTimeline, { props: { events, modelValue: 1000 } })

    await wrapper.find('.vam-timeline__track').trigger('keydown', { key: 'ArrowRight' })
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([2000])

    await wrapper.find('.vam-timeline__play').trigger('click')
    expect(wrapper.emitted('update:playing')?.at(-1)).toEqual([true])

    await wrapper.find('.vam-timeline__close').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)

    wrapper.unmount()
  })
})

describe('MapPill', () => {
  it('закрывается своей кнопкой', async () => {
    const wrapper = mount(MapPill, { props: { closable: true }, slots: { default: 'Подсеть' } })
    await wrapper.find('.vam-pill__close').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })
})
