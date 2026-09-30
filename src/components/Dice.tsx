import type { Face, Roll } from '../lib/dice'

/** Which of the 9 grid cells (row-major, 0–8) carry a pip for each face. */
const PIPS: Record<Face, number[]> = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
}

interface DieProps {
  face: Face
  size?: 'sm' | 'md' | 'lg'
  rolling?: boolean
}

export function Die({ face, size = 'md', rolling }: DieProps) {
  return (
    <div className={`die ${size} ${rolling ? 'rolling' : ''}`} aria-label={`die showing ${face}`}>
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={PIPS[face].includes(i) ? 'pip' : 'blank'} />
      ))}
    </div>
  )
}

interface DiceProps {
  roll: Roll
  size?: 'sm' | 'md' | 'lg'
  rolling?: boolean
}

export function Dice({ roll, size = 'md', rolling }: DiceProps) {
  return (
    <div className="dice">
      <Die face={roll.d1} size={size} rolling={rolling} />
      <Die face={roll.d2} size={size} rolling={rolling} />
    </div>
  )
}
