import { describe, expect, it } from 'vitest'
import { placeLabels } from '../../src/core/index'

const label = (id: string, x: number, y: number, priority: number, forced = false) => ({
  id,
  x,
  y,
  width: 60,
  height: 20,
  priority,
  forced,
})

describe('расстановка подписей', () => {
  it('из двух пересекающихся остаётся та, что важнее', () => {
    const placed = placeLabels([label('leaf', 0, 0, 50), label('hub', 20, 5, 60)])
    expect([...placed]).toEqual(['hub'])
  })

  it('обязательная подпись ставится всегда', () => {
    const placed = placeLabels([label('hub', 0, 0, 90), label('selected', 10, 0, 1, true)])
    expect(placed.has('selected')).toBe(true)
    expect(placed.has('hub')).toBe(false)
  })

  it('подпись не ложится на чужой круг, но ложится на свой', () => {
    const circle = { id: 'other', x: 0, y: 25, width: 30, height: 30 }
    const own = { id: 'self', x: 100, y: 25, width: 30, height: 30 }
    const placed = placeLabels([label('a', 0, 10, 50), label('self', 90, 10, 50)], [circle, own])
    expect(placed.has('a')).toBe(false)
    expect(placed.has('self')).toBe(true)
  })

  it('непересекающиеся ставятся все', () => {
    const placed = placeLabels([label('a', 0, 0, 1), label('b', 200, 0, 1), label('c', 0, 200, 1)])
    expect(placed.size).toBe(3)
  })
})
