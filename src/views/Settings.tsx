import type { Config } from '../lib/craps'
import { ODDS_LIMITS, TABLE_MINS } from '../lib/craps'
import type { Stats } from '../lib/storage'
import { FAMILIES } from '../lib/drill'

interface Props {
  cfg: Config
  onChange: (c: Config) => void
  stats: Stats
  onResetStats: () => void
}

function Seg<T extends string | number | boolean>({
  value,
  options,
  onChange,
}: {
  value: T
  options: { v: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button
          key={String(o.v)}
          type="button"
          className={value === o.v ? 'on' : ''}
          onClick={() => onChange(o.v)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Settings({ cfg, onChange, stats, onResetStats }: Props) {
  const set = <K extends keyof Config>(k: K, v: Config[K]) => onChange({ ...cfg, [k]: v })
  const acc = stats.answered ? Math.round((100 * stats.correct) / stats.answered) : null

  return (
    <div>
      <div className="field">
        <label>Game</label>
        <Seg
          value={cfg.variant}
          options={[
            { v: 'standard', label: 'Standard craps' },
            { v: 'crapless', label: 'Crapless' },
          ]}
          onChange={(v) => set('variant', v)}
        />
        <p className="field-hint">
          Crapless: 2, 3, 11 and 12 are points, the pass line can&rsquo;t lose on the come-out,
          and there are no don&rsquo;t bets.
        </p>
      </div>

      <div className="field">
        <label>Max free odds</label>
        <Seg
          value={cfg.maxOdds}
          options={ODDS_LIMITS.map((o) => ({ v: o, label: o }))}
          onChange={(v) => set('maxOdds', v)}
        />
      </div>

      <div className="field">
        <label>Table minimum</label>
        <Seg
          value={cfg.tableMin}
          options={TABLE_MINS.map((m) => ({ v: m, label: `$${m}` }))}
          onChange={(v) => set('tableMin', v)}
        />
      </div>

      <div className="field">
        <label>Field pays triple on</label>
        <Seg
          value={cfg.fieldTriple}
          options={[
            { v: '12', label: '12 (2 pays double)' },
            { v: '2', label: '2 (12 pays double)' },
            { v: 'none', label: 'Neither — both double' },
          ]}
          onChange={(v) => set('fieldTriple', v)}
        />
      </div>

      <div className="field">
        <label>Buy / lay commission</label>
        <Seg
          value={cfg.vig}
          options={[
            { v: 'onWin', label: 'Only when the bet wins' },
            { v: 'upfront', label: 'Paid up front' },
          ]}
          onChange={(v) => set('vig', v)}
        />
        <p className="field-hint">
          When the vig is collected on wins only, the dealer pays true odds minus the commission.
        </p>
      </div>

      <div className="field">
        <label>2 / 12 and 3 / 11 payouts</label>
        <Seg
          value={cfg.propStyle}
          options={[
            { v: 'to1', label: '30:1 and 15:1' },
            { v: 'for1', label: '30 for 1 / 15 for 1' },
          ]}
          onChange={(v) => set('propStyle', v)}
        />
        <p className="field-hint">
          &ldquo;For one&rdquo; layouts keep your bet, so they really pay 29:1 and 14:1. Hop bets
          follow the same rule.
        </p>
      </div>

      <div className="field">
        <label>Place, buy & hardways on the come-out</label>
        <Seg
          value={cfg.workingComeOut}
          options={[
            { v: false, label: 'Off (standard)' },
            { v: true, label: 'Working' },
          ]}
          onChange={(v) => set('workingComeOut', v)}
        />
      </div>

      <div className="info-block">
        <h3>Lifetime drill stats</h3>
        {acc === null ? (
          <p>No answers recorded yet — run a payout drill.</p>
        ) : (
          <>
            <p>
              <b style={{ color: 'var(--text)' }}>{acc}%</b> over {stats.answered} answers · best
              streak {stats.bestStreak}
            </p>
            <table>
              <tbody>
                {FAMILIES.filter((f) => stats.families[f.key]).map((f) => {
                  const s = stats.families[f.key]!
                  return (
                    <tr key={f.key}>
                      <td>{f.label}</td>
                      <td style={{ textAlign: 'right' }}>
                        {Math.round((100 * s.correct) / s.total)}% ({s.correct}/{s.total})
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <button
              type="button"
              className="btn secondary block"
              style={{ marginTop: 12 }}
              onClick={onResetStats}
            >
              Reset stats
            </button>
          </>
        )}
      </div>
    </div>
  )
}
