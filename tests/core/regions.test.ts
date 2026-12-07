import { describe, expect, it } from 'vitest'
import {
  buildRegions,
  convexHull,
  polygonBounds,
  polygonPath,
  regionOutline,
  smoothPolygon,
} from '../../src/core/index'
import { createTranslator, pluralForm, ru } from '../../src/locale/index'

describe('выпуклая оболочка', () => {
  it('отбрасывает внутренние точки и идёт против часовой', () => {
    const hull = convexHull([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
      { x: 5, y: 5 },
      { x: 5, y: 0 },
    ])
    expect(hull).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ])
  })

  it('меньше трёх точек возвращает как есть', () => {
    expect(convexHull([{ x: 1, y: 2 }])).toEqual([{ x: 1, y: 2 }])
  })
})

describe('сглаживание', () => {
  it('каждый проход удваивает вершины и не выходит за исходный контур', () => {
    const square = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ]
    const smooth = smoothPolygon(square, 2)
    expect(smooth).toHaveLength(16)
    for (const point of smooth) {
      expect(point.x).toBeGreaterThanOrEqual(0)
      expect(point.x).toBeLessThanOrEqual(10)
    }
  })
})

describe('контур региона', () => {
  it('отступает от каждого узла не меньше чем на отступ со скруглением', () => {
    const outline = regionOutline(
      [
        { x: 0, y: 0 },
        { x: 300, y: 0 },
      ],
      50,
    )
    const bounds = polygonBounds(outline)
    expect(bounds.x).toBeLessThan(-40)
    expect(bounds.x + bounds.width).toBeGreaterThan(340)
    expect(bounds.height).toBeGreaterThan(80)
  })

  it('без узлов — пусто', () => {
    expect(regionOutline([], 50)).toEqual([])
    expect(polygonPath([])).toBe('')
  })

  it('путь замкнут и округлён до десятых', () => {
    expect(
      polygonPath([
        { x: 0.123, y: 1 },
        { x: 2, y: 3.456 },
      ]),
    ).toBe('M0.1 1L2 3.5Z')
  })

  it('регионы собираются по ключу в порядке первого появления', () => {
    const shapes = buildRegions(
      [
        { region: 'dc', center: { x: 1000, y: 0 }, entityIds: ['a'] },
        { region: 'office', center: { x: 0, y: 0 }, entityIds: ['b'] },
        { region: null, center: { x: 500, y: 500 }, entityIds: ['c'] },
        { region: 'dc', center: { x: 1200, y: 0 }, entityIds: ['d', 'e'] },
      ],
      { padding: 60, labelOf: (key) => key.toUpperCase() },
    )
    expect(shapes.map((shape) => shape.id)).toEqual(['dc', 'office'])
    expect(shapes[0]!.label).toBe('DC')
    expect(shapes[0]!.entityIds).toEqual(['a', 'd', 'e'])
    expect(shapes[0]!.path.startsWith('M')).toBe(true)
    expect(shapes[0]!.bounds.width).toBeGreaterThan(200)
  })
})

describe('склонения в словаре', () => {
  it('три формы — по правилу для русского', () => {
    const forms = ['узел', 'узла', 'узлов']
    expect(pluralForm(1, forms)).toBe('узел')
    expect(pluralForm(2, forms)).toBe('узла')
    expect(pluralForm(5, forms)).toBe('узлов')
    expect(pluralForm(11, forms)).toBe('узлов')
    expect(pluralForm(21, forms)).toBe('узел')
    expect(pluralForm(454, forms)).toBe('узла')
    expect(pluralForm(112, forms)).toBe('узлов')
  })

  it('две формы — по правилу для английского', () => {
    expect(pluralForm(1, ['node', 'nodes'])).toBe('node')
    expect(pluralForm(0, ['node', 'nodes'])).toBe('nodes')
  })

  it('переводчик подставляет форму по числу', () => {
    const t = createTranslator({ ...ru, 'legend.total': '{count} {count|узел|узла|узлов}' })
    expect(t('legend.total', { count: 454 })).toBe('454 узла')
    expect(t('legend.total', { count: 1 })).toBe('1 узел')
  })
})
