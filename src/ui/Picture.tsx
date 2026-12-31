import { formatClock, partOfDay, type ClockTime } from '../domain/clock'
import type { Picture } from '../domain/games'

export function PictureView({ picture, label }: { picture: Picture; label: string }) {
  if (picture.kind === 'colour') return <span className="swatch" role="img" aria-label={label} style={{ background: picture.hex }} />
  if (picture.kind === 'emoji') return <span className="emoji" role="img" aria-label={label}>{picture.emoji}</span>
  return (
    <span className="clock">
      <ClockFace time={picture.time} />
      <span className="clock-part">{partOfDay(picture.time.hour)}</span>
    </span>
  )
}

function ClockFace({ time }: { time: ClockTime }) {
  const hand = (degrees: number, length: number) => {
    const a = (degrees * Math.PI) / 180
    return { x1: 50, y1: 50, x2: 50 + length * Math.sin(a), y2: 50 - length * Math.cos(a) }
  }
  return (
    <svg viewBox="0 0 100 100" role="img" aria-label={formatClock(time)}>
      <circle cx="50" cy="50" r="47" className="clock-face" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = ((i + 1) * Math.PI) / 6
        return <text key={i} x={50 + 37 * Math.sin(a)} y={50 - 37 * Math.cos(a)} textAnchor="middle" dominantBaseline="central">{i + 1}</text>
      })}
      <line {...hand((time.hour % 12) * 30 + time.minute / 2, 20)} className="hour-hand" />
      <line {...hand(time.minute * 6, 29)} className="minute-hand" />
      <circle cx="50" cy="50" r="3" className="clock-centre" />
    </svg>
  )
}
