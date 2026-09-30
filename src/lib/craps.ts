import type { Face, Roll } from './dice'
import { WAYS, allRolls, isHardRoll, rollTotal } from './dice'

/*
 * Single source of truth for every payout in the app. Cheat sheets, the
 * payout drill and table practice all grade against resolveBet().
 *
 * "pays" is always the NET amount the dealer hands you — the original bet is
 * never included, and for multi-part bets (horn, world, C&E) the losing parts
 * are already subtracted, exactly the way a dealer pays them.
 */

export type Variant = 'standard' | 'crapless'
export type OddsLimit = '2x' | '3-4-5x' | '5x' | '10x' | '20x' | '100x'
export const ODDS_LIMITS: OddsLimit[] = ['2x', '3-4-5x', '5x', '10x', '20x', '100x']
export type TableMin = 5 | 10 | 15 | 25
export const TABLE_MINS: TableMin[] = [5, 10, 15, 25]

export interface Config {
  variant: Variant
  maxOdds: OddsLimit
  /** Which field number pays triple (the other pays double). */
  fieldTriple: '12' | '2' | 'none'
  /** Buy/lay commission collected up front, or only when the bet wins. */
  vig: 'upfront' | 'onWin'
  /** 2/12 and 3/11 (and hops): "30:1 / 15:1" or "30 for 1 / 15 for 1" (= 29:1 / 14:1). */
  propStyle: 'to1' | 'for1'
  tableMin: TableMin
  /** Place, buy and hardway bets work on the come-out roll. */
  workingComeOut: boolean
}

export const DEFAULT_CONFIG: Config = {
  variant: 'standard',
  maxOdds: '3-4-5x',
  fieldTriple: '12',
  vig: 'onWin',
  propStyle: 'to1',
  tableMin: 10,
  workingComeOut: false,
}

export type BetKind =
  | 'pass'
  | 'dontPass'
  | 'come'
  | 'dontCome'
  | 'passOdds'
  | 'dontPassOdds'
  | 'comeOdds'
  | 'dontComeOdds'
  | 'place'
  | 'buy'
  | 'lay'
  | 'field'
  | 'hard'
  | 'big'
  | 'any7'
  | 'anyCraps'
  | 'two'
  | 'three'
  | 'eleven'
  | 'twelve'
  | 'ce'
  | 'horn'
  | 'hornHigh'
  | 'world'
  | 'hop'

export interface Bet {
  kind: BetKind
  amount: number
  /** Point number for odds/place/buy/lay/hard/big, come point, or the "high" number of a horn high. */
  number?: number
  /** Dice faces for a hop bet. */
  hop?: [Face, Face]
}

export interface Ratio {
  num: number
  den: number
}

export const ratioText = (r: Ratio): string => `${r.num}:${r.den}`
export const money = (n: number): string =>
  (n < 0 ? '−$' : '$') + Math.abs(n).toLocaleString('en-US')

export const STANDARD_POINTS = [4, 5, 6, 8, 9, 10]
export const CRAPLESS_POINTS = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12]

export function pointNumbers(variant: Variant): number[] {
  return variant === 'crapless' ? CRAPLESS_POINTS : STANDARD_POINTS
}

export function isPointNumber(n: number, variant: Variant): boolean {
  return pointNumbers(variant).includes(n)
}

/** True odds paid on a point (free odds, buy bets). */
export function trueOdds(n: number): Ratio {
  switch (n) {
    case 4:
    case 10:
      return { num: 2, den: 1 }
    case 5:
    case 9:
      return { num: 3, den: 2 }
    case 6:
    case 8:
      return { num: 6, den: 5 }
    case 2:
    case 12:
      return { num: 6, den: 1 }
    case 3:
    case 11:
      return { num: 3, den: 1 }
    default:
      throw new Error(`no odds for ${n}`)
  }
}

/** Odds laid against a point (don't odds, lay bets) — inverse of true odds. */
export function layOdds(n: number): Ratio {
  const t = trueOdds(n)
  return { num: t.den, den: t.num }
}

/** Place-bet payout on a number. */
export function placeOdds(n: number): Ratio {
  switch (n) {
    case 4:
    case 10:
      return { num: 9, den: 5 }
    case 5:
    case 9:
      return { num: 7, den: 5 }
    case 6:
    case 8:
      return { num: 7, den: 6 }
    case 2:
    case 12:
      return { num: 11, den: 2 }
    case 3:
    case 11:
      return { num: 11, den: 4 }
    default:
      throw new Error(`no place odds for ${n}`)
  }
}

export function hardOdds(n: number): Ratio {
  return n === 6 || n === 8 ? { num: 9, den: 1 } : { num: 7, den: 1 }
}

/** 2, 12 and hard hops. */
export function highProp(cfg: Config): Ratio {
  return { num: cfg.propStyle === 'for1' ? 29 : 30, den: 1 }
}

/** 3, 11 and easy hops. */
export function lowProp(cfg: Config): Ratio {
  return { num: cfg.propStyle === 'for1' ? 14 : 15, den: 1 }
}

export const ANY_SEVEN: Ratio = { num: 4, den: 1 }
export const ANY_CRAPS: Ratio = { num: 7, den: 1 }
export const EVEN: Ratio = { num: 1, den: 1 }

/** Field multiplier for a total, or null if the field loses. */
export function fieldMultiplier(t: number, cfg: Config): number | null {
  if (t === 2) return cfg.fieldTriple === '2' ? 3 : 2
  if (t === 12) return cfg.fieldTriple === '12' ? 3 : 2
  if (t === 3 || t === 4 || t === 9 || t === 10 || t === 11) return 1
  return null
}

/** Max free-odds multiple of the flat bet for a given point (right side). */
export function oddsMultiple(point: number, cfg: Config): number {
  if (cfg.maxOdds === '3-4-5x') {
    // Chosen so that every max-odds win equals 6× the flat bet.
    switch (point) {
      case 4:
      case 10:
        return 3
      case 5:
      case 9:
        return 4
      case 6:
      case 8:
        return 5
      case 2:
      case 12:
        return 1
      default:
        return 2 // 3 and 11
    }
  }
  return parseInt(cfg.maxOdds, 10)
}

/** Max amount that can be laid behind a don't bet. */
export function maxLayAmount(flat: number, point: number, cfg: Config): number {
  if (cfg.maxOdds === '3-4-5x') return flat * 6
  // Flat-multiple games: lay enough to WIN N× the flat bet.
  const t = trueOdds(point)
  return Math.floor((flat * parseInt(cfg.maxOdds, 10) * t.num) / t.den)
}

/** 5% commission, minimum $1, rounded down to the dollar. */
export function vigFor(base: number): number {
  return Math.max(1, Math.floor(base * 0.05))
}

/** The increment a bet should be made in so it pays out in whole dollars. */
export function betUnit(kind: BetKind, number: number | undefined, cfg: Config): number {
  const n = number ?? 0
  switch (kind) {
    case 'pass':
    case 'dontPass':
    case 'come':
    case 'dontCome':
    case 'field':
    case 'big':
      return cfg.tableMin
    case 'passOdds':
    case 'comeOdds':
      return trueOdds(n).den
    case 'dontPassOdds':
    case 'dontComeOdds':
    case 'lay':
      return layOdds(n).den
    case 'place':
      return placeOdds(n).den
    case 'buy':
      return trueOdds(n).den
    case 'ce':
      return 2
    case 'horn':
      return 4
    case 'hornHigh':
    case 'world':
      return 5
    default:
      return 1
  }
}

export function betLabel(bet: Bet): string {
  const n = bet.number
  switch (bet.kind) {
    case 'pass':
      return 'Pass line'
    case 'dontPass':
      return "Don't pass"
    case 'come':
      return n ? `Come on ${n}` : 'Come'
    case 'dontCome':
      return n ? `Don't come vs ${n}` : "Don't come"
    case 'passOdds':
      return `Pass odds on ${n}`
    case 'dontPassOdds':
      return `Don't pass odds vs ${n}`
    case 'comeOdds':
      return `Come odds on ${n}`
    case 'dontComeOdds':
      return `Don't come odds vs ${n}`
    case 'place':
      return `Place ${n}`
    case 'buy':
      return `Buy ${n}`
    case 'lay':
      return `Lay ${n}`
    case 'field':
      return 'Field'
    case 'hard':
      return `Hard ${n}`
    case 'big':
      return `Big ${n}`
    case 'any7':
      return 'Any seven'
    case 'anyCraps':
      return 'Any craps'
    case 'two':
      return 'Aces (2)'
    case 'three':
      return 'Ace-deuce (3)'
    case 'eleven':
      return 'Yo (11)'
    case 'twelve':
      return 'Twelve'
    case 'ce':
      return 'C & E'
    case 'horn':
      return 'Horn'
    case 'hornHigh':
      return `Horn high ${n}`
    case 'world':
      return 'World'
    case 'hop':
      return `Hop ${bet.hop?.[0]}-${bet.hop?.[1]}`
  }
}

export interface Outcome {
  result: 'win' | 'lose' | 'push' | 'none'
  /** Net winnings handed to the player. */
  pays: number
  ratio?: string
  explain: string
  /** The bet leaves the layout after this roll (one-roll bets, resolved come/odds bets). */
  comesDown: boolean
}

const none = (explain: string): Outcome => ({ result: 'none', pays: 0, explain, comesDown: false })
const lose = (explain: string): Outcome => ({ result: 'lose', pays: 0, explain, comesDown: true })
const push = (explain: string, comesDown: boolean): Outcome => ({
  result: 'push',
  pays: 0,
  explain,
  comesDown,
})
const win = (pays: number, ratio: Ratio, explain: string, comesDown: boolean): Outcome => ({
  result: 'win',
  pays,
  ratio: ratioText(ratio),
  explain,
  comesDown,
})

export const payAt = (amount: number, r: Ratio): number => Math.floor((amount * r.num) / r.den)

/** "$30 ÷ 6 × 7 = $35" — the mental step a dealer takes. */
function formula(amount: number, r: Ratio): string {
  if (r.num === 1 && r.den === 1) return money(amount)
  if (r.den === 1) return `${money(amount)} × ${r.num} = ${money(payAt(amount, r))}`
  return `${money(amount)} ÷ ${r.den} × ${r.num} = ${money(payAt(amount, r))}`
}

function lineBet(
  amount: number,
  t: number,
  pt: number | null,
  crapless: boolean,
  name: string,
  comeBet: boolean,
): Outcome {
  if (pt === null) {
    if (t === 7 || (!crapless && t === 11))
      return win(amount, EVEN, `${name} wins on a natural ${t} — even money`, comeBet)
    if (!crapless && (t === 2 || t === 3 || t === 12)) return lose(`${name} loses on craps ${t}`)
    return none(comeBet ? `Come bet moves to the ${t}` : `Point is now ${t}`)
  }
  if (t === pt) return win(amount, EVEN, `${name} wins — ${t} made — even money`, comeBet)
  if (t === 7) return lose(`Seven out — ${name.toLowerCase()} loses`)
  return none('No action')
}

function dontBet(
  amount: number,
  t: number,
  pt: number | null,
  name: string,
  comeBet: boolean,
): Outcome {
  if (pt === null) {
    if (t === 7 || t === 11) return lose(`${name} loses on the ${t}`)
    if (t === 2 || t === 3)
      return win(amount, EVEN, `${name} wins on craps ${t} — even money`, comeBet)
    if (t === 12) return push(`Bar 12 — ${name.toLowerCase()} pushes`, false)
    return none(comeBet ? `Moves behind the ${t}` : `Point is now ${t}`)
  }
  if (t === 7)
    return win(amount, EVEN, `Seven out — ${name.toLowerCase()} wins even money`, comeBet)
  if (t === pt) return lose(`${name} loses — ${t} made`)
  return none('No action')
}

export function resolveBet(bet: Bet, roll: Roll, point: number | null, cfg: Config): Outcome {
  const t = rollTotal(roll)
  const hard = isHardRoll(roll)
  const comeOut = point === null
  const crapless = cfg.variant === 'crapless'
  const a = bet.amount
  const n = bet.number ?? 0

  switch (bet.kind) {
    case 'pass':
      return lineBet(a, t, point, crapless, 'Pass line', false)
    case 'come':
      return lineBet(a, t, bet.number ?? null, crapless, 'Come', true)
    case 'dontPass':
      return dontBet(a, t, point, "Don't pass", false)
    case 'dontCome':
      return dontBet(a, t, bet.number ?? null, "Don't come", true)

    case 'passOdds':
    case 'comeOdds': {
      const off = bet.kind === 'comeOdds' && comeOut && !cfg.workingComeOut
      if (t === n) {
        if (off) return push('Come odds are off on the come-out — returned', true)
        const r = trueOdds(n)
        return win(payAt(a, r), r, `True odds ${ratioText(r)} on the ${n}: ${formula(a, r)}`, true)
      }
      if (t === 7) {
        if (off) return push('Come odds were off on the come-out — returned', true)
        return lose('Seven out — odds lose')
      }
      return none('No action')
    }

    case 'dontPassOdds':
    case 'dontComeOdds': {
      const off = bet.kind === 'dontComeOdds' && comeOut && !cfg.workingComeOut
      if (t === 7) {
        if (off) return push('Lay odds were off on the come-out — returned', true)
        const r = layOdds(n)
        return win(
          payAt(a, r),
          r,
          `Lay odds ${ratioText(r)} against the ${n}: ${formula(a, r)}`,
          true,
        )
      }
      if (t === n) {
        if (off) return push('Lay odds were off on the come-out — returned', true)
        return lose(`${n} made — lay odds lose`)
      }
      return none('No action')
    }

    case 'place': {
      if (comeOut && !cfg.workingComeOut) return none('Place bets are off on the come-out')
      if (t === n) {
        const r = placeOdds(n)
        return win(payAt(a, r), r, `Place ${n} pays ${ratioText(r)}: ${formula(a, r)}`, false)
      }
      if (t === 7) return lose('Seven out — place bet loses')
      return none('No action')
    }

    case 'buy': {
      if (comeOut && !cfg.workingComeOut) return none('Buy bets are off on the come-out')
      if (t === n) {
        const r = trueOdds(n)
        const gross = payAt(a, r)
        const vig = vigFor(a)
        if (cfg.vig === 'onWin')
          return win(
            gross - vig,
            r,
            `True odds ${ratioText(r)}: ${formula(a, r)}, minus ${money(vig)} vig = ${money(gross - vig)}`,
            false,
          )
        return win(
          gross,
          r,
          `True odds ${ratioText(r)}: ${formula(a, r)} (vig was paid up front)`,
          false,
        )
      }
      if (t === 7) return lose('Seven out — buy bet loses')
      return none('No action')
    }

    case 'lay': {
      if (t === 7) {
        const r = layOdds(n)
        const gross = payAt(a, r)
        const vig = vigFor(gross)
        if (cfg.vig === 'onWin')
          return win(
            gross - vig,
            r,
            `Lay ${n} pays ${ratioText(r)}: ${formula(a, r)}, minus ${money(vig)} vig = ${money(gross - vig)}`,
            false,
          )
        return win(
          gross,
          r,
          `Lay ${n} pays ${ratioText(r)}: ${formula(a, r)} (vig was paid up front)`,
          false,
        )
      }
      if (t === n) return lose(`${n} rolled — lay bet loses`)
      return none('No action')
    }

    case 'field': {
      const m = fieldMultiplier(t, cfg)
      if (m === null) return lose(`Field loses on ${t}`)
      const r = { num: m, den: 1 }
      const label = m === 1 ? 'even money' : m === 2 ? 'double' : 'triple'
      return win(payAt(a, r), r, `Field pays ${label} on ${t}: ${formula(a, r)}`, true)
    }

    case 'hard': {
      if (comeOut && !cfg.workingComeOut) return none('Hardways are off on the come-out')
      if (t === n && hard) {
        const r = hardOdds(n)
        return win(payAt(a, r), r, `Hard ${n} pays ${ratioText(r)}: ${formula(a, r)}`, false)
      }
      if (t === 7) return lose('Seven out — hardway loses')
      if (t === n) return lose(`Easy ${n} — hardway loses`)
      return none('No action')
    }

    case 'big': {
      if (t === n) return win(a, EVEN, `Big ${n} pays even money`, false)
      if (t === 7) return lose(`Seven out — big ${n} loses`)
      return none('No action')
    }

    case 'any7':
      if (t === 7)
        return win(
          payAt(a, ANY_SEVEN),
          ANY_SEVEN,
          `Any seven pays 4:1: ${formula(a, ANY_SEVEN)}`,
          true,
        )
      return lose(`Any seven loses on ${t}`)

    case 'anyCraps':
      if (t === 2 || t === 3 || t === 12)
        return win(
          payAt(a, ANY_CRAPS),
          ANY_CRAPS,
          `Any craps pays 7:1: ${formula(a, ANY_CRAPS)}`,
          true,
        )
      return lose(`Any craps loses on ${t}`)

    case 'two':
    case 'twelve': {
      const target = bet.kind === 'two' ? 2 : 12
      if (t === target) {
        const r = highProp(cfg)
        return win(payAt(a, r), r, `${target} pays ${ratioText(r)}: ${formula(a, r)}`, true)
      }
      return lose(`${target} misses on ${t}`)
    }

    case 'three':
    case 'eleven': {
      const target = bet.kind === 'three' ? 3 : 11
      if (t === target) {
        const r = lowProp(cfg)
        return win(payAt(a, r), r, `${target} pays ${ratioText(r)}: ${formula(a, r)}`, true)
      }
      return lose(`${target} misses on ${t}`)
    }

    case 'ce': {
      const half = a / 2
      if (t === 2 || t === 3 || t === 12) {
        const gross = payAt(half, ANY_CRAPS)
        return win(
          gross - half,
          ANY_CRAPS,
          `Craps half: ${money(half)} × 7 = ${money(gross)}, minus the losing ${money(half)} on eleven = ${money(gross - half)}`,
          true,
        )
      }
      if (t === 11) {
        const r = lowProp(cfg)
        const gross = payAt(half, r)
        return win(
          gross - half,
          r,
          `Eleven half: ${money(half)} × ${r.num} = ${money(gross)}, minus the losing ${money(half)} on craps = ${money(gross - half)}`,
          true,
        )
      }
      return lose(`C & E loses on ${t}`)
    }

    case 'horn': {
      const u = a / 4
      if (t === 2 || t === 3 || t === 11 || t === 12) {
        const r = t === 2 || t === 12 ? highProp(cfg) : lowProp(cfg)
        const gross = payAt(u, r)
        return win(
          gross - 3 * u,
          r,
          `${money(u)} on each of 2, 3, 11, 12 · ${t} hits: ${money(u)} × ${r.num} = ${money(gross)}, minus ${money(3 * u)} on the three losers = ${money(gross - 3 * u)}`,
          true,
        )
      }
      return lose(`Horn loses on ${t}`)
    }

    case 'hornHigh': {
      const u = a / 5
      if (t === 2 || t === 3 || t === 11 || t === 12) {
        const units = t === n ? 2 : 1
        const r = t === 2 || t === 12 ? highProp(cfg) : lowProp(cfg)
        const stake = units * u
        const gross = payAt(stake, r)
        const losing = a - stake
        return win(
          gross - losing,
          r,
          `${money(2 * u)} on the ${n}, ${money(u)} on the others · ${t} hits: ${money(stake)} × ${r.num} = ${money(gross)}, minus ${money(losing)} losing = ${money(gross - losing)}`,
          true,
        )
      }
      return lose(`Horn high loses on ${t}`)
    }

    case 'world': {
      const u = a / 5
      if (t === 7)
        return push(
          `${money(u)} on any seven wins ${money(4 * u)}, the four horn parts lose ${money(4 * u)} — push`,
          true,
        )
      if (t === 2 || t === 3 || t === 11 || t === 12) {
        const r = t === 2 || t === 12 ? highProp(cfg) : lowProp(cfg)
        const gross = payAt(u, r)
        return win(
          gross - 4 * u,
          r,
          `${money(u)} on each of 2, 3, 11, 12, any 7 · ${t} hits: ${money(u)} × ${r.num} = ${money(gross)}, minus ${money(4 * u)} on the four losers = ${money(gross - 4 * u)}`,
          true,
        )
      }
      return lose(`World loses on ${t}`)
    }

    case 'hop': {
      const [x, y] = bet.hop ?? [1, 1]
      const hit = (roll.d1 === x && roll.d2 === y) || (roll.d1 === y && roll.d2 === x)
      if (hit) {
        const r = x === y ? highProp(cfg) : lowProp(cfg)
        return win(
          payAt(a, r),
          r,
          `${x === y ? 'Hard' : 'Easy'} hop pays ${ratioText(r)}: ${formula(a, r)}`,
          true,
        )
      }
      return lose(`Hop ${x}-${y} misses`)
    }
  }
}

/** House edge per bet resolved, as a fraction (0.0152 = 1.52%). null if not modeled. */
export function houseEdge(bet: Bet, cfg: Config): number | null {
  const crapless = cfg.variant === 'crapless'
  switch (bet.kind) {
    case 'pass':
    case 'come':
      return crapless ? 0.0538 : 0.0141
    case 'dontPass':
    case 'dontCome':
      return crapless ? null : 0.0136
    case 'passOdds':
    case 'comeOdds':
    case 'dontPassOdds':
    case 'dontComeOdds':
      return 0
    default: {
      if ((bet.kind === 'buy' || bet.kind === 'lay') && cfg.vig === 'upfront') {
        // Vig paid regardless of outcome: 5% of the bet (buy) or of the win (lay).
        const lo = layOdds(bet.number ?? 4)
        const v = bet.kind === 'buy' ? 0.05 : 0.05 * (lo.num / lo.den)
        return v / (1 + v)
      }
      // Enumerate the 36 rolls on a rounding-free stake; EV over resolving rolls only.
      const stake = 120 * betUnit(bet.kind, bet.number, cfg)
      const probe: Bet = { ...bet, amount: stake }
      const point = bet.number === 8 ? 6 : 8 // any point, so working bets are on
      let ev = 0
      let resolving = 0
      for (const r of allRolls()) {
        const o = resolveBet(probe, r, point, cfg)
        if (o.result === 'none') continue
        resolving += 1
        if (o.result === 'win') ev += o.pays
        else if (o.result === 'lose') ev -= stake
      }
      if (resolving === 0) return null
      return -ev / resolving / stake
    }
  }
}

/** Probability that a given total comes up on one roll. */
export const totalProbability = (t: number): number => (WAYS[t] ?? 0) / 36
