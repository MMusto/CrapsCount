import type { Config } from '../lib/craps'
import { SheetsContent } from './SheetsContent'

interface Props {
  cfg: Config
  onClose: () => void
}

/** Bottom-sheet payout reference, available mid-drill and mid-game. */
export function CheatSheet({ cfg, onClose }: Props) {
  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="sheet" role="dialog" aria-label="Payout cheat sheets">
        <div className="sheet-head">
          <h2>Payout reference</h2>
          <button type="button" className="btn-back" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="sheet-body">
          <SheetsContent cfg={cfg} />
        </div>
      </div>
    </>
  )
}
