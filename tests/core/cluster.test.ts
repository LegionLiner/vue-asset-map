import { describe, expect, it } from 'vitest'
import {
  clusterDiameter,
  clusterGraph,
  isAggregatedLink,
  levelIndexForZoom,
  levelTargetZoom,
} from '../../src/core/index'
import type { AggregatedLink, CollapsedLink } from '../../src/types/collapse'
import type { DetailLevel } from '../../src/types/cluster'
import type { AssetEntity, XY } from '../../src/types/entity'

interface Meta {
  segment?: string
  group?: string
}

const e = (id: string, meta: Meta = {}): AssetEntity<Meta> => ({ id, type: 'host', label: id, meta })

const l = (id: string, source: string, target: string, type?: string): CollapsedLink => ({
  id,
  source,
  target,
  layers: ['physical'],
  ...(type ? { type } : {}),
})

const bySegment = (entity: AssetEntity): string | null => (entity.meta as Meta | undefined)?.segment ?? null
const byGroup = (entity: AssetEntity): string | null => (entity.meta as Meta | undefined)?.group ?? null

/**
 * Небольшая сеть: шлюз без сегмента, офис (коммутатор + группа из 4 станций)
 * и ЦОД (ядро + 3 сервера). Станции стоят веером вокруг коммутатора.
 */
function network() {
  const entities: AssetEntity<Meta>[] = [
    e('gw'),
    e('sw', { segment: 'office' }),
    e('ws1', { segment: 'office', group: 'ws' }),
    e('ws2', { segment: 'office', group: 'ws' }),
    e('ws3', { segment: 'office', group: 'ws' }),
    e('ws4', { segment: 'office', group: 'ws' }),
    e('core', { segment: 'dc' }),
    e('s1', { segment: 'dc', group: 'srv' }),
    e('s2', { segment: 'dc', group: 'srv' }),
    e('s3', { segment: 'dc', group: 'srv' }),
  ]
  const centers: Record<string, XY> = {
    gw: { x: 0, y: -600 },
    sw: { x: -500, y: 0 },
    ws1: { x: -650, y: 0 },
    ws2: { x: -600, y: -100 },
    ws3: { x: -350, y: 0 },
    ws4: { x: -400, y: 100 },
    core: { x: 500, y: 0 },
    s1: { x: 650, y: 0 },
    s2: { x: 600, y: 100 },
    s3: { x: 600, y: -100 },
  }
  const links: CollapsedLink[] = [
    l('gw-sw', 'gw', 'sw', 'wan'),
    l('gw-core', 'gw', 'core', 'wan'),
    l('sw-ws1', 'sw', 'ws1', 'eth'),
    l('sw-ws2', 'sw', 'ws2', 'eth'),
    l('sw-ws3', 'sw', 'ws3', 'eth'),
    l('sw-ws4', 'sw', 'ws4', 'wifi'),
    l('core-s1', 'core', 's1', 'fiber'),
    l('core-s2', 'core', 's2', 'fiber'),
    l('core-s3', 'core', 's3', 'eth'),
    l('ws1-s1', 'ws1', 's1', 'vpn'),
  ]
  const byId = new Map(entities.map((entity) => [entity.id, entity]))
  return {
    entities,
    links,
    input: (level: DetailLevel, keep?: (id: string) => boolean) =>
      clusterGraph({
        nodeIds: entities.map((entity) => entity.id),
        links,
        level,
        entitiesOf: (id) => {
          const entity = byId.get(id)
          return entity ? [entity] : []
        },
        centerOf: (id) => centers[id],
        diameterOf: () => 30,
        ...(keep ? { keep } : {}),
      }),
  }
}

describe('уровень по масштабу', () => {
  const levels: DetailLevel[] = [
    { id: 'nodes', label: 'Узлы', minZoom: 0.8 },
    { id: 'groups', label: 'Группы', minZoom: 0.3 },
    { id: 'segments', label: 'Сегменты', minZoom: 0 },
  ]

  it('выбирает первый уровень, до которого дотягивается масштаб', () => {
    expect(levelIndexForZoom(levels, 1.2)).toBe(0)
    expect(levelIndexForZoom(levels, 0.8)).toBe(0)
    expect(levelIndexForZoom(levels, 0.79)).toBe(1)
    expect(levelIndexForZoom(levels, 0.3)).toBe(1)
    expect(levelIndexForZoom(levels, 0.29)).toBe(2)
  })

  it('последний уровень забирает всё, что ниже', () => {
    expect(levelIndexForZoom([...levels.slice(0, 2), { id: 's', label: 's', minZoom: 0.2 }], 0.01)).toBe(2)
  })

  it('без уровней — -1', () => {
    expect(levelIndexForZoom([], 1)).toBe(-1)
  })

  it('масштаб для лесенки: свой, чуть выше порога или «вписать» для последнего', () => {
    const withZoom: DetailLevel[] = [{ ...levels[0]!, zoom: 1.1 }, levels[1]!, levels[2]!]
    expect(levelTargetZoom(withZoom, 0)).toBe(1.1)
    expect(levelTargetZoom(withZoom, 1)).toBeCloseTo(0.345)
    expect(levelTargetZoom(withZoom, 2)).toBe('fit')
  })
})

describe('размер кластера', () => {
  it('растёт логарифмически и держится в пределах', () => {
    expect(clusterDiameter(2)).toBe(44)
    expect(clusterDiameter(20)).toBeGreaterThan(clusterDiameter(4))
    expect(clusterDiameter(100_000)).toBe(96)
  })
})

describe('кластеризация уровня', () => {
  it('без clusterBy ничего не сворачивает', () => {
    const { input } = network()
    const result = input({ id: 'nodes', label: 'Узлы', minZoom: 1 })
    expect(result.clusters).toHaveLength(0)
    expect(result.nodeIds).toHaveLength(10)
    expect(result.links).toHaveLength(10)
  })

  it('сворачивает сегменты, оставляя узлы без сегмента', () => {
    const { input } = network()
    const result = input({ id: 'seg', label: 'Сегменты', minZoom: 0, clusterBy: bySegment })

    expect(result.clusters.map((cluster) => cluster.id)).toEqual(['cluster:seg:office', 'cluster:seg:dc'])
    expect(result.nodeIds).toEqual(['gw', 'cluster:seg:office', 'cluster:seg:dc'])

    const office = result.clusters[0]!
    expect(office.memberIds).toEqual(['sw', 'ws1', 'ws2', 'ws3', 'ws4'])
    expect(office.entityIds).toHaveLength(5)
    expect(office.label).toBe('office')
    expect(result.clusterOf.get('ws3')).toBe('cluster:seg:office')
    expect(result.clusterOf.has('gw')).toBe(false)
  })

  it('связи внутри кластера пропадают, между кластерами — сливаются со счётчиком', () => {
    const { input } = network()
    const result = input({ id: 'seg', label: 'Сегменты', minZoom: 0, clusterBy: bySegment })

    const between = result.links.find(
      (link) => isAggregatedLink(link) && link.sourceLinkIds.includes('ws1-s1'),
    )
    expect(between).toBeDefined()
    expect((between as AggregatedLink).count).toBe(1)

    // gw → офис и gw → ЦОД: по одной связи каждая, но обе пересажены на кластер.
    const fromGateway = result.links.filter((link) => link.source === 'gw' || link.target === 'gw')
    expect(fromGateway).toHaveLength(2)
    expect(fromGateway.every((link) => isAggregatedLink(link))).toBe(true)

    // Внутренние связи сегментов не рисуются.
    expect(result.links).toHaveLength(3)
  })

  it('пучок помнит, сколько в нём связей каждого вида, а тип — самый частый', () => {
    const { input } = network()
    const result = input({ id: 'grp', label: 'Группы', minZoom: 0, clusterBy: byGroup })

    const toWorkstations = result.links.find(
      (link) => link.source === 'sw' && link.target === 'cluster:grp:ws',
    ) as AggregatedLink
    expect(toWorkstations.count).toBe(4)
    expect(toWorkstations.type).toBe('eth')
    expect(toWorkstations.typeCounts).toEqual({ eth: 3, wifi: 1 })
    expect(toWorkstations.sourceLinkIds).toEqual(['sw-ws1', 'sw-ws2', 'sw-ws3', 'sw-ws4'])
  })

  it('связь, оба конца которой стоят сами по себе, проходит как есть', () => {
    const { input } = network()
    const result = input({ id: 'grp', label: 'Группы', minZoom: 0, clusterBy: byGroup })
    const passed = result.links.find((link) => link.id === 'gw-sw')
    expect(passed).toBeDefined()
    expect(isAggregatedLink(passed!)).toBe(false)
  })

  it('кластер из одного узла не кластер', () => {
    const { input } = network()
    const result = input({
      id: 'lonely',
      label: 'Одиночки',
      minZoom: 0,
      clusterBy: (entity) => (entity.id === 'gw' ? 'solo' : null),
    })
    expect(result.clusters).toHaveLength(0)
    expect(result.nodeIds).toContain('gw')
  })

  it('keep оставляет узел на карте, даже когда у него есть корзина', () => {
    const { input } = network()
    const result = input(
      { id: 'seg', label: 'Сегменты', minZoom: 0, clusterBy: bySegment },
      (id) => id === 'ws3',
    )
    expect(result.nodeIds).toContain('ws3')
    expect(result.clusters[0]!.memberIds).not.toContain('ws3')
    // Связь коммутатора со станцией, оставшейся снаружи, теперь идёт от кластера.
    expect(result.links.some((link) => link.target === 'ws3' || link.source === 'ws3')).toBe(true)
  })

  it('подпись — из labelOf, флаг подписи — из showLabels', () => {
    const { input } = network()
    const result = input({
      id: 'seg',
      label: 'Сегменты',
      minZoom: 0,
      clusterBy: bySegment,
      labelOf: (key, members) => `${key.toUpperCase()} (${members.length})`,
      showLabels: false,
    })
    expect(result.clusters[0]!.label).toBe('OFFICE (5)')
    expect(result.clusters[0]!.showLabel).toBe(false)
  })

  it('radius делит корзину на кучки стоящих рядом', () => {
    const { input } = network()
    const result = input({ id: 'parts', label: 'Узлы и группы', minZoom: 0, clusterBy: byGroup, radius: 150 })

    const parts = result.clusters.filter((cluster) => cluster.key === 'ws')
    // ws1 и ws2 стоят рядом слева, ws3 и ws4 — справа: две кучки по две.
    expect(parts.map((part) => part.memberIds)).toEqual([
      ['ws1', 'ws2'],
      ['ws3', 'ws4'],
    ])
    expect(parts.every((part) => part.id.startsWith('cluster:parts:ws#'))).toBe(true)
  })

  it('кластер встаёт в центр своих узлов, а не на чужой узел', () => {
    const { input } = network()
    const result = input({ id: 'grp', label: 'Группы', minZoom: 0, clusterBy: byGroup })
    const servers = result.clusters.find((cluster) => cluster.key === 'srv')!

    // Центр серверов — (616, 0), ядро в (500, 0): кластер не накрывает ядро.
    const distance = Math.hypot(servers.center.x - 500, servers.center.y)
    expect(distance).toBeGreaterThanOrEqual(servers.size / 2 + 15 + 28 - 0.01)
  })

  it('кластер, чей центр совпал с узлом, отодвигается от него', () => {
    const entities = [e('hub'), e('a', { group: 'g' }), e('b', { group: 'g' })]
    const centers: Record<string, XY> = { hub: { x: 0, y: 0 }, a: { x: -100, y: 0 }, b: { x: 100, y: 0 } }
    const byId = new Map(entities.map((entity) => [entity.id, entity]))
    const result = clusterGraph({
      nodeIds: ['hub', 'a', 'b'],
      links: [],
      level: { id: 'g', label: 'g', minZoom: 0, clusterBy: byGroup },
      entitiesOf: (id) => [byId.get(id)!],
      centerOf: (id) => centers[id],
      diameterOf: () => 40,
    })
    const cluster = result.clusters[0]!
    expect(Math.hypot(cluster.center.x, cluster.center.y)).toBeGreaterThan(cluster.size / 2 + 20)
  })

  it('одинаковый вход — одинаковый результат', () => {
    const level: DetailLevel = { id: 'parts', label: 'p', minZoom: 0, clusterBy: byGroup, radius: 150 }
    const a = network().input(level)
    const b = network().input(level)
    expect(a.clusters.map((cluster) => [cluster.id, cluster.center])).toEqual(
      b.clusters.map((cluster) => [cluster.id, cluster.center]),
    )
  })

  it('связи к узлам вне набора отбрасываются', () => {
    const entities = [e('a', { group: 'g' }), e('b', { group: 'g' }), e('c')]
    const byId = new Map(entities.map((entity) => [entity.id, entity]))
    const result = clusterGraph({
      nodeIds: ['a', 'b', 'c'],
      links: [l('a-x', 'a', 'x'), l('a-c', 'a', 'c')],
      level: { id: 'g', label: 'g', minZoom: 0, clusterBy: byGroup },
      entitiesOf: (id) => [byId.get(id)!],
      centerOf: () => ({ x: 0, y: 0 }),
      diameterOf: () => 30,
    })
    expect(result.links).toHaveLength(1)
    expect((result.links[0] as AggregatedLink).sourceLinkIds).toEqual(['a-c'])
  })
})
