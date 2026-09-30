import { useEffect, useState } from 'react'
import { Die } from './components/Dice'
import { SheetsContent } from './components/SheetsContent'
import type { Config } from './lib/craps'
import type { Family } from './lib/drill'
import type { Stats } from './lib/storage'
import { loadConfig, loadStats, recordAnswer, saveConfig, saveStats } from './lib/storage'
import { PayoutDrill } from './views/PayoutDrill'
import { Settings } from './views/Settings'
import { TablePlay } from './views/TablePlay'

type Screen = 'home' | 'drill' | 'table' | 'sheets' | 'settings'

const TITLES: Record<Screen, string> = {
  home: '',
  drill: 'Payout Drill',
  table: 'Table Practice',
  sheets: 'Cheat Sheets',
  settings: 'Settings',
}

function Home({ go, cfg }: { go: (s: Screen) => void; cfg: Config }) {
  return (
    <>
      <div className="home-hero">
        <div className="hero-dice">
          <Die face={3} size="sm" />
          <Die face={4} size="sm" />
        </div>
        <h1>CrapsCount</h1>
        <p>Know every craps payout cold — standard &amp; crapless</p>
      </div>
      <div className="menu">
        <button type="button" className="menu-card" onClick={() => go('drill')}>
          <div className="icon">⚡</div>
          <div>
            <div className="label">Payout Drill</div>
            <div className="desc">A bet, a roll — you say what the dealer pays. Fast reps.</div>
          </div>
        </button>
        <button type="button" className="menu-card" onClick={() => go('table')}>
          <div className="icon">🎲</div>
          <div>
            <div className="label">Table Practice</div>
            <div className="desc">Full layout. Place bets, roll, and pay every winner yourself.</div>
          </div>
        </button>
        <button type="button" className="menu-card" onClick={() => go('sheets')}>
          <div className="icon">📖</div>
          <div>
            <div className="label">Cheat Sheets</div>
            <div className="desc">Every payout, unit, vig, house edge and dealer shortcut</div>
          </div>
        </button>
        <button type="button" className="menu-card" onClick={() => go('settings')}>
          <div className="icon">⚙️</div>
          <div>
            <div className="label">Settings</div>
            <div className="desc">Crapless, odds limits, field, vig, prop payouts, table min</div>
          </div>
        </button>
      </div>
      <div className="home-foot">
        {cfg.variant === 'crapless' ? 'Crapless craps' : 'Standard craps'} · {cfg.maxOdds} odds ·
        ${cfg.tableMin} min · practice only
      </div>
    </>
  )
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('home')
  const [cfg, setCfg] = useState<Config>(loadConfig)
  const [stats, setStats] = useState<Stats>(loadStats)

  useEffect(() => saveConfig(cfg), [cfg])
  useEffect(() => saveStats(stats), [stats])

  const onAnswer = (family: Family, ok: boolean, streak: number) =>
    setStats((s) => recordAnswer(s, family, ok, streak))

  return (
    <div className="app">
      {screen !== 'home' && (
        <div className="topbar">
          <button type="button" className="btn-back" onClick={() => setScreen('home')}>
            ‹ Back
          </button>
          <h1>{TITLES[screen]}</h1>
        </div>
      )}
      <div className="main">
        {screen === 'home' && <Home go={setScreen} cfg={cfg} />}
        {screen === 'drill' && <PayoutDrill cfg={cfg} stats={stats} onAnswer={onAnswer} />}
        {screen === 'table' && <TablePlay key={cfg.variant} cfg={cfg} />}
        {screen === 'sheets' && <SheetsContent cfg={cfg} onConfigChange={setCfg} />}
        {screen === 'settings' && (
          <Settings
            cfg={cfg}
            onChange={setCfg}
            stats={stats}
            onResetStats={() =>
              setStats({ families: {}, bestStreak: 0, answered: 0, correct: 0 })
            }
          />
        )}
      </div>
    </div>
  )
}
