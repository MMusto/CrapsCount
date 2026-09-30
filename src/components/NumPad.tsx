import { useEffect } from 'react'

interface Props {
  value: string
  onChange: (v: string) => void
  onSubmit: (amount: number) => void
  /** Listen for physical keyboard digits / Backspace / Enter. */
  hotkeys?: boolean
}

const KEYS = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '00', '0', '⌫']

/** Dollar entry pad for "what does the dealer pay?" */
export function NumPad({ value, onChange, onSubmit, hotkeys = true }: Props) {
  const press = (k: string) => {
    if (k === '⌫') onChange(value.slice(0, -1))
    else if (value.length < 6) onChange((value + k).replace(/^0+(?=\d)/, ''))
  }
  const amount = parseInt(value || '0', 10)

  useEffect(() => {
    if (!hotkeys) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') press(e.key)
      else if (e.key === 'Backspace') press('⌫')
      else if (e.key === 'Enter') onSubmit(amount)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="numpad">
      <div className="numpad-display">
        <span className="cur">$</span>
        {value || <span className="placeholder">0</span>}
      </div>
      <div className="numpad-keys">
        {KEYS.map((k) => (
          <button key={k} type="button" className={k === '⌫' ? 'del' : ''} onClick={() => press(k)}>
            {k}
          </button>
        ))}
      </div>
      <div className="numpad-actions">
        <button type="button" className="btn secondary" onClick={() => onSubmit(0)}>
          No pay
        </button>
        <button type="button" className="btn" onClick={() => onSubmit(amount)}>
          Pay ${amount.toLocaleString('en-US')}
        </button>
      </div>
    </div>
  )
}
