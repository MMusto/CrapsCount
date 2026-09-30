import type { Config } from './craps'
import { DEFAULT_CONFIG } from './craps'
import type { Family } from './drill'

const CONFIG_KEY = 'cr-config'
const STATS_KEY = 'cr-stats'

export function loadConfig(): Config {
  try {
    const raw = localStorage.getItem(CONFIG_KEY)
    if (raw) return { ...DEFAULT_CONFIG, ...JSON.parse(raw) }
  } catch {
    /* fall through to defaults */
  }
  return DEFAULT_CONFIG
}

export function saveConfig(cfg: Config) {
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg))
  } catch {
    /* storage unavailable */
  }
}

export interface FamilyStat {
  correct: number
  total: number
}

export interface Stats {
  families: Partial<Record<Family, FamilyStat>>
  bestStreak: number
  answered: number
  correct: number
}

const EMPTY_STATS: Stats = { families: {}, bestStreak: 0, answered: 0, correct: 0 }

export function loadStats(): Stats {
  try {
    const raw = localStorage.getItem(STATS_KEY)
    if (raw) return { ...EMPTY_STATS, ...JSON.parse(raw) }
  } catch {
    /* fall through */
  }
  return EMPTY_STATS
}

export function saveStats(s: Stats) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(s))
  } catch {
    /* storage unavailable */
  }
}

export function recordAnswer(s: Stats, family: Family, ok: boolean, streak: number): Stats {
  const f = s.families[family] ?? { correct: 0, total: 0 }
  return {
    families: { ...s.families, [family]: { correct: f.correct + (ok ? 1 : 0), total: f.total + 1 } },
    bestStreak: Math.max(s.bestStreak, streak),
    answered: s.answered + 1,
    correct: s.correct + (ok ? 1 : 0),
  }
}

export function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (raw) return { ...fallback, ...JSON.parse(raw) }
  } catch {
    /* fall through */
  }
  return fallback
}

export function saveJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage unavailable */
  }
}
