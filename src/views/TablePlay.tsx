import { useRef, useState } from 'react'
import { CheatSheet } from '../components/CheatSheet'
import { Dice } from '../components/Dice'
import { NumPad } from '../components/NumPad'
import type { Bet, BetKind, Config, Outcome } from '../lib/craps'
import {
  betLabel,
  betUnit,
  isPointNumber,
  layOdds,
  maxLayAmount,
  money,
  oddsMultiple,
  payAt,
  pointNumbers,
  resolveBet,
  vigFor,
} from '../lib/craps'
import type { Roll } from '../lib/dice'
import { randomRoll, rollCall, rollTotal } from '../lib/dice'
import { StatePuck } from '../components/Puck'

interface TBet extends Bet {
  id: number
}

interface Ev {
  bet: TBet
  outcome: Outcome
}

interface Option {
  kind: BetKind
  number?: number
  label: string
  chips: number[]
  /** Max total amount allowed on this option (odds). */
  max?: number
  /** Cannot be added right now. */
  disabled?: string
  /** Cannot be taken down (contract bet). */
  locked?: boolean
}

interface Props {
  cfg: Config
}

const START_RAIL = 1000
const PROP_KINDS: { kind: BetKind; label: string }[] = [
  { kind: 'any7', label: 'Any 7' },
  { kind: 'anyCraps', label: 'Any craps' },
  { kind: 'ce', label: 'C & E' },
  { kind: 'horn', label: 'Horn' },
  { kind: 'world', label: 'World' },
  { kind: 'two', label: '2' },
  { kind: 'three', label: '3' },
  { kind: 'eleven', label: '11' },
  { kind: 'twelve', label: '12' },
]

const sameSpot = (a: Bet, b: Bet) =>
  a.kind === b.kind && a.number === b.number && a.hop?.join() === b.hop?.join()

export function TablePlay({ cfg }: Props) {
  const crapless = cfg.variant === 'crapless'
  const pts = pointNumbers(cfg.variant)

  const [bets, setBets] = useState<TBet[]>([])
  const [point, setPoint] = useState<number | null>(null)
  const [rail, setRail] = useState(START_RAIL)
  const [roll, setRoll] = useState<Roll | null>(null)
  const [rolling, setRolling] = useState(false)
  const [events, setEvents] = useState<Ev[] | null>(null)
  const [lastDelta, setLastDelta] = useState(0)
  const [history, setHistory] = useState<number[]>([])
  const [spot, setSpot] = useState<string | null>(null)
  const [quizOn, setQuizOn] = useState(true)
  const [pending, setPending] = useState<{ roll: Roll; evs: Ev[]; winners: Ev[] } | null>(null)
  const [quiz, setQuiz] = useState<{
    idx: number
    input: string
    answered: { ok: boolean; given: number } | null
  } | null>(null)
  const [stats, setStats] = useState({ correct: 0, total: 0 })
  const [showSheet, setShowSheet] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const nextId = useRef(1)

  const onTable = bets.reduce((s, b) => s + b.amount, 0)
  const find = (kind: BetKind, number?: number) =>
    bets.find((b) => b.kind === kind && b.number === number)

  function showToast(msg: string) {
    setToast(msg)
    window.setTimeout(() => setToast(null), 2200)
  }

  /* ---------------- betting ---------------- */
  function addBet(kind: BetKind, amount: number, number?: number) {
    let vig = 0
    if (cfg.vig === 'upfront' && (kind === 'buy' || kind === 'lay')) {
      vig = kind === 'buy' ? vigFor(amount) : vigFor(payAt(amount, layOdds(number ?? 4)))
      showToast(`${money(vig)} vig collected up front`)
    }
    setRail((r) => r - amount - vig)
    setBets((bs) => {
      const probe: Bet = { kind, amount, number }
      const existing = bs.find((b) => sameSpot(b, probe))
      if (existing) return bs.map((b) => (b === existing ? { ...b, amount: b.amount + amount } : b))
      return [...bs, { ...probe, id: nextId.current++ }]
    })
  }

  function takeDown(kind: BetKind, number?: number) {
    const b = find(kind, number)
    if (!b) return
    setRail((r) => r + b.amount)
    setBets((bs) => bs.filter((x) => x !== b))
  }

  function chipsFor(kind: BetKind, number?: number): number[] {
    const min = cfg.tableMin
    const n = number ?? 0
    switch (kind) {
      case 'pass':
      case 'dontPass':
      case 'come':
      case 'dontCome':
      case 'field':
        return [min, 2 * min, 5 * min, 10 * min]
      case 'place': {
        const u = betUnit('place', n, cfg)
        const base = Math.ceil(min / u) * u
        return [base, 2 * base, 3 * base, 5 * base, 10 * base]
      }
      case 'buy': {
        const base = n === 5 || n === 9 || n === 2 || n === 12 || n === 3 || n === 11 ? 20 : 25
        return [base, 2 * base, 4 * base, 10 * base]
      }
      case 'lay': {
        const base = n === 4 || n === 10 ? 40 : 30
        return [base, 2 * base, 3 * base, 5 * base]
      }
      case 'ce':
        return [2, 4, 10, 20]
      case 'horn':
        return [4, 8, 12, 20, 40]
      case 'hornHigh':
      case 'world':
        return [5, 10, 25, 50]
      default:
        return [1, 2, 5, 10, 25]
    }
  }

  function oddsChips(kind: BetKind, number: number, max: number): number[] {
    const u = betUnit(kind, number, cfg)
    const cands = [1, 2, 3, 5, 10, 20, 50].map((k) => k * u).filter((a) => a <= max)
    const top = Math.floor(max / u) * u
    if (top > 0 && !cands.includes(top)) cands.push(top)
    return cands.sort((a, b) => a - b).slice(-5)
  }

  function optionsFor(s: string): { title: string; options: Option[] } {
    const pointOn = point !== null
    if (s === 'pass') {
      const flat = find('pass')
      const odds = find('passOdds', point ?? undefined)
      const options: Option[] = [
        {
          kind: 'pass',
          label: 'Pass line',
          chips: chipsFor('pass'),
          disabled: pointOn ? 'Only on the come-out' : undefined,
          locked: pointOn,
        },
      ]
      if (pointOn && flat) {
        const max = flat.amount * oddsMultiple(point!, cfg)
        options.push({
          kind: 'passOdds',
          number: point!,
          label: `Odds on the ${point} (max ${money(max)})`,
          chips: oddsChips('passOdds', point!, max - (odds?.amount ?? 0)),
          max,
        })
      }
      return { title: 'Pass line', options }
    }
    if (s === 'dontPass') {
      const flat = find('dontPass')
      const options: Option[] = [
        {
          kind: 'dontPass',
          label: "Don't pass",
          chips: chipsFor('dontPass'),
          disabled: pointOn ? 'Only on the come-out' : undefined,
        },
      ]
      if (pointOn && flat) {
        const max = maxLayAmount(flat.amount, point!, cfg)
        const odds = find('dontPassOdds', point!)
        options.push({
          kind: 'dontPassOdds',
          number: point!,
          label: `Lay odds vs the ${point} (max ${money(max)})`,
          chips: oddsChips('dontPassOdds', point!, max - (odds?.amount ?? 0)),
          max,
        })
      }
      return { title: "Don't pass", options }
    }
    if (s === 'come')
      return {
        title: 'Come',
        options: [
          {
            kind: 'come',
            label: 'Come',
            chips: chipsFor('come'),
            disabled: pointOn ? undefined : 'Only when a point is on',
            locked: true,
          },
        ],
      }
    if (s === 'dontCome')
      return {
        title: "Don't come",
        options: [
          {
            kind: 'dontCome',
            label: "Don't come",
            chips: chipsFor('dontCome'),
            disabled: pointOn ? undefined : 'Only when a point is on',
          },
        ],
      }
    if (s === 'field')
      return { title: 'Field', options: [{ kind: 'field', label: 'Field', chips: chipsFor('field') }] }
    if (s.startsWith('num-')) {
      const n = parseInt(s.slice(4), 10)
      const options: Option[] = [
        { kind: 'place', number: n, label: `Place ${n}`, chips: chipsFor('place', n) },
        { kind: 'buy', number: n, label: `Buy ${n}`, chips: chipsFor('buy', n) },
      ]
      if (!crapless) options.push({ kind: 'lay', number: n, label: `Lay ${n}`, chips: chipsFor('lay', n) })
      const come = find('come', n)
      if (come) {
        const max = come.amount * oddsMultiple(n, cfg)
        const odds = find('comeOdds', n)
        options.push({
          kind: 'comeOdds',
          number: n,
          label: `Come odds on ${n} (max ${money(max)})`,
          chips: oddsChips('comeOdds', n, max - (odds?.amount ?? 0)),
          max,
        })
      }
      const dc = find('dontCome', n)
      if (dc) {
        const max = maxLayAmount(dc.amount, n, cfg)
        const odds = find('dontComeOdds', n)
        options.push({
          kind: 'dontComeOdds',
          number: n,
          label: `Lay odds vs ${n} (max ${money(max)})`,
          chips: oddsChips('dontComeOdds', n, max - (odds?.amount ?? 0)),
          max,
        })
      }
      return { title: `The ${n}`, options }
    }
    if (s.startsWith('hard-')) {
      const n = parseInt(s.slice(5), 10)
      return { title: `Hard ${n}`, options: [{ kind: 'hard', number: n, label: `Hard ${n}`, chips: chipsFor('hard') }] }
    }
    if (s === 'hornHigh')
      return {
        title: 'Horn high',
        options: [2, 3, 11, 12].map((n) => ({
          kind: 'hornHigh' as BetKind,
          number: n,
          label: `Horn high ${n}`,
          chips: chipsFor('hornHigh'),
        })),
      }
    const p = PROP_KINDS.find((x) => `prop-${x.kind}` === s)
    if (p) return { title: p.label, options: [{ kind: p.kind, label: p.label, chips: chipsFor(p.kind) }] }
    return { title: '', options: [] }
  }

  /* ---------------- rolling ---------------- */
  function doRoll() {
    if (rolling || quiz) return
    setEvents(null)
    setRolling(true)
    const final = randomRoll()
    // Tumble the faces, but finish on one timeout so throttled timers can't stall the roll.
    const iv = window.setInterval(() => setRoll(randomRoll()), 80)
    window.setTimeout(() => {
      window.clearInterval(iv)
      setRoll(final)
      setRolling(false)
      const evs = bets.map((bet) => ({ bet, outcome: resolveBet(bet, final, point, cfg) }))
      const winners = evs.filter((e) => e.outcome.result === 'win')
      if (quizOn && winners.length > 0) {
        setPending({ roll: final, evs, winners })
        setQuiz({ idx: 0, input: '', answered: null })
      } else {
        apply(final, evs)
      }
    }, 650)
  }

  function apply(r: Roll, evs: Ev[]) {
    const t = rollTotal(r)
    let delta = 0
    let net = 0
    const next: TBet[] = []
    for (const { bet, outcome } of evs) {
      switch (outcome.result) {
        case 'win':
          delta += outcome.pays
          net += outcome.pays
          if (outcome.comesDown) delta += bet.amount
          else next.push(bet)
          break
        case 'lose':
          net -= bet.amount
          break
        case 'push':
          if (outcome.comesDown) delta += bet.amount
          else next.push(bet)
          break
        case 'none':
          if (
            (bet.kind === 'come' || bet.kind === 'dontCome') &&
            bet.number === undefined &&
            isPointNumber(t, cfg.variant)
          )
            next.push({ ...bet, number: t })
          else next.push(bet)
      }
    }
    // A travelling come bet may land on a number that already has one.
    const merged: TBet[] = []
    for (const b of next) {
      const m = merged.find((x) => sameSpot(x, b))
      if (m) m.amount += b.amount
      else merged.push({ ...b })
    }
    let np = point
    if (point === null) {
      if (isPointNumber(t, cfg.variant)) np = t
    } else if (t === point || t === 7) np = null

    setBets(merged)
    setPoint(np)
    setRail((x) => x + delta)
    setLastDelta(net)
    setEvents(evs)
    setHistory((h) => [t, ...h].slice(0, 14))
  }

  /* ---------------- quiz ---------------- */
  const quizEv = pending && quiz ? pending.winners[quiz.idx] : null

  function submitQuiz(given: number) {
    if (!quiz || !quizEv || quiz.answered) return
    const ok = given === quizEv.outcome.pays
    setStats((s) => ({ correct: s.correct + (ok ? 1 : 0), total: s.total + 1 }))
    setQuiz({ ...quiz, answered: { ok, given } })
  }

  function nextQuiz() {
    if (!quiz || !pending) return
    if (quiz.idx + 1 < pending.winners.length) setQuiz({ idx: quiz.idx + 1, input: '', answered: null })
    else {
      apply(pending.roll, pending.evs)
      setPending(null)
      setQuiz(null)
    }
  }

  function resetTable() {
    setBets([])
    setPoint(null)
    setRail(START_RAIL)
    setEvents(null)
    setRoll(null)
    setHistory([])
    showToast('Table reset')
  }

  /* ---------------- render helpers ---------------- */
  const tag = (prefix: string, kind: BetKind, number?: number, oddsKind?: BetKind) => {
    const b = find(kind, number)
    if (!b) return null
    const odds = oddsKind ? find(oddsKind, number) : undefined
    return (
      <span className={`bchip ${kind}`} key={kind + number}>
        {prefix} {money(b.amount)}
        {odds && ` +${money(odds.amount)}`}
      </span>
    )
  }

  const accuracy = stats.total ? Math.round((100 * stats.correct) / stats.total) : null
  const sheet = spot ? optionsFor(spot) : null
  const shownEvents = events?.filter((e) => e.outcome.result !== 'none' || e.outcome.explain !== 'No action') ?? []

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
      <div className="playbar">
        <span className="pill">
          💰 <b>{money(rail)}</b>
        </span>
        <span className="pill">
          On table <b>{money(onTable)}</b>
        </span>
        {accuracy !== null && (
          <span className="pill">
            Payouts <b>{accuracy}%</b> ({stats.correct}/{stats.total})
          </span>
        )}
        <span className="pill">
          <button type="button" className="pill-btn" onClick={resetTable}>
            Reset
          </button>
        </span>
      </div>

      <div className="board">
        <div className="board-status">
          <StatePuck point={point} />
          <div className="board-dice">
            {roll ? (
              <>
                <Dice roll={roll} size="sm" rolling={rolling} />
                {!rolling && (
                  <span className="call">
                    {rollCall(roll)} · <b>{rollTotal(roll)}</b>
                  </span>
                )}
              </>
            ) : (
              <span className="call">Place your bets, then roll</span>
            )}
          </div>
          {history.length > 0 && <div className="history">{history.join(' · ')}</div>}
        </div>

        <div className={`num-row ${crapless ? 'crapless' : ''}`}>
          {pts.map((n) => (
            <button key={n} type="button" className="numbox" onClick={() => setSpot(`num-${n}`)}>
              <div className={`n ${point === n ? 'pt' : ''}`}>{n}</div>
              <div className="bchips">
                {tag('P', 'place', n)}
                {tag('B', 'buy', n)}
                {tag('L', 'lay', n)}
                {tag('C', 'come', n, 'comeOdds')}
                {tag('DC', 'dontCome', n, 'dontComeOdds')}
              </div>
            </button>
          ))}
        </div>

        <div className="mid-row">
          <button type="button" className="box" onClick={() => setSpot('come')}>
            <div className="t">COME</div>
            <div className="bchips">{tag('', 'come')}</div>
          </button>
          <button type="button" className="box field" onClick={() => setSpot('field')}>
            <div className="t">FIELD</div>
            <div className="sub">
              2 · 3 · 4 · 9 · 10 · 11 · 12
            </div>
            <div className="bchips">{tag('', 'field')}</div>
          </button>
          {!crapless && (
            <button type="button" className="box" onClick={() => setSpot('dontCome')}>
              <div className="t">DON&rsquo;T COME</div>
              <div className="bchips">{tag('', 'dontCome')}</div>
            </button>
          )}
        </div>

        <div className="line-row">
          <button type="button" className="box pass" onClick={() => setSpot('pass')}>
            <div className="t">PASS LINE</div>
            <div className="bchips">
              {tag('', 'pass')}
              {point !== null && tag('odds', 'passOdds', point)}
            </div>
          </button>
          {!crapless && (
            <button type="button" className="box" onClick={() => setSpot('dontPass')}>
              <div className="t">DON&rsquo;T PASS</div>
              <div className="bchips">
                {tag('', 'dontPass')}
                {point !== null && tag('lay', 'dontPassOdds', point)}
              </div>
            </button>
          )}
        </div>

        <div className="prop-row">
          {[4, 6, 8, 10].map((n) => (
            <button key={n} type="button" className="pbox" onClick={() => setSpot(`hard-${n}`)}>
              <div className="t">Hard {n}</div>
              <div className="bchips">{tag('', 'hard', n)}</div>
            </button>
          ))}
        </div>
        <div className="prop-row">
          {PROP_KINDS.map((p) => (
            <button key={p.kind} type="button" className="pbox" onClick={() => setSpot(`prop-${p.kind}`)}>
              <div className="t">{p.label}</div>
              <div className="bchips">{tag('', p.kind)}</div>
            </button>
          ))}
          <button type="button" className="pbox" onClick={() => setSpot('hornHigh')}>
            <div className="t">Horn high</div>
            <div className="bchips">
              {[2, 3, 11, 12].map((n) => tag(`hi ${n}`, 'hornHigh', n))}
            </div>
          </button>
        </div>
      </div>

      {events && (
        <div className="roll-summary">
          <div className={`headline ${lastDelta > 0 ? 'win' : lastDelta < 0 ? 'lose' : 'push'}`}>
            {lastDelta > 0
              ? `+${money(lastDelta)} paid`
              : lastDelta < 0
                ? `${money(lastDelta)} lost`
                : 'No money changed hands'}
          </div>
          {shownEvents.length === 0 ? (
            <div className="ev dim">No action on that roll</div>
          ) : (
            shownEvents.map((e) => (
              <div key={e.bet.id} className={`ev ${e.outcome.result}`}>
                <span className="who">
                  {betLabel(e.bet)} {money(e.bet.amount)}
                </span>
                <span className="what">
                  {e.outcome.result === 'win'
                    ? `pays ${money(e.outcome.pays)}`
                    : e.outcome.result === 'lose'
                      ? 'loses'
                      : e.outcome.result === 'push'
                        ? 'push'
                        : e.outcome.explain}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      <div className="roll-bar">
        <div className="seg" style={{ flex: 1 }}>
          <button type="button" className={quizOn ? 'on' : ''} onClick={() => setQuizOn(true)}>
            Quiz payouts
          </button>
          <button type="button" className={!quizOn ? 'on' : ''} onClick={() => setQuizOn(false)}>
            Auto-pay
          </button>
        </div>
        <button type="button" className="btn roll" disabled={rolling || !!quiz} onClick={doRoll}>
          🎲 Roll
        </button>
      </div>

      {/* bet sheet */}
      {sheet && (
        <>
          <div className="sheet-backdrop" onClick={() => setSpot(null)} />
          <div className="sheet" role="dialog" aria-label={sheet.title}>
            <div className="sheet-head">
              <h2>{sheet.title}</h2>
              <button type="button" className="btn-back" onClick={() => setSpot(null)}>
                Done
              </button>
            </div>
            <div className="sheet-body">
              {sheet.options.map((o) => {
                const cur = find(o.kind, o.number)
                const curAmt = cur?.amount ?? 0
                return (
                  <div key={o.kind + (o.number ?? '')} className="bet-opt">
                    <div className="bet-opt-head">
                      <span className="name">{o.label}</span>
                      <span className="cur">{cur ? money(cur.amount) : '—'}</span>
                    </div>
                    {o.disabled && !cur ? (
                      <div className="field-hint">{o.disabled}</div>
                    ) : (
                      <div className="chips-row">
                        {o.chips.map((c) => {
                          const over = o.max !== undefined && curAmt + c > o.max
                          const blocked = !!o.disabled || over || c > rail
                          return (
                            <button
                              key={c}
                              type="button"
                              className={`chip ${chipClass(c)}`}
                              disabled={blocked}
                              onClick={() => addBet(o.kind, c, o.number)}
                            >
                              +{c}
                            </button>
                          )
                        })}
                        {cur && !o.locked && (
                          <button
                            type="button"
                            className="chip down"
                            onClick={() => takeDown(o.kind, o.number)}
                          >
                            Down
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
              <p className="chart-note">
                Chips are sized to the proper units so every win pays whole dollars.
                {cfg.workingComeOut ? '' : ' Place, buy and hardway bets are off on the come-out.'}
              </p>
            </div>
          </div>
        </>
      )}

      {/* payout quiz */}
      {quiz && quizEv && pending && (
        <div className="quiz-overlay">
          <div className="quiz-box">
            <div className="sub">
              Winner {quiz.idx + 1} of {pending.winners.length} · {rollCall(pending.roll)}
            </div>
            <div className="q-bet" style={{ margin: '6px 0 4px' }}>
              <div className="q-kind">{betLabel(quizEv.bet)}</div>
              <div className="q-amt">{money(quizEv.bet.amount)}</div>
            </div>
            <div className="q-call" style={{ marginBottom: 10 }}>
              <Dice roll={pending.roll} size="sm" />
            </div>
            {!quiz.answered ? (
              <>
                <h2>Dealer pays?</h2>
                <NumPad
                  value={quiz.input}
                  onChange={(v) => setQuiz({ ...quiz, input: v })}
                  onSubmit={submitQuiz}
                />
              </>
            ) : (
              <>
                <div className="quiz-result">
                  <div className={`big ${quiz.answered.ok ? 'good' : 'bad'}`}>
                    {quiz.answered.ok ? '✓ Correct!' : '✗ Not quite'}
                  </div>
                  <div className="detail">
                    Dealer pays <b>{money(quizEv.outcome.pays)}</b>
                    {!quiz.answered.ok && <> (you said {money(quiz.answered.given)})</>}
                    <br />
                    {quizEv.outcome.explain}
                  </div>
                </div>
                <button type="button" className="btn block" onClick={nextQuiz}>
                  {quiz.idx + 1 < pending.winners.length ? 'Next winner' : 'Continue'}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <button type="button" className="fab" onClick={() => setShowSheet(true)}>
        📖 Sheets
      </button>
      {showSheet && <CheatSheet cfg={cfg} onClose={() => setShowSheet(false)} />}
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}

function chipClass(amount: number): string {
  if (amount >= 500) return 'c500'
  if (amount >= 100) return 'c100'
  if (amount >= 25) return 'c25'
  if (amount >= 10) return 'c10'
  if (amount >= 5) return 'c5'
  return 'c1'
}
