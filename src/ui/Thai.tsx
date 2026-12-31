import { useState } from 'react'
import type { Part } from '../domain/sentence'
import type { Helper } from '../domain/types'

/** Paiboon large, Thai smaller underneath: the same everywhere in the app. */
export function Thai({ entry }: { entry: Helper }) {
  return (
    <span className="thai-pair">
      <span className="paiboon">{entry.paiboon}</span>
      <span className="script" lang="th">{entry.thai}</span>
    </span>
  )
}

export function PlayButton({ onPlay }: { onPlay: () => void }) {
  return (
    <button type="button" className="play" onClick={(e) => { e.currentTarget.blur(); onPlay() }} aria-label="Play audio">
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
        <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      Listen
    </button>
  )
}

/** A sentence word by word. Tapping a word shows its meaning. */
export function SentenceView({ parts, target, blank, introduced }: {
  parts: Part[]
  target: string
  blank: boolean
  introduced: Set<string>
}) {
  const [open, setOpen] = useState<number | null>(null)
  return (
    <p className="sentence">
      {parts.map((part, i) => {
        if (part.kind === 'pause') return <span key={i} className="pause" />
        const { entry } = part
        if (entry.id === target)
          return blank
            ? <span key={i} className="blank" role="img" aria-label="missing word" />
            : <span key={i} className="token target"><Thai entry={entry} /></span>
        return (
          <button
            key={i}
            type="button"
            className={introduced.has(entry.id) ? 'token' : 'token unknown'}
            aria-expanded={open === i}
            onClick={(e) => { e.currentTarget.blur(); setOpen(open === i ? null : i) }}
          >
            <Thai entry={entry} />
            {open === i && <span className="meaning" role="status">{entry.english}</span>}
          </button>
        )
      })}
    </p>
  )
}
