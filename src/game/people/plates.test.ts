import { describe, expect, it, beforeEach } from 'vitest'
import { declutter, plates, type Lod } from './plates'

/** A plate element with just the fields declutter writes to. */
function el() {
  return { style: { display: '', translate: '' }, dataset: {} as Record<string, string> } as unknown as HTMLDivElement
}

function put(id: string, d: number, x = 0, y = 0) {
  const e = el()
  plates.set(id, { el: e, d, want: d < 11 ? 'near' : d < 22 ? 'mid' : 'far', x, y, behind: false, shown: 'off' })
  return e
}

describe('nameplate detail follows the nearest person, not the distance', () => {
  beforeEach(() => plates.clear())

  it('gives the full plate to the closest person inside 6 m and a name to everyone else', () => {
    const a = put('a', 3, 0, 0.5)
    const b = put('b', 5, 0, 0.3)
    const c = put('c', 12, 0, 0.1)
    const d = put('d', 30, 0, -0.1)
    declutter(390, 844)
    expect(plates.get('a')!.shown).toBe<Lod>('near')
    expect(plates.get('b')!.shown).toBe<Lod>('far')
    expect(plates.get('c')!.shown).toBe<Lod>('far')
    expect(plates.get('d')!.shown).toBe<Lod>('far')
    expect([a, b, c, d].map((e) => e.style.display)).toEqual(['', '', '', ''])
  })

  it('names people by name only when nobody is inside 6 m, however close they are', () => {
    put('a', 7, 0, 0.4)
    put('b', 9, 0, 0.1)
    declutter(390, 844)
    expect(plates.get('a')!.shown).toBe<Lod>('far')
    expect(plates.get('b')!.shown).toBe<Lod>('far')
  })

  it('keeps the landing preview quiet even if someone is close', () => {
    put('a', 3)
    declutter(390, 844, false, [], true)
    expect(plates.get('a')!.shown).toBe<Lod>('far')
  })

  it('still hides a person who is behind the camera', () => {
    const a = put('a', 3)
    plates.get('a')!.behind = true
    declutter(390, 844)
    expect(plates.get('a')!.shown).toBe<Lod>('off')
    expect(a.style.display).toBe('none')
  })
})
