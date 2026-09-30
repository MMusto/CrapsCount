/** The dealer's ON/OFF puck. */
export function StatePuck({ point }: { point: number | null }) {
  return point === null ? (
    <span className="puck off">OFF</span>
  ) : (
    <span className="puck on">
      ON <b>{point}</b>
    </span>
  )
}
