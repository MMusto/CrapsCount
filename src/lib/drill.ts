import type { Face, Roll } from './dice'
import { FACES, allRolls } from './dice'
import type { Bet, BetKind, Config, Outcome } from './craps'
import { betUnit, maxLayAmount, oddsMultiple, pointNumbers, resolveBet } from './craps'

export type Family =
  | 'line'
  | 'odds'
  | 'place'
  | 'buy'
  | 'lay'
  | 'fieldBig'
  | 'hardways'
  | 'props'
  | 'horn'
  | 'hops'

export const FAMILIES: { key: Family; label: string; desc: string }[] = [
  { key: 'line', label: 'Line & come', desc: 'Pass, don’t pass, come, don’t come' },
  { key: 'odds', label: 'Free odds', desc: 'Odds behind pass/come and lay odds behind don’ts' },
  { key: 'place', label: 'Place', desc: 'Place the 5, 6, 8, 9 — the numbers players actually place' },
  { key: 'buy', label: 'Buy', desc: 'Buy the outside numbers and the 5/9 — true odds with the 5% vig' },
  { key: 'lay', label: 'Lay', desc: 'Lay against a number — standard craps only' },
  { key: 'fieldBig', label: 'Field & big 6/8', desc: 'Field doubles and triples, big 6/8' },
  { key: 'hardways', label: 'Hardways', desc: 'Hard 4, 6, 8, 10' },
  { key: 'props', label: 'One-roll props', desc: 'Any 7, any craps, 2, 3, 11, 12, C & E' },
  { key: 'horn', label: 'Horn & world', desc: 'Horn, horn high, world — paid net' },
  { key: 'hops', label: 'Hop bets', desc: 'Hopping a specific dice combination' },
]

export type SizeBand = 'min' | 'mid' | 'high' | 'mixed'
export const SIZE_BANDS: { key: SizeBand; label: string }[] = [
  { key: 'min', label: 'Table min' },
  { key: 'mid', label: 'Mid' },
  { key: 'high', label: 'High roller' },
  { key: 'mixed', label: 'Mixed' },
]

export interface Question {
  family: Family
  bet: Bet
  point: number | null
  roll: Roll
  outcome: Outcome
}

const pick = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)]
const chance = (p: number): boolean => Math.random() < p

type Band = Exclude<SizeBand, 'mixed'>
const resolveBand = (b: SizeBand): Band => (b === 'mixed' ? pick(['min', 'mid', 'high']) : b)

/** Multiples of the table minimum for flat bets. */
const LINE_MULT: Record<Band, number[]> = {
  min: [1, 2],
  mid: [3, 4, 5, 6, 8, 10],
  high: [15, 20, 25, 30, 50, 100],
}
/** Multiples of the proper unit for place-style bets. */
const UNIT_MULT: Record<Band, number[]> = {
  min: [1, 2, 3],
  mid: [4, 5, 6, 8, 10],
  high: [15, 20, 25, 30, 50, 100],
}
/** Dollar amounts for $1-unit props. */
const PROP_AMT: Record<Band, number[]> = {
  min: [1, 2, 3, 5],
  mid: [5, 10, 15, 20, 25],
  high: [50, 75, 100, 200],
}

function randomBet(family: Family, cfg: Config, band: Band): { bet: Bet; point: number | null } {
  const pts = pointNumbers(cfg.variant)
  const standard = cfg.variant === 'standard'
  const unitAmt = (kind: BetKind, number?: number) =>
    betUnit(kind, number, cfg) * pick(UNIT_MULT[band])
  const flat = () => cfg.tableMin * pick(LINE_MULT[band])

  switch (family) {
    case 'line': {
      const kinds: BetKind[] = standard ? ['pass', 'dontPass', 'come', 'dontCome'] : ['pass', 'come']
      const kind = pick(kinds)
      const amount = flat()
      if (kind === 'come' || kind === 'dontCome') {
        // Either travelling to a number, or already on one.
        const number = chance(0.5) ? pick(pts) : undefined
        return { bet: { kind, amount, number }, point: pick(pts) }
      }
      return { bet: { kind, amount }, point: chance(0.5) ? null : pick(pts) }
    }

    case 'odds': {
      const kinds: BetKind[] = standard
        ? ['passOdds', 'dontPassOdds', 'comeOdds', 'dontComeOdds']
        : ['passOdds', 'comeOdds']
      const kind = pick(kinds)
      const number = pick(pts)
      const point = kind === 'passOdds' || kind === 'dontPassOdds' ? number : pick(pts)
      const f = flat()
      const unit = betUnit(kind, number, cfg)
      const right = kind === 'passOdds' || kind === 'comeOdds'
      const max = right ? f * oddsMultiple(number, cfg) : maxLayAmount(f, number, cfg)
      const maxK = Math.max(1, Math.floor(max / unit))
      // Players usually take max odds; sometimes less.
      const k = chance(0.6) ? maxK : 1 + Math.floor(Math.random() * maxK)
      return { bet: { kind, amount: k * unit, number }, point }
    }

    case 'place': {
      // Realistic action: 6/8 are always placed, 5/9 placed or bought, the rest bought.
      const number = pick([5, 6, 8, 9])
      return { bet: { kind: 'place', amount: unitAmt('place', number), number }, point: pick(pts) }
    }

    case 'buy':
    case 'lay': {
      const kind: BetKind = family
      const number = pick(kind === 'buy' ? pts.filter((n) => n !== 6 && n !== 8) : pts)
      const unit = betUnit(kind, number, cfg)
      const floorK = Math.ceil(20 / unit) // buys and lays start at $20
      const mults: Record<Band, number[]> = {
        min: [floorK, floorK + 1, floorK + 2],
        mid: [floorK * 2, floorK * 3, floorK * 4, floorK * 5],
        high: [floorK * 10, floorK * 20, floorK * 25, floorK * 50],
      }
      return { bet: { kind, amount: unit * pick(mults[band]), number }, point: pick(pts) }
    }

    case 'fieldBig': {
      if (chance(0.25)) {
        const number = pick([6, 8])
        return { bet: { kind: 'big', amount: flat(), number }, point: pick(pts) }
      }
      return { bet: { kind: 'field', amount: flat() }, point: chance(0.3) ? null : pick(pts) }
    }

    case 'hardways': {
      const number = pick([4, 6, 8, 10])
      return { bet: { kind: 'hard', amount: pick(PROP_AMT[band]), number }, point: pick(pts) }
    }

    case 'props': {
      const kind = pick<BetKind>(['any7', 'anyCraps', 'two', 'three', 'eleven', 'twelve', 'ce'])
      const amount = kind === 'ce' ? 2 * pick(PROP_AMT[band]) : pick(PROP_AMT[band])
      return { bet: { kind, amount }, point: chance(0.3) ? null : pick(pts) }
    }

    case 'horn': {
      const kind = pick<BetKind>(['horn', 'hornHigh', 'world'])
      const unit = betUnit(kind, undefined, cfg)
      const k = pick(band === 'min' ? [1, 2, 3] : band === 'mid' ? [4, 5, 6, 8, 10] : [20, 25, 50])
      const number = kind === 'hornHigh' ? pick([2, 3, 11, 12]) : undefined
      return { bet: { kind, amount: unit * k, number }, point: chance(0.3) ? null : pick(pts) }
    }

    case 'hops': {
      const x = pick(FACES)
      const y = pick(FACES)
      const hop: [Face, Face] = x <= y ? [x, y] : [y, x]
      return { bet: { kind: 'hop', amount: pick(PROP_AMT[band]), hop }, point: pick(pts) }
    }
  }
}

export function generateQuestion(
  cfg: Config,
  families: Family[],
  size: SizeBand,
  includeLosers: boolean,
): Question {
  // Drops keys saved by older versions ('buyLay') and lays in crapless, which has none.
  const usable = families.filter(
    (f) => FAMILIES.some((x) => x.key === f) && (f !== 'lay' || cfg.variant === 'standard'),
  )
  const family = pick<Family>(usable.length ? usable : ['place'])
  for (let attempt = 0; attempt < 20; attempt++) {
    const { bet, point } = randomBet(family, cfg, resolveBand(size))
    const rolls = allRolls().map((roll) => ({ roll, outcome: resolveBet(bet, roll, point, cfg) }))
    const wins = rolls.filter((r) => r.outcome.result === 'win')
    const others = rolls.filter((r) => r.outcome.result !== 'win')
    if (wins.length === 0) continue
    const pool = includeLosers && others.length > 0 && chance(0.3) ? others : wins
    const chosen = pick(pool)
    return { family, bet, point, roll: chosen.roll, outcome: chosen.outcome }
  }
  // Fallback that always has a winner.
  const bet: Bet = { kind: 'place', amount: 6, number: 6 }
  const roll: Roll = { d1: 3, d2: 3 }
  return { family: 'place', bet, point: 8, roll, outcome: resolveBet(bet, roll, 8, cfg) }
}
