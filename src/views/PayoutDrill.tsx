import { useEffect, useRef, useState } from 'react'
import { CheatSheet } from '../components/CheatSheet'
import { Dice } from '../components/Dice'
import { NumPad } from '../components/NumPad'
import { StatePuck } from '../components/Puck'
import type { Config } from '../lib/craps'
import { betLabel, money } from '../lib/craps'
import { rollCall, rollTotal } from '../lib/dice'
import type { Family, Question, SizeBand } from '../lib/drill'
import { FAMILIES, SIZE_BANDS, generateQuestion } from '../lib/drill'
import type { Stats } from '../lib/storage'
import { loadJSON, saveJSON } from '../lib/storage'

type Phase = 'setup' | 'run' | 'result'

interface DrillSettings {
  families: Family[]
  size: SizeBand
  losers: boolean
  /** 0 = endless */
  count: number
}

const DEFAULT_SETTINGS: DrillSettings = {
  families: FAMILIES.map((f) => f.key),
  size: 'min',
  losers: true,
  count: 20,
}

const COUNTS = [
  [10, '10'],
  [20, '20'],
  [50, '50'],
  [0, '∞'],
] as const

interface Answer {
  q: Question
  given: number
  ok: boolean
  ms: number
}

interface Props {
  cfg: Config
  stats: Stats
  onAnswer: (family: Family, ok: boolean, streak: number) => void
}

export function PayoutDrill({ cfg, stats, onAnswer }: Props) {
  const [phase, setPhase] = useState<Phase>('setup')
  const [settings, setSettings] = useState<DrillSettings>(() =>
    loadJSON('cr-drill', DEFAULT_SETTINGS),
  )
  const [q, setQ] = useState<Question | null>(null)
  const [input, setInput] = useState('')
  const [answered, setAnswered] = useState<Answer | null>(null)
  const [answers, setAnswers] = useState<Answer[]>([])
  const [streak, setStreak] = useState(0)
  const [bestStreak, setBestStreak] = useState(0)
  const [showSheet, setShowSheet] = useState(false)
  const startRef = useRef(0)

  useEffect(() => saveJSON('cr-drill', settings), [settings])

  const familyLabel = (f: Family) => FAMILIES.find((x) => x.key === f)?.label ?? f

  function nextQuestion() {
    setQ(generateQuestion(cfg, settings.families, settings.size, settings.losers))
    setInput('')
    setAnswered(null)
    startRef.current = Date.now()
  }

  function start() {
    setAnswers([])
    setStreak(0)
    setBestStreak(0)
    setPhase('run')
    nextQuestion()
  }

  function submit(given: number) {
    if (!q || answered) return
    const ok = given === q.outcome.pays
    const ms = Date.now() - startRef.current
    const a: Answer = { q, given, ok, ms }
    const s = ok ? streak + 1 : 0
    setStreak(s)
    setBestStreak((b) => Math.max(b, s))
    setAnswered(a)
    setAnswers((list) => [...list, a])
    onAnswer(q.family, ok, s)
  }

  function next() {
    if (settings.count > 0 && answers.length >= settings.count) setPhase('result')
    else nextQuestion()
  }

  // Enter advances after an answer.
  useEffect(() => {
    if (!answered) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') next()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  /* ---------------- setup ---------------- */
  if (phase === 'setup') {
    const toggleFamily = (f: Family) =>
      setSettings((s) => ({
        ...s,
        families: s.families.includes(f)
          ? s.families.filter((x) => x !== f)
          : [...s.families, f],
      }))
    const weakest = FAMILIES.map((f) => ({ f, s: stats.families[f.key] }))
      .filter((x) => x.s && x.s.total >= 5)
      .sort((a, b) => a.s!.correct / a.s!.total - b.s!.correct / b.s!.total)[0]

    return (
      <div>
        <div className="field">
          <label>Bet types</label>
          <div className="chips-wrap">
            {FAMILIES.filter((f) => f.key !== 'lay' || cfg.variant === 'standard').map((f) => (
              <button
                key={f.key}
                type="button"
                className={`tag ${settings.families.includes(f.key) ? 'on' : ''}`}
                onClick={() => toggleFamily(f.key)}
                title={f.desc}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="row" style={{ marginTop: 8, gap: 14 }}>
            <button
              type="button"
              className="link"
              onClick={() => setSettings((s) => ({ ...s, families: FAMILIES.map((f) => f.key) }))}
            >
              All
            </button>
            <button
              type="button"
              className="link"
              onClick={() => setSettings((s) => ({ ...s, families: [] }))}
            >
              None
            </button>
            {weakest && (
              <span className="field-hint" style={{ margin: 0 }}>
                Weakest: {familyLabel(weakest.f.key)} (
                {Math.round((100 * weakest.s!.correct) / weakest.s!.total)}%)
              </span>
            )}
          </div>
        </div>

        <div className="field">
          <label>Bet sizes</label>
          <div className="seg">
            {SIZE_BANDS.map((b) => (
              <button
                key={b.key}
                type="button"
                className={settings.size === b.key ? 'on' : ''}
                onClick={() => setSettings((s) => ({ ...s, size: b.key }))}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label>Questions</label>
          <div className="seg">
            {COUNTS.map(([n, label]) => (
              <button
                key={n}
                type="button"
                className={settings.count === n ? 'on' : ''}
                onClick={() => setSettings((s) => ({ ...s, count: n }))}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label>Include losing / no-action rolls</label>
          <div className="seg">
            <button
              type="button"
              className={settings.losers ? 'on' : ''}
              onClick={() => setSettings((s) => ({ ...s, losers: true }))}
            >
              Yes — answer &ldquo;No pay&rdquo;
            </button>
            <button
              type="button"
              className={!settings.losers ? 'on' : ''}
              onClick={() => setSettings((s) => ({ ...s, losers: false }))}
            >
              Winners only
            </button>
          </div>
        </div>

        <div className="info-block">
          <h3>How it works</h3>
          <p>
            You see a bet, its amount, whether the point is on, and the dice. Enter what the
            dealer pays — winnings only, never the original bet. Horn, world and C&amp;E are paid
            net of their losing parts, just like at the table.
          </p>
          <p>
            Playing {cfg.variant === 'crapless' ? 'crapless' : 'standard'} craps, ${cfg.tableMin}{' '}
            minimum, {cfg.maxOdds} odds. Change these in Settings.
          </p>
        </div>

        <button
          type="button"
          className="btn block"
          disabled={settings.families.length === 0}
          onClick={start}
        >
          Start drill
        </button>
      </div>
    )
  }

  /* ---------------- run ---------------- */
  if (phase === 'run' && q) {
    const total = rollTotal(q.roll)
    const o = q.outcome
    const outcomeLine =
      o.result === 'win'
        ? `Dealer pays ${money(o.pays)}`
        : o.result === 'push'
          ? 'Push — nothing paid'
          : o.result === 'lose'
            ? 'Bet loses — nothing paid'
            : 'No action — nothing paid'
    return (
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
        <div className="playbar">
          <span className="pill">
            Q <b>{answers.length + (answered ? 0 : 1)}</b>
            {settings.count > 0 ? ` / ${settings.count}` : ''}
          </span>
          <span className="pill">
            ✓ <b>{answers.filter((a) => a.ok).length}</b> / {answers.length}
          </span>
          <span className="pill">
            Streak <b>{streak}</b>
          </span>
          {settings.count === 0 && (
            <span className="pill">
              <button type="button" className="pill-btn" onClick={() => setPhase('result')}>
                Finish
              </button>
            </span>
          )}
        </div>

        <div className="q-card">
          <div className="q-state">
            <StatePuck point={q.point} />
            <span>{q.point === null ? 'Come-out roll' : `Point is ${q.point}`}</span>
          </div>
          <div className="q-bet">
            <div className="q-kind">{betLabel(q.bet)}</div>
            <div className="q-amt">{money(q.bet.amount)}</div>
          </div>
          <div className="q-roll">
            <Dice roll={q.roll} size="md" />
            <div className="q-call">
              {rollCall(q.roll)} · <b>{total}</b>
            </div>
          </div>
        </div>

        {!answered ? (
          <>
            <div className="q-ask">Dealer pays?</div>
            <NumPad value={input} onChange={setInput} onSubmit={submit} />
          </>
        ) : (
          <>
            <div className={`q-feedback ${answered.ok ? 'good' : 'bad'}`}>
              <div className="big">{answered.ok ? '✓ Correct' : '✗ Not quite'}</div>
              <div className="line">{outcomeLine}</div>
              {!answered.ok && <div className="dim">You said {money(answered.given)}</div>}
              <div className="explain">{o.explain}</div>
            </div>
            <button type="button" className="btn block" onClick={next}>
              {settings.count > 0 && answers.length >= settings.count ? 'See results' : 'Next'}
            </button>
          </>
        )}

        <button type="button" className="fab" onClick={() => setShowSheet(true)}>
          📖 Sheets
        </button>
        {showSheet && <CheatSheet cfg={cfg} onClose={() => setShowSheet(false)} />}
      </div>
    )
  }

  /* ---------------- result ---------------- */
  const n = answers.length
  const correct = answers.filter((a) => a.ok).length
  const acc = n ? Math.round((100 * correct) / n) : 0
  const avg = n ? answers.reduce((s, a) => s + a.ms, 0) / n / 1000 : 0
  const byFamily = FAMILIES.map((f) => {
    const list = answers.filter((a) => a.q.family === f.key)
    return { f, total: list.length, ok: list.filter((a) => a.ok).length }
  }).filter((x) => x.total > 0)
  const misses = answers.filter((a) => !a.ok)

  return (
    <div className="result-panel">
      <div className={`verdict ${acc >= 90 ? 'good' : acc >= 70 ? '' : 'bad'}`}>{acc}%</div>
      <div style={{ color: 'var(--text-dim)', fontSize: 15 }}>
        {correct} of {n} paid correctly
      </div>

      <div className="result-stats">
        <div className="stat-tile">
          <div className="n">{avg.toFixed(1)}s</div>
          <div className="t">Per answer</div>
        </div>
        <div className="stat-tile">
          <div className="n">{bestStreak}</div>
          <div className="t">Best streak</div>
        </div>
        <div className="stat-tile">
          <div className="n">{n}</div>
          <div className="t">Questions</div>
        </div>
      </div>

      {byFamily.length > 1 && (
        <div className="info-block" style={{ textAlign: 'left' }}>
          <h3>By bet type</h3>
          <table>
            <tbody>
              {byFamily.map((x) => (
                <tr key={x.f.key}>
                  <td>{x.f.label}</td>
                  <td style={{ textAlign: 'right' }}>
                    {Math.round((100 * x.ok) / x.total)}% ({x.ok}/{x.total})
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {misses.length > 0 && (
        <div className="info-block" style={{ textAlign: 'left' }}>
          <h3>Review the misses</h3>
          {misses.map((a, i) => (
            <div key={i} className="miss">
              <div>
                <b>{betLabel(a.q.bet)}</b> {money(a.q.bet.amount)} · rolls {rollTotal(a.q.roll)}
                {a.q.point === null ? ' on the come-out' : ` (point ${a.q.point})`}
              </div>
              <div className="dim">
                Pays <b>{money(a.q.outcome.pays)}</b>, you said {money(a.given)} —{' '}
                {a.q.outcome.explain}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="row">
        <button type="button" className="btn block" onClick={start}>
          Run again
        </button>
        <button type="button" className="btn secondary block" onClick={() => setPhase('setup')}>
          Settings
        </button>
      </div>
    </div>
  )
}
