/*
 * Сеть «Альфа-Софт» из макетов «Карта сети · АльфаАктивы».
 *
 * Порт генератора из HTML-прототипа: то же зерно случайных чисел, те же
 * координаты, сегменты, группы, подсети и узлы под угрозой — картинка в
 * плейграунде должна совпадать со скриншотами макета.
 */
import type {
  AssetEntity,
  AssetLink,
  AssetView,
  DetailLevel,
  FilterGroupDef,
  LegendItemDef,
  LinkTypeDef,
  NodeMarkerDef,
  RegionOptions,
  Sublabel,
} from 'vue-asset-map'

export type SubnetId = 'inet' | 'vpn' | 'lan' | 'srv' | 'virt' | 'app' | 'db' | 'k8s' | 'stor' | 'rs' | 'nsk'
export type KindId = 'Ethernet' | 'Оптика' | 'Wi-Fi' | 'VPN' | 'WAN'

export const SUBNETS: Record<SubnetId, { name: string; cidr: string; color: string }> = {
  inet: { name: 'Интернет (публичный)', cidr: '46.8.158.0/24', color: '#7c92b2' },
  vpn: { name: 'VPN (WireGuard)', cidr: '100.64.0.0/10', color: '#5a5ee7' },
  lan: { name: 'Офис LAN', cidr: '10.12.0.0/22', color: '#0e9f99' },
  srv: { name: 'Серверы офиса', cidr: '10.12.4.0/24', color: '#9a5bd8' },
  virt: { name: 'ЦОД, виртуализация', cidr: '10.20.1.0/24', color: '#d97706' },
  app: { name: 'ЦОД, приложения', cidr: '10.20.2.0/24', color: '#2f9e4f' },
  db: { name: 'ЦОД, базы данных', cidr: '10.20.3.0/24', color: '#8a9a0b' },
  k8s: { name: 'ЦОД, Kubernetes', cidr: '10.20.4.0/24', color: '#0a93c4' },
  stor: { name: 'ЦОД, хранилища', cidr: '10.20.5.0/24', color: '#c94fc3' },
  rs: { name: 'Резервный ЦОД', cidr: '10.30.1.0/24', color: '#c2603a' },
  nsk: { name: 'Филиал, Новосибирск', cidr: '10.40.1.0/24', color: '#d04d7c' },
}

export const KINDS: Record<KindId, { color: string; title: string; dash?: boolean }> = {
  Ethernet: { color: '#3f7ae0', title: 'Ethernet, витая пара' },
  Оптика: { color: '#2f9e5a', title: 'Оптика, SFP+' },
  'Wi-Fi': { color: '#e0912b', title: 'Wi-Fi 5 ГГц', dash: true },
  VPN: { color: '#7c5cd6', title: 'VPN, WireGuard', dash: true },
  WAN: { color: '#7c92b2', title: 'WAN, канал провайдера' },
}

/** Тип узла → подпись и иконка. */
export const TYPES: Record<string, [label: string, icon: string]> = {
  fw: ['Межсетевой экран', 'shield-check'],
  sw: ['Коммутатор', 'switch'],
  ap: ['Точка доступа', 'wifi'],
  router: ['Маршрутизатор', 'wifi'],
  gw: ['VPN-шлюз', 'lock-closed'],
  ext: ['Внешний сервис', 'cloud'],
  srv: ['Сервер', 'rack'],
  hv: ['Гипервизор', 'server-stack'],
  vm: ['Виртуальная машина', 'rack'],
  k8s: ['Узел Kubernetes', 'cpu-chip'],
  db: ['Сервер БД', 'circle-stack'],
  stor: ['Хранилище', 'server-stack'],
  ws: ['Рабочая станция', 'computer-desktop'],
  nb: ['Ноутбук', 'laptop'],
}

const CATEGORY: Record<string, string> = {
  fw: 'Физическое устройство',
  sw: 'Физическое устройство',
  ap: 'Физическое устройство',
  router: 'Физическое устройство',
  gw: 'Физическое устройство',
  srv: 'Физическое устройство',
  hv: 'Физическое устройство',
  stor: 'Физическое устройство',
  ws: 'Физическое устройство',
  nb: 'Физическое устройство',
  vm: 'Виртуальная машина',
  k8s: 'Контейнер',
  ext: 'Сервис',
  db: 'База данных',
}
export const CATEGORIES = [
  'Физическое устройство',
  'Виртуальная машина',
  'Контейнер',
  'Сервис',
  'База данных',
]
export const CRITICALITY = ['Критический', 'Высокий', 'Средний', 'Низкий']
export const STATES = ['В сети', 'Не в сети', 'Под угрозой']
const OWNERS = [
  'Артём Николаевич',
  'Дмитрий Владимирович',
  'Сергей Геннадьевич',
  'Владислав Михайлович',
  'Андрей Николаевич',
]
const OS_BY: Record<string, string> = {
  ws: 'Windows 11 Pro 23H2',
  nb: 'Windows 11 Pro 23H2',
  srv: 'Ubuntu Server 22.04.4 LTS',
  hv: 'VMware ESXi 8.0 U2',
  vm: 'Ubuntu Server 22.04.4 LTS',
  k8s: 'Talos Linux 1.6',
  db: 'Oracle Linux 9.3',
  stor: 'TrueNAS SCALE 23.10',
  sw: 'Eltex MES 4.0.22',
  router: 'MikroTik RouterOS 7.14',
  gw: 'MikroTik RouterOS 7.14',
  fw: 'UserGate 7.1',
  ap: 'UniFi OS 3.2',
  ext: '',
}
export const REGISTRY = 'Реестр технических средств'

/** Узел так, как его описывает прототип. */
export interface AlfaNode {
  id: string
  name: string
  t: string
  seg: string
  grp: string | null
  x: number
  y: number
  size: 'lg' | 'md'
  online: boolean
  threat: boolean
  ext: boolean
  crit: string
  owner: string
  os: string
  mac: string
  domain: string
  internet: boolean
  kii: boolean
  agent: string
  ips: [string, SubnetId][]
  net?: SubnetId
  services: string[][]
  software: string[][]
  src: string
  by: string
  at: string
}

export type AlfaEntity = AssetEntity<AlfaNode>
export type AlfaLink = AssetLink<{ subnet: SubnetId; kind: KindId; speed: string }>

let seed = 11
const rnd = (): number => {
  seed = (seed * 9301 + 49297) % 233280
  return seed / 233280
}
const hex = (): string =>
  Math.floor(rnd() * 256)
    .toString(16)
    .padStart(2, '0')
const pad = (n: number, length = 2): string => String(n).padStart(length, '0')
const TAU = Math.PI * 2

const ipCount: Partial<Record<SubnetId, number>> = {}
function nextIp(subnet: SubnetId): string {
  const base = SUBNETS[subnet].cidr.split('/')[0]!.split('.').map(Number)
  const n = (ipCount[subnet] = (ipCount[subnet] ?? 0) + 1)
  if (subnet === 'lan')
    return `${base[0]}.${base[1]}.${base[2]! + Math.floor((n + 9) / 250)}.${((n + 9) % 250) + 1}`
  if (subnet === 'vpn') return `100.64.0.${n}`
  return `${base[0]}.${base[1]}.${base[2]}.${n + 9}`
}

export const NODES: Record<string, AlfaNode> = {}
type Raw = [a: string, b: string, subnet: SubnetId, kind: KindId]
export const PHYSICAL: Raw[] = []
export const LOGICAL: Raw[] = []
export const GROUPS: Record<string, { id: string; name: string; seg: string; hub: string }> = {}
export const SEGMENTS: Record<string, { id: string; name: string; cx: number; cy: number }> = {}

function mk(
  o: Partial<AlfaNode> & { id: string; name: string; t: string; seg: string; x: number; y: number },
): AlfaNode {
  const t = o.t
  const node: AlfaNode = {
    grp: null,
    size: 'md',
    online: rnd() > 0.12,
    threat: false,
    ext: false,
    crit: 'Средний',
    owner: OWNERS[Math.floor(rnd() * 5)]!,
    os: OS_BY[t] ?? '',
    mac: `00:50:56:${hex()}:${hex()}:${hex()}`,
    domain: 'alfasoft.local',
    internet: false,
    kii: false,
    agent: '',
    ips: [],
    services: [],
    software: [['Zabbix Agent 2', '6.4.10']],
    src: REGISTRY,
    by: 'admin',
    at: '29.10.2026, 15:28',
    ...o,
  }
  if (!o.ips) node.ips = node.net ? [[nextIp(node.net), node.net]] : []
  NODES[node.id] = node
  return node
}

function kindOf(a: string, b: string, subnet: SubnetId, onlyLogical: boolean): KindId {
  if (onlyLogical || subnet === 'vpn') return 'VPN'
  const A = NODES[a]!
  const B = NODES[b]!
  if (a === 'inet' || b === 'inet') return 'WAN'
  if (A.t === 'ap' || B.t === 'ap') return 'Wi-Fi'
  const core = (n: AlfaNode): boolean => n.t === 'sw' || n.t === 'fw' || n.t === 'router'
  if (core(A) && core(B)) return 'Оптика'
  return 'Ethernet'
}

function link(a: string, b: string, subnet: SubnetId, onlyLogical = false): void {
  const raw: Raw = [a, b, subnet, kindOf(a, b, subnet, onlyLogical)]
  if (!onlyLogical) PHYSICAL.push(raw)
  LOGICAL.push(raw)
}

export function linkSpeed([a, b, , kind]: Raw): string {
  const A = NODES[a]
  const B = NODES[b]
  const dc = A?.seg === 'dc' || A?.seg === 'res' || B?.seg === 'dc' || B?.seg === 'res'
  if (kind === 'Оптика') return dc ? '40 Гбит/с' : '10 Гбит/с'
  if (kind === 'Ethernet') return dc ? '10 Гбит/с' : '1 Гбит/с'
  return { 'Wi-Fi': '433 Мбит/с', VPN: 'до 200 Мбит/с', WAN: '1 Гбит/с' }[kind] ?? '—'
}

function fan(cx: number, cy: number, n: number, dir: number, r1: number, r2: number): [number, number][] {
  const points: [number, number][] = []
  const n1 = Math.round(n * 0.4)
  const n2 = n - n1
  const gap = 0.75
  const put = (count: number, r: number, off: number): void => {
    for (let i = 0; i < count; i++) {
      const a = dir + gap + (TAU - 2 * gap) * (count === 1 ? 0.5 : (i + off) / (count - 1 + off * 2))
      points.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r])
    }
  }
  put(n1, r1, 0.5)
  put(n2, r2, 0.25)
  return points
}
const dirTo = (ax: number, ay: number, bx: number, by: number): number => Math.atan2(by - ay, bx - ax)

/* perimeter */
SEGMENTS.perim = { id: 'perim', name: 'Периметр', cx: 0, cy: 0 }
mk({
  id: 'inet',
  name: 'Интернет',
  t: 'ext',
  seg: 'perim',
  size: 'lg',
  x: 0,
  y: 0,
  ips: [],
  online: false,
  crit: 'Низкий',
  owner: '—',
  ext: true,
  software: [],
  src: 'Добавлен вручную',
})
mk({
  id: 'cf',
  name: 'Cloudflare',
  t: 'ext',
  seg: 'perim',
  x: -320,
  y: -40,
  ips: [['104.21.32.11', 'inet']],
  net: 'inet',
  online: false,
  owner: 'Владислав Михайлович',
  ext: true,
  software: [],
  src: 'Добавлен вручную',
})
mk({
  id: 'vps',
  name: 'VPS Москва',
  t: 'srv',
  seg: 'perim',
  x: 320,
  y: -120,
  ips: [
    ['46.8.158.127', 'inet'],
    ['100.64.0.2', 'vpn'],
  ],
  net: 'inet',
  crit: 'Высокий',
  os: 'Debian 12.5',
  internet: true,
})
mk({
  id: 'vpn',
  name: 'VPN-шлюз',
  t: 'gw',
  seg: 'perim',
  x: 470,
  y: 270,
  ips: [
    ['46.8.158.130', 'inet'],
    ['100.64.0.1', 'vpn'],
  ],
  net: 'inet',
  crit: 'Критический',
  internet: true,
})
link('inet', 'cf', 'inet')
link('inet', 'vps', 'inet')
link('inet', 'vpn', 'inet')
link('vpn', 'vps', 'vpn', true)

/* office */
{
  const s = (SEGMENTS.office = { id: 'office', name: 'Офис, Санкт-Петербург', cx: -1180, cy: 860 })
  const { cx, cy } = s
  mk({
    id: 'fw',
    name: 'FW-01',
    t: 'fw',
    seg: 'office',
    x: cx,
    y: cy - 340,
    ips: [
      ['46.8.158.1', 'inet'],
      ['10.12.0.1', 'lan'],
    ],
    net: 'lan',
    crit: 'Критический',
    internet: true,
    kii: true,
    online: true,
  })
  mk({
    id: 'core',
    name: 'Коммутатор ядра',
    t: 'sw',
    seg: 'office',
    x: cx,
    y: cy,
    net: 'lan',
    crit: 'Высокий',
    online: true,
  })
  link('inet', 'fw', 'inet')
  link('fw', 'core', 'lan')
  for (const [f, ang] of [
    [2, 175],
    [3, 135],
    [4, 95],
    [5, 55],
  ] as const) {
    const a = (ang * Math.PI) / 180
    const R = 640
    const hx = cx + Math.cos(a) * R
    const hy = cy + Math.sin(a) * R
    const sw = 'sw-f' + f
    mk({
      id: sw,
      name: `Коммутатор, ${f} этаж`,
      t: 'sw',
      seg: 'office',
      x: hx,
      y: hy,
      net: 'lan',
      crit: 'Высокий',
      online: true,
    })
    link('core', sw, 'lan')
    const g = 'f' + f
    GROUPS[g] = { id: g, name: `Рабочие станции, ${f} этаж`, seg: 'office', hub: sw }
    fan(hx, hy, 25, dirTo(hx, hy, cx, cy), 112, 182).forEach(([x, y], i) => {
      const id = `ws-${f}${pad(i + 1)}`
      const owner = OWNERS[(i + f) % 5]!
      mk({
        id,
        name: id,
        t: 'ws',
        seg: 'office',
        grp: g,
        x,
        y,
        net: 'lan',
        crit: 'Низкий',
        owner,
        internet: true,
        agent: `agent-${id}, v2.4.1`,
        software: [
          ['Kaspersky Endpoint Security', '12.1'],
          ['Microsoft Office', '2021'],
        ],
        threat: id === 'ws-318',
      })
      link(sw, id, 'lan')
    })
  }
  {
    const a = (215 * Math.PI) / 180
    const R = 560
    const x = cx + Math.cos(a) * R
    const y = cy + Math.sin(a) * R
    mk({ id: 'ap', name: 'Wi-Fi офис', t: 'ap', seg: 'office', x, y, net: 'lan', online: true })
    link('core', 'ap', 'lan')
    GROUPS.wifi = { id: 'wifi', name: 'Ноутбуки, Wi-Fi', seg: 'office', hub: 'ap' }
    fan(x, y, 12, dirTo(x, y, cx, cy), 100, 150).forEach(([px, py], i) => {
      const id = 'nb-' + pad(i + 1, 3)
      mk({
        id,
        name: id,
        t: 'nb',
        seg: 'office',
        grp: 'wifi',
        x: px,
        y: py,
        net: 'lan',
        crit: 'Низкий',
        online: rnd() > 0.35,
        internet: true,
      })
      link('ap', id, 'lan')
    })
  }
  {
    const a = (12 * Math.PI) / 180
    const R = 640
    const x = cx + Math.cos(a) * R
    const y = cy + Math.sin(a) * R
    mk({
      id: 'hv',
      name: 'Proxmox кластер',
      t: 'hv',
      seg: 'office',
      x,
      y,
      net: 'srv',
      os: 'Proxmox VE 8.1',
      crit: 'Критический',
      owner: 'Сергей Геннадьевич',
      online: true,
    })
    link('core', 'hv', 'srv')
    link('vpn', 'hv', 'vpn', true)
    GROUPS.osrv = { id: 'osrv', name: 'Серверы офиса', seg: 'office', hub: 'hv' }
    const names = [
      'srv-ad-01',
      'srv-db-02',
      'srv-mail',
      'srv-backup',
      'srv-file-01',
      'srv-1c-01',
      'srv-print',
      'srv-wsus',
      'srv-zabbix',
      'srv-gitlab',
      'srv-jira',
      'srv-dhcp',
      'srv-dns-02',
      'srv-sentry',
    ]
    fan(x, y, names.length, dirTo(x, y, cx, cy), 110, 175).forEach(([px, py], i) => {
      const id = names[i]!
      const ad = id === 'srv-ad-01'
      const n = mk({
        id,
        name: id,
        t: id.includes('db') ? 'db' : 'srv',
        seg: 'office',
        grp: 'osrv',
        x: px,
        y: py,
        net: 'srv',
        owner: 'Сергей Геннадьевич',
        crit: ad || id === 'srv-1c-01' ? 'Критический' : 'Высокий',
        threat: ad,
        online: id !== 'srv-backup',
        kii: ad,
      })
      if (ad) {
        n.os = 'Windows Server 2019, 17763.5329'
        n.ips.push(['100.64.0.10', 'vpn'])
        n.agent = 'agent-srv-ad-01, v2.4.1'
        n.services = [
          ['LDAP', '389', '10.0'],
          ['Kerberos', '88', '10.0'],
          ['DNS', '53', '10.0'],
          ['RDP', '3389', '10.0'],
        ]
        n.software = [
          ['Kaspersky Endpoint Security', '12.1'],
          ['Zabbix Agent 2', '6.4.10'],
        ]
        link('vpn', id, 'vpn', true)
      }
      link('hv', id, 'srv')
    })
  }
}

/* data center */
{
  const s = (SEGMENTS.dc = { id: 'dc', name: 'ЦОД, Москва', cx: 1320, cy: 980 })
  const { cx, cy } = s
  const dcBy = { by: 'Артём Николаевич', at: '02.11.2026, 11:04' }
  mk({
    id: 'dc-core1',
    name: 'Ядро ЦОД-1',
    t: 'sw',
    seg: 'dc',
    x: cx - 85,
    y: cy,
    net: 'virt',
    os: 'Cisco NX-OS 10.2',
    crit: 'Критический',
    online: true,
    ...dcBy,
  })
  mk({
    id: 'dc-core2',
    name: 'Ядро ЦОД-2',
    t: 'sw',
    seg: 'dc',
    x: cx + 85,
    y: cy,
    net: 'virt',
    os: 'Cisco NX-OS 10.2',
    crit: 'Критический',
    online: true,
    ...dcBy,
  })
  link('dc-core1', 'dc-core2', 'virt')
  link('vpn', 'dc-core1', 'vpn')
  const racks: [string, string, SubnetId, string, number, string][] = [
    ['A1', 'виртуализация', 'virt', 'hv', 8, 'esx'],
    ['A2', 'виртуализация', 'virt', 'vm', 28, 'vm-app'],
    ['A3', 'приложения', 'app', 'srv', 28, 'srv-app'],
    ['A4', 'приложения', 'app', 'srv', 28, 'srv-web'],
    ['A5', 'базы данных', 'db', 'db', 22, 'db-pg'],
    ['A6', 'Kubernetes', 'k8s', 'k8s', 28, 'k8s-node'],
    ['A7', 'Kubernetes', 'k8s', 'k8s', 28, 'k8s-wrk'],
    ['A8', 'хранилища', 'stor', 'stor', 16, 'stor'],
  ]
  racks.forEach(([code, label, net, t, count, prefix], i) => {
    const a = ((22.5 + 45 * i) * Math.PI) / 180
    const R = 660
    const x = cx + Math.cos(a) * R
    const y = cy + Math.sin(a) * R
    const tor = 'tor-' + code.toLowerCase()
    mk({
      id: tor,
      name: `ToR ${code}`,
      t: 'sw',
      seg: 'dc',
      x,
      y,
      net,
      os: 'Cisco NX-OS 10.2',
      crit: 'Высокий',
      online: true,
      ...dcBy,
    })
    link(x < cx ? 'dc-core1' : 'dc-core2', tor, net)
    const g = 'dc-' + code.toLowerCase()
    GROUPS[g] = { id: g, name: `Стойка ${code}, ${label}`, seg: 'dc', hub: tor }
    fan(x, y, count, dirTo(x, y, cx, cy), 110, 180).forEach(([px, py], j) => {
      const id = `${prefix}-${pad(j + 1)}`
      mk({
        id,
        name: id,
        t,
        seg: 'dc',
        grp: g,
        x: px,
        y: py,
        net,
        owner: 'Артём Николаевич',
        crit: t === 'db' || t === 'stor' ? 'Высокий' : 'Средний',
        threat: id === 'srv-app-07',
        domain: 'dc.alfasoft.local',
        ...dcBy,
      })
      link(tor, id, net)
    })
  })
}

/* reserve data center */
{
  const s = (SEGMENTS.res = { id: 'res', name: 'Резервный ЦОД, Казань', cx: 240, cy: 2240 })
  const { cx, cy } = s
  const resBy = { by: 'Артём Николаевич', at: '02.11.2026, 11:10' }
  mk({
    id: 'res-core',
    name: 'Ядро РЦОД',
    t: 'sw',
    seg: 'res',
    x: cx,
    y: cy,
    net: 'rs',
    os: 'Cisco NX-OS 10.2',
    crit: 'Высокий',
    online: true,
    ...resBy,
  })
  link('vpn', 'res-core', 'vpn')
  for (const [code, label, t, prefix, count, ang] of [
    ['R1', 'резервные копии', 'srv', 'bkp', 26, 200],
    ['R2', 'хранилища', 'stor', 'stor-r', 22, 330],
    ['R3', 'виртуализация', 'hv', 'esx-r', 24, 85],
  ] as const) {
    const a = (ang * Math.PI) / 180
    const R = 470
    const x = cx + Math.cos(a) * R
    const y = cy + Math.sin(a) * R
    const tor = 'tor-' + code.toLowerCase()
    mk({
      id: tor,
      name: `ToR ${code}`,
      t: 'sw',
      seg: 'res',
      x,
      y,
      net: 'rs',
      os: 'Cisco NX-OS 10.2',
      online: true,
      ...resBy,
    })
    link('res-core', tor, 'rs')
    const g = 'res-' + code.toLowerCase()
    GROUPS[g] = { id: g, name: `Стойка ${code}, ${label}`, seg: 'res', hub: tor }
    fan(x, y, count, dirTo(x, y, cx, cy), 105, 170).forEach(([px, py], j) => {
      const id = `${prefix}-${pad(j + 1)}`
      mk({
        id,
        name: id,
        t,
        seg: 'res',
        grp: g,
        x: px,
        y: py,
        net: 'rs',
        owner: 'Дмитрий Владимирович',
        domain: 'dc.alfasoft.local',
        ...resBy,
      })
      link(tor, id, 'rs')
    })
  }
}

/* branch */
{
  const s = (SEGMENTS.nsk = { id: 'nsk', name: 'Филиал, Новосибирск', cx: -1320, cy: 2300 })
  const { cx, cy } = s
  const nskBy = { by: 'Артём Николаевич', at: '05.11.2026, 09:40' }
  mk({
    id: 'nsk-rt',
    name: 'Маршрутизатор филиала',
    t: 'router',
    seg: 'nsk',
    x: cx + 380,
    y: cy - 250,
    net: 'nsk',
    crit: 'Высокий',
    online: true,
    ...nskBy,
  })
  mk({
    id: 'nsk-sw',
    name: 'Коммутатор филиала',
    t: 'sw',
    seg: 'nsk',
    x: cx,
    y: cy,
    net: 'nsk',
    online: true,
    ...nskBy,
  })
  link('vpn', 'nsk-rt', 'vpn')
  link('nsk-rt', 'nsk-sw', 'nsk')
  GROUPS['nsk-ws'] = { id: 'nsk-ws', name: 'Рабочие станции филиала', seg: 'nsk', hub: 'nsk-sw' }
  fan(cx, cy, 36, dirTo(cx, cy, cx + 380, cy - 250), 120, 195).forEach(([x, y], i) => {
    const id = 'ws-nsk-' + pad(i + 1)
    mk({
      id,
      name: id,
      t: 'ws',
      seg: 'nsk',
      grp: 'nsk-ws',
      x,
      y,
      net: 'nsk',
      crit: 'Низкий',
      internet: true,
      owner: OWNERS[i % 5]!,
      ...nskBy,
    })
    link('nsk-sw', id, 'nsk')
  })
  GROUPS['nsk-srv'] = { id: 'nsk-srv', name: 'Серверы филиала', seg: 'nsk', hub: 'nsk-rt' }
  const rx = cx + 380
  const ry = cy - 250
  fan(rx, ry, 6, dirTo(rx, ry, 470, 270), 95, 95).forEach(([x, y], i) => {
    const id = 'srv-nsk-' + pad(i + 1)
    mk({ id, name: id, t: 'srv', seg: 'nsk', grp: 'nsk-srv', x, y, net: 'nsk', ...nskBy })
    link('nsk-rt', id, 'nsk')
  })
}

/* incidents, alerts and files */
export interface Incident {
  id: string
  title: string
  severity: string
  state: string
  at: string
}
export const INCIDENTS: Record<string, Incident[]> = {
  'srv-ad-01': [
    {
      id: 'INC-2026-0142',
      title: 'Подбор пароля к учётной записи администратора',
      severity: 'Критический',
      state: 'В работе',
      at: '19.11.2026, 13:40',
    },
    {
      id: 'INC-2026-0127',
      title: 'Подозрительная репликация учётных записей (DCSync)',
      severity: 'Высокий',
      state: 'Закрыт',
      at: '12.11.2026, 08:15',
    },
  ],
  'ws-318': [
    {
      id: 'INC-2026-0145',
      title: 'Запуск неподписанного исполняемого файла',
      severity: 'Высокий',
      state: 'Открыт',
      at: '20.11.2026, 09:12',
    },
  ],
  'srv-app-07': [
    {
      id: 'INC-2026-0139',
      title: 'Обращение к управляющему серверу злоумышленника',
      severity: 'Критический',
      state: 'В работе',
      at: '18.11.2026, 22:47',
    },
  ],
  hv: [
    {
      id: 'INC-2026-0142',
      title: 'Подбор пароля к учётной записи администратора',
      severity: 'Критический',
      state: 'В работе',
      at: '19.11.2026, 13:40',
    },
  ],
}
export const ALERTS: Record<string, number> = {
  'srv-ad-01': 4,
  'ws-318': 3,
  'srv-app-07': 3,
  hv: 1,
  'tor-a3': 1,
  fw: 2,
}
export const FILES: Record<string, [name: string, size: string, date: string][]> = {
  'srv-ad-01': [
    ['Паспорт сервера srv-ad-01.pdf', '248 КБ', '12.11.2026'],
    ['Схема репликации AD.vsdx', '1,2 МБ', '12.11.2026'],
  ],
  fw: [
    ['Политики МЭ FW-01.xlsx', '86 КБ', '29.10.2026'],
    ['Акт ввода в эксплуатацию.pdf', '412 КБ', '29.10.2026'],
  ],
  vpn: [['Конфигурация WireGuard.txt', '4 КБ', '29.10.2026']],
  hv: [['Паспорт кластера Proxmox.pdf', '318 КБ', '29.10.2026']],
}

export const nodeState = (n: AlfaNode): string =>
  n.threat ? 'Под угрозой' : n.online ? 'В сети' : 'Не в сети'

/* ------------------------------------------------- into the map's terms -- */

/** Box width the map reserves for a node; positions are top-left corners of it. */
const BOX_WIDTH = 127.5

export function diameterOf(n: AlfaNode): number {
  if (n.size === 'lg') return 56
  if (n.seg === 'perim') return 44
  return n.grp ? 30 : 40
}

/**
 * Дерево по физическим связям: родитель — тот, от кого к узлу протянута первая
 * связь. Генератор тянет их сверху вниз (ядро → этажный коммутатор → станция),
 * так что «Свернуть ветку» на коммутаторе прячет всё, что за ним.
 */
export const PARENT: Record<string, string> = {}
for (const [a, b] of PHYSICAL) {
  if (PARENT[b] === undefined && b !== 'inet') PARENT[b] = a
}

/** Сколько узлов в ветке под узлом. */
export function branchSize(id: string): number {
  let count = 0
  const stack = [id]
  const children = new Map<string, string[]>()
  for (const [child, parent] of Object.entries(PARENT)) {
    const list = children.get(parent)
    if (list) list.push(child)
    else children.set(parent, [child])
  }
  while (stack.length) {
    const current = stack.pop()!
    for (const child of children.get(current) ?? []) {
      count += 1
      stack.push(child)
    }
  }
  return count
}

const sublabelsOf = (n: AlfaNode): Sublabel[] =>
  n.ips.map(([ip, subnet]) => ({ text: ip, color: SUBNETS[subnet].color, marker: subnet }))

export const entities: AlfaEntity[] = Object.values(NODES).map((n) => ({
  id: n.id,
  type: n.t,
  label: n.name,
  sublabels: sublabelsOf(n),
  ...(n.ext ? {} : { status: n.online ? 'online' : 'offline' }),
  // The branch "fold branch" folds, and what the "+N" on the node counts.
  parentId: PARENT[n.id] ?? null,
  position: { x: n.x - BOX_WIDTH / 2, y: n.y - diameterOf(n) / 2 },
  meta: n,
}))

export const links: AlfaLink[] = [
  ...PHYSICAL.map(([a, b, subnet, kind]) => ({
    id: `p:${a}~${b}`,
    source: a,
    target: b,
    layers: ['physical'],
    type: kind,
    meta: { subnet, kind, speed: linkSpeed([a, b, subnet, kind]) },
  })),
  ...LOGICAL.map(([a, b, subnet, kind]) => ({
    id: `l:${a}~${b}`,
    source: a,
    target: b,
    layers: ['logical'],
    type: subnet,
    meta: { subnet, kind, speed: linkSpeed([a, b, subnet, kind]) },
  })),
]

export const physicalLinkTypes: LinkTypeDef[] = Object.entries(KINDS).map(([id, kind]) => ({
  id,
  label: id,
  color: kind.color,
  ...(kind.dash ? { dash: '5 4' } : {}),
}))

export const logicalLinkTypes: LinkTypeDef[] = Object.entries(SUBNETS).map(([id, subnet]) => ({
  id,
  label: subnet.name,
  color: subnet.color,
  dash: '5 4',
}))

const physicalLegend: LegendItemDef[] = [
  { id: 'online', label: 'В сети', color: 'var(--vam-success)' },
  { id: 'threat', label: 'Под угрозой', color: 'var(--vam-danger)', shape: 'ring' },
]

export const views: AssetView[] = [
  {
    id: 'physical',
    label: 'Физический',
    showSublabels: false,
    showMarkers: false,
    linkTypes: physicalLinkTypes,
    legendItems: physicalLegend,
  },
  {
    id: 'logical',
    label: 'Логический',
    showSublabels: true,
    linkTypes: logicalLinkTypes,
    legend: 'markers',
    legendTitle: 'Подсети',
    legendItems: [],
  },
]

export const subnetMarkers: NodeMarkerDef[] = (Object.keys(SUBNETS) as SubnetId[]).map((id) => ({
  id,
  label: SUBNETS[id].name,
  description: SUBNETS[id].cidr,
  color: SUBNETS[id].color,
  match: (entity) => (entity.meta as AlfaNode | undefined)?.ips.some(([, subnet]) => subnet === id) ?? false,
}))

const metaOf = (entity: AssetEntity): AlfaNode => entity.meta as AlfaNode

export const detailLevels: DetailLevel[] = [
  { id: 'nodes', label: 'Узлы', minZoom: 0.8, zoom: 1.1 },
  {
    id: 'parts',
    label: 'Узлы и группы',
    minZoom: 0.5,
    zoom: 0.64,
    clusterBy: (entity) => metaOf(entity).grp,
    radius: 128,
    showLabels: false,
    labelOf: (key) => GROUPS[key]?.name ?? key,
  },
  {
    id: 'groups',
    label: 'Группы',
    minZoom: 0.26,
    zoom: 0.36,
    clusterBy: (entity) => metaOf(entity).grp,
    labelOf: (key) => GROUPS[key]?.name ?? key,
  },
  {
    id: 'segments',
    label: 'Сегменты',
    minZoom: 0,
    clusterBy: (entity) => (metaOf(entity).seg === 'perim' ? null : metaOf(entity).seg),
    labelOf: (key) => SEGMENTS[key]?.name ?? key,
  },
]

export const regions: RegionOptions = {
  of: (entity) => (metaOf(entity).seg === 'perim' ? null : metaOf(entity).seg),
  padding: 115,
  labelOf: (key) => SEGMENTS[key]?.name ?? key,
}

export const threatened = Object.values(NODES)
  .filter((n) => n.threat)
  .map((n) => n.id)

export const filterGroups: FilterGroupDef[] = [
  {
    id: 'sub',
    label: 'Подсеть',
    options: (Object.keys(SUBNETS) as SubnetId[]).map((id) => ({
      value: id,
      label: SUBNETS[id].name,
      color: SUBNETS[id].color,
    })),
    valuesOf: (entity) => [...new Set(metaOf(entity).ips.map(([, subnet]) => subnet))],
  },
  {
    id: 'cat',
    label: 'Тип актива',
    options: CATEGORIES.map((value) => ({ value })),
    valuesOf: (entity) => [CATEGORY[metaOf(entity).t] ?? ''],
  },
  {
    id: 'crit',
    label: 'Критичность',
    options: CRITICALITY.map((value) => ({ value })),
    valuesOf: (entity) => [metaOf(entity).crit],
  },
  {
    id: 'state',
    label: 'Состояние',
    options: STATES.map((value) => ({ value })),
    valuesOf: (entity) => [nodeState(metaOf(entity))],
  },
]

export const kindLabels: Record<string, string> = Object.fromEntries(
  Object.entries(TYPES).map(([id, [label]]) => [id, label]),
)

/** Неделя-другая изменений: что история показывает списком и на таймлайне. */
export interface HistoryChange {
  id: string
  at: number
  text: string
  author: string
  kind: 'add' | 'threat' | 'change'
  /** Сегмент, появившийся этим изменением: до него его узлы на карте бледные. */
  segment?: string
}

const at = (date: string): number => {
  const [d, time] = date.split(' ')
  const [day, month, year] = d!.split('.').map(Number)
  const [hours, minutes] = time!.split(':').map(Number)
  return new Date(year!, month! - 1, day, hours, minutes).getTime()
}

export const HISTORY: HistoryChange[] = [
  {
    id: 'h1',
    at: at('29.10.2026 15:20'),
    text: 'Создан сегмент «Периметр»: Интернет, Cloudflare, VPS Москва, VPN-шлюз',
    author: 'admin',
    kind: 'add',
    segment: 'perim',
  },
  {
    id: 'h2',
    at: at('29.10.2026 15:28'),
    text: 'Добавлен сегмент «Офис, Санкт-Петербург», 134 узла',
    author: 'admin',
    kind: 'add',
    segment: 'office',
  },
  {
    id: 'h3',
    at: at('02.11.2026 11:04'),
    text: 'Добавлен сегмент «ЦОД, Москва», 196 узлов',
    author: 'Артём Николаевич',
    kind: 'add',
    segment: 'dc',
  },
  {
    id: 'h4',
    at: at('02.11.2026 11:10'),
    text: 'Добавлен сегмент «Резервный ЦОД, Казань», 76 узлов',
    author: 'Артём Николаевич',
    kind: 'add',
    segment: 'res',
  },
  {
    id: 'h5',
    at: at('05.11.2026 09:40'),
    text: 'Добавлен сегмент «Филиал, Новосибирск», 44 узла',
    author: 'Артём Николаевич',
    kind: 'add',
    segment: 'nsk',
  },
  {
    id: 'h6',
    at: at('05.11.2026 09:52'),
    text: 'Добавлена связь VPN: VPN-шлюз — Маршрутизатор филиала',
    author: 'Артём Николаевич',
    kind: 'change',
  },
  {
    id: 'h7',
    at: at('12.11.2026 08:15'),
    text: 'srv-ad-01: инцидент INC-2026-0127 закрыт',
    author: 'Сергей Геннадьевич',
    kind: 'change',
  },
  {
    id: 'h8',
    at: at('14.11.2026 16:30'),
    text: 'ws-305: смена ответственного',
    author: 'admin',
    kind: 'change',
  },
  {
    id: 'h9',
    at: at('18.11.2026 22:47'),
    text: 'srv-app-07 под угрозой: INC-2026-0139',
    author: 'Система',
    kind: 'threat',
  },
  {
    id: 'h10',
    at: at('19.11.2026 13:40'),
    text: 'srv-ad-01 под угрозой: INC-2026-0142',
    author: 'Система',
    kind: 'threat',
  },
  {
    id: 'h11',
    at: at('20.11.2026 09:12'),
    text: 'ws-318 под угрозой: INC-2026-0145',
    author: 'Система',
    kind: 'threat',
  },
  {
    id: 'h12',
    at: at('25.11.2026 11:00'),
    text: 'Proxmox кластер: обновлена ОС до Proxmox VE 8.1',
    author: 'Сергей Геннадьевич',
    kind: 'change',
  },
  {
    id: 'h13',
    at: at('02.12.2026 10:05'),
    text: 'Добавлены 2 узла из реестра ТС',
    author: 'admin',
    kind: 'add',
  },
]

export const HISTORY_FROM = at('31.10.2026 00:00') - 2 * 86_400_000
export const HISTORY_TO = at('04.12.2026 15:51')
