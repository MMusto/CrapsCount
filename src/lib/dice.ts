export type Face = 1 | 2 | 3 | 4 | 5 | 6

export interface Roll {
  d1: Face
  d2: Face
}

export const FACES: Face[] = [1, 2, 3, 4, 5, 6]
export const TOTALS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const

/** Number of dice combinations (out of 36) that make each total. */
export const WAYS: Record<number, number> = {
  2: 1,
  3: 2,
  4: 3,
  5: 4,
  6: 5,
  7: 6,
  8: 5,
  9: 4,
  10: 3,
  11: 2,
  12: 1,
}

export const rollTotal = (r: Roll): number => r.d1 + r.d2
export const isHardRoll = (r: Roll): boolean => r.d1 === r.d2
export const rollKey = (r: Roll): string => `${r.d1}-${r.d2}`

export function randomFace(): Face {
  return (1 + Math.floor(Math.random() * 6)) as Face
}

export function randomRoll(): Roll {
  return { d1: randomFace(), d2: randomFace() }
}

/** All 36 ordered dice combinations. */
export function allRolls(): Roll[] {
  const out: Roll[] = []
  for (const d1 of FACES) for (const d2 of FACES) out.push({ d1, d2 })
  return out
}

/** What the stickman calls. */
export function rollCall(r: Roll): string {
  const t = rollTotal(r)
  const hard = isHardRoll(r)
  switch (t) {
    case 2:
      return 'Aces — snake eyes'
    case 3:
      return 'Ace deuce'
    case 4:
      return hard ? 'Hard four' : 'Easy four'
    case 5:
      return 'Fever five'
    case 6:
      return hard ? 'Hard six' : 'Easy six'
    case 7:
      return 'Seven'
    case 8:
      return hard ? 'Hard eight' : 'Easy eight'
    case 9:
      return 'Center-field nine'
    case 10:
      return hard ? 'Hard ten' : 'Easy ten'
    case 11:
      return 'Yo-leven'
    default:
      return 'Boxcars — twelve'
  }
}
