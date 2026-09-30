import { useState } from 'react'
import type { Face, Roll } from '../lib/dice'
import { WAYS, TOTALS } from '../lib/dice'
import type { Bet, Config } from '../lib/craps'
import {
  betUnit,
  fieldMultiplier,
  hardOdds,
  highProp,
  houseEdge,
  layOdds,
  lowProp,
  maxLayAmount,
  money,
  oddsMultiple,
  payAt,
  placeOdds,
  pointNumbers,
  ratioText,
  resolveBet,
  trueOdds,
} from '../lib/craps'

type Tab = 'line' | 'numbers' | 'props' | 'math' | 'rules'

interface Props {
  cfg: Config
  onConfigChange?: (c: Config) => void
}

const pct = (e: number | null) => (e === null ? '—' : `${(e * 100).toFixed(2)}%`)
const edgeClass = (e: number | null) =>
  e === null ? '' : e < 0.02 ? 'edge-good' : e < 0.05 ? 'edge-ok' : 'edge-bad'

/** Net payout of a bet on a specific roll, for example columns. */
function pays(bet: Bet, roll: Roll, cfg: Config, point: number | null = 8): string {
  const o = resolveBet(bet, roll, point, cfg)
  return o.result === 'push' ? 'push' : money(o.pays)
}

const rollFor = (t: number, hard = false): Roll => {
  if (hard) return { d1: (t / 2) as Face, d2: (t / 2) as Face }
  const d1 = Math.max(1, t - 6) as Face
  return { d1, d2: (t - d1) as Face }
}

function EdgeCell({ bet, cfg }: { bet: Bet; cfg: Config }) {
  const e = houseEdge(bet, cfg)
  return <td className={edgeClass(e)}>{pct(e)}</td>
}

/* ---------------- Line & odds ---------------- */
function LineTab({ cfg }: { cfg: Config }) {
  const crapless = cfg.variant === 'crapless'
  const pts = pointNumbers(cfg.variant)
  const flat = cfg.tableMin
  return (
    <>
      <div className="info-block">
        <h3>Line bets — all pay even money (1:1)</h3>
        <table>
          <tbody>
            <tr>
              <th>Bet</th>
              <th>Come-out wins</th>
              <th>Come-out loses</th>
              <th>Then</th>
            </tr>
            <tr>
              <td>Pass / Come</td>
              <td>{crapless ? '7' : '7, 11'}</td>
              <td>{crapless ? 'never' : '2, 3, 12'}</td>
              <td>Point before 7 wins</td>
            </tr>
            {!crapless && (
              <tr>
                <td>Don&rsquo;t pass / Don&rsquo;t come</td>
                <td>2, 3 (12 pushes)</td>
                <td>7, 11</td>
                <td>7 before point wins</td>
              </tr>
            )}
          </tbody>
        </table>
        {crapless && (
          <p style={{ marginTop: 8 }}>
            Crapless: 2, 3, 11 and 12 are points too, so the pass line can&rsquo;t lose on the
            come-out — but you give up the 11 winner and don&rsquo;t bets aren&rsquo;t offered.
          </p>
        )}
      </div>

      <div className="info-block">
        <h3>Free odds ({cfg.maxOdds}) — true odds, no house edge</h3>
        <table>
          <tbody>
            <tr>
              <th>Point</th>
              <th>Odds pay</th>
              <th>Max on {money(flat)}</th>
              <th>Pays</th>
              {!crapless && <th>Lay odds</th>}
            </tr>
            {pts.map((p) => {
              const unit = betUnit('passOdds', p, cfg)
              const max = Math.floor((flat * oddsMultiple(p, cfg)) / unit) * unit
              return (
                <tr key={p}>
                  <td>
                    <b>{p}</b>
                  </td>
                  <td>{ratioText(trueOdds(p))}</td>
                  <td>{money(max)}</td>
                  <td>{money(payAt(max, trueOdds(p)))}</td>
                  {!crapless && <td>{ratioText(layOdds(p))}</td>}
                </tr>
              )
            })}
          </tbody>
        </table>
        <p style={{ marginTop: 8 }}>
          Take odds on 5/9 in even amounts and on 6/8 in multiples of $5 so they pay whole dollars.
          {!crapless &&
            ` Lay odds in $2s against 4/10, $3s against 5/9 and $6s against 6/8. Under 3-4-5x the
            don't side may lay up to 6× the flat bet on any point.`}
        </p>
      </div>

      {!crapless && (
        <div className="info-block">
          <h3>Laying odds — you bet more to win less</h3>
          <table>
            <tbody>
              <tr>
                <th>Point</th>
                <th>Lay</th>
                <th>Wins</th>
                <th>Max lay on {money(flat)}</th>
              </tr>
              {pts.map((p) => {
                const lo = layOdds(p)
                return (
                  <tr key={p}>
                    <td>
                      <b>{p}</b>
                    </td>
                    <td>{money(lo.den * 10)}</td>
                    <td>{money(lo.num * 10)}</td>
                    <td>{money(maxLayAmount(flat, p, cfg))}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

/* ---------------- Place / Buy / Lay ---------------- */
function NumbersTab({ cfg }: { cfg: Config }) {
  const crapless = cfg.variant === 'crapless'
  const pts = pointNumbers(cfg.variant)
  return (
    <>
      <div className="chart-scroll">
        <table className="pay">
          <thead>
            <tr>
              <th>#</th>
              <th>Place</th>
              <th>Bet in</th>
              <th>Edge</th>
              <th>Buy</th>
              <th>Edge</th>
              {!crapless && (
                <>
                  <th>Lay</th>
                  <th>Edge</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {pts.map((n) => (
              <tr key={n}>
                <td className="rowhead">{n}</td>
                <td>{ratioText(placeOdds(n))}</td>
                <td>${betUnit('place', n, cfg)}s</td>
                <EdgeCell bet={{ kind: 'place', amount: 1, number: n }} cfg={cfg} />
                <td>{ratioText(trueOdds(n))}</td>
                <EdgeCell bet={{ kind: 'buy', amount: 1, number: n }} cfg={cfg} />
                {!crapless && (
                  <>
                    <td>{ratioText(layOdds(n))}</td>
                    <EdgeCell bet={{ kind: 'lay', amount: 1, number: n }} cfg={cfg} />
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="info-block">
        <h3>Place bets</h3>
        <p>
          Bet directly on a number; it wins if the number rolls before a 7. Off on the come-out
          unless you call them working. Place the 6 and 8 in $6s, the 5 and 9 in $5s, the 4 and
          10 in $5s{crapless ? ', the 2 and 12 in $2s, the 3 and 11 in $4s' : ''}.
        </p>
        <table>
          <tbody>
            <tr>
              <th>#</th>
              {[1, 2, 5, 10].map((k) => (
                <th key={k}>{k}× unit</th>
              ))}
            </tr>
            {pts.map((n) => (
              <tr key={n}>
                <td>
                  <b>{n}</b>
                </td>
                {[1, 2, 5, 10].map((k) => {
                  const amt = betUnit('place', n, cfg) * k
                  return (
                    <td key={k}>
                      {money(amt)} → <b>{money(payAt(amt, placeOdds(n)))}</b>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="info-block">
        <h3>Buy bets — true odds for a 5% commission</h3>
        <p>
          Vig is 5% of the bet, minimum $1, rounded down ($20–$39 → $1, $40–$59 → $2).{' '}
          {cfg.vig === 'onWin'
            ? 'This table only charges it when the bet wins, so the vig comes out of the payout.'
            : 'This table charges it up front, so the payout is full true odds.'}
        </p>
        <table>
          <tbody>
            <tr>
              <th>Buy</th>
              <th>Amount</th>
              <th>Dealer pays</th>
            </tr>
            {pts.map((n) => {
              const amt = n === 4 || n === 10 || n === 6 || n === 8 ? 25 : 20
              return (
                <tr key={n}>
                  <td>
                    <b>{n}</b>
                  </td>
                  <td>{money(amt)}</td>
                  <td>
                    <b>{pays({ kind: 'buy', amount: amt, number: n }, rollFor(n), cfg)}</b>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p style={{ marginTop: 8 }}>
          Rule of thumb: <b>buy the 4 and 10, place the 6 and 8.</b> Buying 5/9 is a wash unless
          the vig is only charged on wins.
        </p>
      </div>

      {!crapless && (
        <div className="info-block">
          <h3>Lay bets — betting against a number</h3>
          <p>
            Always working. Wins when a 7 rolls before the number, at the inverse of true odds.
            The 5% vig is on the amount you would win, {cfg.vig === 'onWin' ? 'charged only on a win' : 'charged up front'}.
          </p>
          <table>
            <tbody>
              <tr>
                <th>Lay</th>
                <th>Amount</th>
                <th>Dealer pays on 7</th>
              </tr>
              {pts.map((n) => {
                const base = n === 4 || n === 10 ? 40 : 30
                return (
                  <tr key={n}>
                    <td>
                      <b>{n}</b>
                    </td>
                    <td>{money(base)}</td>
                    <td>
                      <b>{pays({ kind: 'lay', amount: base, number: n }, rollFor(7), cfg)}</b>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

/* ---------------- Props ---------------- */
function PropsTab({ cfg }: { cfg: Config }) {
  const hi = highProp(cfg)
  const lo = lowProp(cfg)
  const propRows: { label: string; bet: Bet; pays: string }[] = [
    { label: 'Any seven', bet: { kind: 'any7', amount: 1 }, pays: '4:1' },
    { label: 'Any craps (2, 3, 12)', bet: { kind: 'anyCraps', amount: 1 }, pays: '7:1' },
    { label: 'Aces (2) / Twelve', bet: { kind: 'two', amount: 1 }, pays: ratioText(hi) },
    { label: 'Ace-deuce (3) / Yo (11)', bet: { kind: 'three', amount: 1 }, pays: ratioText(lo) },
    { label: 'Hop — hard (e.g. 3-3)', bet: { kind: 'hop', amount: 1, hop: [3, 3] }, pays: ratioText(hi) },
    { label: 'Hop — easy (e.g. 2-5)', bet: { kind: 'hop', amount: 1, hop: [2, 5] }, pays: ratioText(lo) },
    { label: 'C & E', bet: { kind: 'ce', amount: 2 }, pays: 'split' },
    { label: 'Horn', bet: { kind: 'horn', amount: 4 }, pays: 'split' },
    { label: 'World / Whirl', bet: { kind: 'world', amount: 5 }, pays: 'split' },
  ]
  return (
    <>
      <div className="info-block">
        <h3>Field — one roll</h3>
        <p>
          Wins on 3, 4, 9, 10, 11 at even money; <b>2 pays {fieldMultiplier(2, cfg)}×</b>,{' '}
          <b>12 pays {fieldMultiplier(12, cfg)}×</b>. Loses on 5, 6, 7, 8. House edge{' '}
          {pct(houseEdge({ kind: 'field', amount: 1 }, cfg))}.
        </p>
      </div>

      <div className="info-block">
        <h3>Hardways — off on the come-out</h3>
        <table>
          <tbody>
            <tr>
              <th>Bet</th>
              <th>Wins on</th>
              <th>Loses on</th>
              <th>Pays</th>
              <th>Edge</th>
            </tr>
            {[4, 6, 8, 10].map((n) => (
              <tr key={n}>
                <td>Hard {n}</td>
                <td>
                  {n / 2}-{n / 2}
                </td>
                <td>7 or easy {n}</td>
                <td>
                  <b>{ratioText(hardOdds(n))}</b>
                </td>
                <EdgeCell bet={{ kind: 'hard', amount: 1, number: n }} cfg={cfg} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="info-block">
        <h3>One-roll props</h3>
        <table>
          <tbody>
            <tr>
              <th>Bet</th>
              <th>Pays</th>
              <th>Edge</th>
            </tr>
            {propRows.map((r) => (
              <tr key={r.label}>
                <td>{r.label}</td>
                <td>
                  <b>{r.pays}</b>
                </td>
                <EdgeCell bet={r.bet} cfg={cfg} />
              </tr>
            ))}
          </tbody>
        </table>
        {cfg.propStyle === 'for1' && (
          <p style={{ marginTop: 8 }}>
            This table pays &ldquo;30 for 1&rdquo; and &ldquo;15 for 1&rdquo;: the payout includes
            your bet, so it&rsquo;s really 29:1 and 14:1.
          </p>
        )}
      </div>

      <div className="info-block">
        <h3>Horn — $1 each on 2, 3, 11, 12 (bet in $4s)</h3>
        <p>Dealers pay the winner minus the three losing parts.</p>
        <table>
          <tbody>
            <tr>
              <th>Horn bet</th>
              <th>2 or 12 hits</th>
              <th>3 or 11 hits</th>
            </tr>
            {[4, 8, 12, 20, 40].map((a) => (
              <tr key={a}>
                <td>{money(a)}</td>
                <td>
                  <b>{pays({ kind: 'horn', amount: a }, rollFor(12), cfg)}</b>
                </td>
                <td>
                  <b>{pays({ kind: 'horn', amount: a }, rollFor(11), cfg)}</b>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="info-block">
        <h3>Horn high — $2 on the high number, $1 on the others (bet in $5s)</h3>
        <table>
          <tbody>
            <tr>
              <th>Bet</th>
              <th>High 12 hits</th>
              <th>High 11 hits</th>
              <th>Other 2/12</th>
              <th>Other 3/11</th>
            </tr>
            {[5, 10, 25].map((a) => (
              <tr key={a}>
                <td>{money(a)}</td>
                <td>
                  <b>{pays({ kind: 'hornHigh', amount: a, number: 12 }, rollFor(12), cfg)}</b>
                </td>
                <td>
                  <b>{pays({ kind: 'hornHigh', amount: a, number: 11 }, rollFor(11), cfg)}</b>
                </td>
                <td>{pays({ kind: 'hornHigh', amount: a, number: 11 }, rollFor(12), cfg)}</td>
                <td>{pays({ kind: 'hornHigh', amount: a, number: 12 }, rollFor(11), cfg)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="info-block">
        <h3>World & C&amp;E</h3>
        <table>
          <tbody>
            <tr>
              <th>World (in $5s)</th>
              <th>2 or 12</th>
              <th>3 or 11</th>
              <th>7</th>
            </tr>
            {[5, 10, 25].map((a) => (
              <tr key={a}>
                <td>{money(a)}</td>
                <td>
                  <b>{pays({ kind: 'world', amount: a }, rollFor(2), cfg)}</b>
                </td>
                <td>
                  <b>{pays({ kind: 'world', amount: a }, rollFor(3), cfg)}</b>
                </td>
                <td>{pays({ kind: 'world', amount: a }, rollFor(7), cfg)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <table>
          <tbody>
            <tr>
              <th>C &amp; E (in $2s)</th>
              <th>Craps hits</th>
              <th>Yo hits</th>
            </tr>
            {[2, 4, 10, 20].map((a) => (
              <tr key={a}>
                <td>{money(a)}</td>
                <td>
                  <b>{pays({ kind: 'ce', amount: a }, rollFor(3), cfg)}</b>
                </td>
                <td>
                  <b>{pays({ kind: 'ce', amount: a }, rollFor(11), cfg)}</b>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="info-block">
        <h3>Big 6 / Big 8</h3>
        <p>
          Even money that a 6 (or 8) rolls before a 7 — the same bet as placing it but paid 1:1
          instead of 7:6. House edge {pct(houseEdge({ kind: 'big', amount: 1, number: 6 }, cfg))}.
          Never make it; place the number instead.
        </p>
      </div>
    </>
  )
}

/* ---------------- Math ---------------- */
function MathTab({ cfg }: { cfg: Config }) {
  const pts = pointNumbers(cfg.variant)
  const placeAmounts = [6, 12, 18, 24, 30, 60, 120]
  return (
    <>
      <div className="info-block">
        <h3>Dealer shortcuts</h3>
        <p>
          <b>7:6 (place 6/8)</b> — bet + one sixth. $30 → 30 + 5 = <b>$35</b>. $60 → <b>$70</b>.
        </p>
        <p>
          <b>7:5 (place 5/9)</b> — bet + two fifths. $25 → 25 + 10 = <b>$35</b>. $50 →{' '}
          <b>$70</b>.
        </p>
        <p>
          <b>9:5 (place 4/10)</b> — double, minus one fifth. $25 → 50 − 5 = <b>$45</b>. $50 →{' '}
          <b>$90</b>.
        </p>
        <p>
          <b>3:2 (odds on 5/9)</b> — bet + half. $40 → <b>$60</b>.
        </p>
        <p>
          <b>6:5 (odds on 6/8)</b> — bet + one fifth. $50 → <b>$60</b>. $25 → <b>$30</b>.
        </p>
        <p>
          <b>Horn</b> — per $4: <b>$27</b> on 2/12, <b>$12</b> on 3/11. Scale it: $20 horn →
          $135 / $60.
        </p>
        <p>
          <b>World</b> — per $5: <b>$26</b> on 2/12, <b>$11</b> on 3/11, push on 7.
        </p>
        <p>
          <b>C&amp;E</b> — per $2: <b>$6</b> on craps, <b>$14</b> on yo.
        </p>
        <p>
          <b>Buy with vig on win</b> — true odds minus $1 per $20 bought: buy $25 on the 4 → 50 −
          1 = <b>$49</b>.
        </p>
      </div>

      <div className="info-block">
        <h3>Proper units</h3>
        <table>
          <tbody>
            <tr>
              <th>Bet</th>
              <th>Make it in</th>
              <th>Why</th>
            </tr>
            <tr>
              <td>Place 6 / 8</td>
              <td>$6s</td>
              <td>7:6 pays whole dollars</td>
            </tr>
            <tr>
              <td>Place 5 / 9 / 4 / 10</td>
              <td>$5s</td>
              <td>7:5 and 9:5</td>
            </tr>
            {cfg.variant === 'crapless' && (
              <>
                <tr>
                  <td>Place 2 / 12</td>
                  <td>$2s</td>
                  <td>11:2</td>
                </tr>
                <tr>
                  <td>Place 3 / 11</td>
                  <td>$4s</td>
                  <td>11:4</td>
                </tr>
              </>
            )}
            <tr>
              <td>Odds on 5 / 9</td>
              <td>even $</td>
              <td>3:2</td>
            </tr>
            <tr>
              <td>Odds on 6 / 8</td>
              <td>$5s</td>
              <td>6:5</td>
            </tr>
            <tr>
              <td>Buy</td>
              <td>$20+ (usually $25)</td>
              <td>$1 vig minimum</td>
            </tr>
            <tr>
              <td>Lay 4/10 · 5/9 · 6/8</td>
              <td>$2s · $3s · $6s</td>
              <td>1:2, 2:3, 5:6</td>
            </tr>
            <tr>
              <td>Horn · Horn high / World · C&amp;E</td>
              <td>$4s · $5s · $2s</td>
              <td>Equal parts</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="info-block">
        <h3>Place-bet pay table</h3>
        <table>
          <tbody>
            <tr>
              <th>Bet</th>
              <th>6 / 8</th>
              <th>5 / 9</th>
              <th>4 / 10</th>
            </tr>
            {placeAmounts.map((a) => (
              <tr key={a}>
                <td>{money(a)}</td>
                <td>
                  <b>{money(payAt(a, placeOdds(6)))}</b>
                  {a % 6 !== 0 && '*'}
                </td>
                <td>
                  <b>{money(payAt(a, placeOdds(5)))}</b>
                  {a % 5 !== 0 && '*'}
                </td>
                <td>
                  <b>{money(payAt(a, placeOdds(4)))}</b>
                  {a % 5 !== 0 && '*'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p style={{ marginTop: 6 }}>* off-unit — the house rounds the payout down.</p>
      </div>

      <div className="info-block">
        <h3>Odds pay table</h3>
        <table>
          <tbody>
            <tr>
              <th>Odds bet</th>
              {pts.map((p) => (
                <th key={p}>{p}</th>
              ))}
            </tr>
            {[10, 20, 30, 50, 100].map((a) => (
              <tr key={a}>
                <td>{money(a)}</td>
                {pts.map((p) => {
                  const u = betUnit('passOdds', p, cfg)
                  return (
                    <td key={p}>
                      <b>{money(payAt(a, trueOdds(p)))}</b>
                      {a % u !== 0 && '*'}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

/* ---------------- Rules ---------------- */
function RulesTab({ cfg }: { cfg: Config }) {
  const crapless = cfg.variant === 'crapless'
  const ranked: { label: string; bet: Bet }[] = [
    { label: 'Free odds (pass / come)', bet: { kind: 'passOdds', amount: 1, number: 6 } },
    { label: 'Pass line / Come', bet: { kind: 'pass', amount: 1 } },
    ...(crapless ? [] : [{ label: "Don't pass / Don't come", bet: { kind: 'dontPass', amount: 1 } as Bet }]),
    { label: 'Place 6 / 8', bet: { kind: 'place', amount: 1, number: 6 } },
    { label: 'Place 5 / 9', bet: { kind: 'place', amount: 1, number: 5 } },
    { label: 'Place 4 / 10', bet: { kind: 'place', amount: 1, number: 4 } },
    ...(crapless
      ? [
          { label: 'Place 3 / 11', bet: { kind: 'place', amount: 1, number: 3 } as Bet },
          { label: 'Place 2 / 12', bet: { kind: 'place', amount: 1, number: 2 } as Bet },
          { label: 'Buy 2 / 12', bet: { kind: 'buy', amount: 1, number: 2 } as Bet },
          { label: 'Buy 3 / 11', bet: { kind: 'buy', amount: 1, number: 3 } as Bet },
        ]
      : []),
    { label: 'Buy 4 / 10', bet: { kind: 'buy', amount: 1, number: 4 } },
    { label: 'Buy 5 / 9', bet: { kind: 'buy', amount: 1, number: 5 } },
    { label: 'Buy 6 / 8', bet: { kind: 'buy', amount: 1, number: 6 } },
    ...(crapless
      ? []
      : [
          { label: 'Lay 4 / 10', bet: { kind: 'lay', amount: 1, number: 4 } as Bet },
          { label: 'Lay 5 / 9', bet: { kind: 'lay', amount: 1, number: 5 } as Bet },
          { label: 'Lay 6 / 8', bet: { kind: 'lay', amount: 1, number: 6 } as Bet },
        ]),
    { label: 'Field', bet: { kind: 'field', amount: 1 } },
    { label: 'Hard 6 / 8', bet: { kind: 'hard', amount: 1, number: 6 } },
    { label: 'Hard 4 / 10', bet: { kind: 'hard', amount: 1, number: 4 } },
    { label: 'Big 6 / 8', bet: { kind: 'big', amount: 1, number: 6 } },
    { label: 'Any craps', bet: { kind: 'anyCraps', amount: 1 } },
    { label: '3 / 11 · easy hop', bet: { kind: 'three', amount: 1 } },
    { label: 'C & E', bet: { kind: 'ce', amount: 2 } },
    { label: 'Horn', bet: { kind: 'horn', amount: 4 } },
    { label: 'World', bet: { kind: 'world', amount: 5 } },
    { label: '2 / 12 · hard hop', bet: { kind: 'two', amount: 1 } },
    { label: 'Any seven', bet: { kind: 'any7', amount: 1 } },
  ]
  const rows = ranked
    .map((r) => ({ ...r, edge: houseEdge(r.bet, cfg) }))
    .sort((a, b) => (a.edge ?? 1) - (b.edge ?? 1))

  return (
    <>
      <div className="info-block">
        <h3>How a hand flows</h3>
        <p>
          <b>Come-out roll</b> (puck OFF): {crapless ? 'a 7 wins' : '7 or 11 wins, 2/3/12 loses'}{' '}
          for the pass line. Any other number becomes the <b>point</b> (puck ON).
        </p>
        <p>
          <b>Point on:</b> the shooter keeps rolling. The point repeating wins the pass line and
          returns to a come-out; a 7 is a <b>seven-out</b> — pass, come, place, buy and hardways
          lose, don&rsquo;t bets and lays win, and the dice pass to the next shooter.
        </p>
        <p>
          <b>Working:</b> place, buy and hardway bets are off on the come-out unless you say
          &ldquo;working&rdquo;. Come odds are off on the come-out too. Lay bets and don&rsquo;t
          bets are always working.
        </p>
      </div>

      <div className="info-block">
        <h3>Dice odds</h3>
        <table>
          <tbody>
            <tr>
              <th>Total</th>
              <th>Ways</th>
              <th>Chance</th>
              <th>Odds vs 7</th>
            </tr>
            {TOTALS.map((t) => (
              <tr key={t}>
                <td>
                  <b>{t}</b>
                </td>
                <td>{WAYS[t]}</td>
                <td>{((WAYS[t] / 36) * 100).toFixed(1)}%</td>
                <td>{t === 7 ? '—' : `${6 / gcd(6, WAYS[t])} to ${WAYS[t] / gcd(6, WAYS[t])}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="info-block">
        <h3>House edge, best to worst ({crapless ? 'crapless' : 'standard'})</h3>
        <table>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label}>
                <td>{r.label}</td>
                <td className={edgeClass(r.edge)} style={{ textAlign: 'right' }}>
                  <b>{pct(r.edge)}</b>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p style={{ marginTop: 8 }}>
          Per bet resolved. Pass line with max {cfg.maxOdds} odds blends down to roughly{' '}
          {cfg.maxOdds === '2x'
            ? '0.61%'
            : cfg.maxOdds === '3-4-5x'
              ? '0.37%'
              : cfg.maxOdds === '5x'
                ? '0.33%'
                : cfg.maxOdds === '10x'
                  ? '0.18%'
                  : cfg.maxOdds === '20x'
                    ? '0.10%'
                    : '0.02%'}{' '}
          overall{crapless ? ' on a standard table' : ''}.
        </p>
      </div>

      <div className="info-block">
        <h3>Stickman calls</h3>
        <p>
          2 aces / snake eyes · 3 ace-deuce · 4 little Joe · 5 fever · 6 easy or hard · 7 out or
          front-line winner · 8 easy or hard · 9 center field / Nina · 10 easy or hard · 11 yo ·
          12 boxcars / midnight.
        </p>
      </div>
    </>
  )
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b)
}

export function SheetsContent({ cfg, onConfigChange }: Props) {
  const [tab, setTab] = useState<Tab>('line')
  return (
    <div>
      {onConfigChange && (
        <div className="seg" style={{ marginBottom: 12 }}>
          <button
            type="button"
            className={cfg.variant === 'standard' ? 'on' : ''}
            onClick={() => onConfigChange({ ...cfg, variant: 'standard' })}
          >
            Standard craps
          </button>
          <button
            type="button"
            className={cfg.variant === 'crapless' ? 'on' : ''}
            onClick={() => onConfigChange({ ...cfg, variant: 'crapless' })}
          >
            Crapless
          </button>
        </div>
      )}
      <div className="tabs">
        {(
          [
            ['line', 'Line'],
            ['numbers', 'Numbers'],
            ['props', 'Props'],
            ['math', 'Math'],
            ['rules', 'Rules'],
          ] as [Tab, string][]
        ).map(([t, label]) => (
          <button key={t} type="button" className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'line' && <LineTab cfg={cfg} />}
      {tab === 'numbers' && <NumbersTab cfg={cfg} />}
      {tab === 'props' && <PropsTab cfg={cfg} />}
      {tab === 'math' && <MathTab cfg={cfg} />}
      {tab === 'rules' && <RulesTab cfg={cfg} />}
      <p className="chart-note">
        {cfg.variant === 'crapless' ? 'Crapless craps' : 'Standard craps'} · {cfg.maxOdds} odds ·
        field {fieldMultiplier(2, cfg)}× on 2, {fieldMultiplier(12, cfg)}× on 12 · vig{' '}
        {cfg.vig === 'onWin' ? 'on win only' : 'up front'} · props{' '}
        {cfg.propStyle === 'to1' ? '30:1 / 15:1' : '30 for 1 / 15 for 1'} · ${cfg.tableMin} min.
        Change these in Settings.
      </p>
    </div>
  )
}
