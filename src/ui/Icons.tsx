import type { ReactNode } from 'react'
import type { GameId } from '../domain/games'

const dots = (columns: number[], rows: number[]) => rows.flatMap((y) => columns.map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.7" fill="currentColor" stroke="none" />))

const drawings: Record<GameId, ReactNode> = {
  colours: (
    <>
      <path d="M24 7C14 7 6 14.5 6 24s8 17 17 17c3 0 4-2 3.5-4-.8-3 1-5 4-5H36c4 0 6-3 6-8C42 14 34 7 24 7z" />
      {[[15, 22], [21, 14.5], [30, 14.5], [35, 22]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.5" fill="currentColor" stroke="none" />)}
    </>
  ),
  food: (
    <>
      <path d="M6 23h36c0 9-6 16-13 17H19C12 39 6 32 6 23z" />
      <path d="M17 16c-3-3 2-5 0-9M25 16c-3-3 2-5 0-9M33 16c-3-3 2-5 0-9" />
    </>
  ),
  time: (
    <>
      <circle cx="24" cy="24" r="17" />
      <path d="M24 14v10l7 5" />
    </>
  ),
  days: (
    <>
      <circle cx="24" cy="24" r="8" />
      <path d="M24 5v5M24 38v5M5 24h5M38 24h5M10.6 10.6l3.5 3.5M33.9 33.9l3.5 3.5M10.6 37.4l3.5-3.5M33.9 14.1l3.5-3.5" />
    </>
  ),
  months: (
    <>
      <rect x="7" y="10" width="34" height="31" rx="4" />
      <path d="M7 19h34M16 6v8M32 6v8" />
      {dots([14, 20.7, 27.3, 34], [25, 30, 35])}
    </>
  ),
}

export function GameIcon({ game }: { game: GameId }) {
  return (
    <svg className="game-icon" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      {drawings[game]}
    </svg>
  )
}

/** Today's new words. The numbers are written inside, so the colour is never the only sign. */
export function Ring({ value, max }: { value: number; max: number }) {
  const length = 2 * Math.PI * 52
  const part = max === 0 ? 0 : Math.min(1, value / max)
  return (
    <div className="ring">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="52" className="ring-track" />
        {part > 0 && <circle cx="60" cy="60" r="52" className="ring-value" strokeDasharray={`${part * length} ${length}`} transform="rotate(-90 60 60)" />}
      </svg>
      <p><b>{value}<small> of {max}</small></b><span>new words today</span></p>
    </div>
  )
}

/** A short burst at the end of a session. Still when the system asks for reduced motion. */
export function Celebration() {
  return (
    <svg className="celebration" viewBox="0 0 120 120" aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => (
        <g key={i} transform={`rotate(${i * 45} 60 60)`}><circle className="spark" cx="60" cy="12" r="4" /></g>
      ))}
      <g className="badge">
        <circle cx="60" cy="60" r="32" />
        <path d="M46 61l10 10 19-21" />
      </g>
    </svg>
  )
}
