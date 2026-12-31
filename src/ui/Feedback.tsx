import { useEffect, useRef } from 'react'
import type { Tint } from '../domain/games'
import type { Helper } from '../domain/types'

type Answer = Helper & { tint?: Tint }

/** The result, just below the answers. Its place is kept before the answer, so nothing moves. */
export function Feedback({ answer, picked }: { answer: Answer; picked: Answer | null }) {
  const box = useRef<HTMLDivElement>(null)
  // On a small screen it could be under the Next button.
  useEffect(() => { if (picked) box.current?.scrollIntoView({ block: 'nearest' }) }, [picked])
  const day = answer.tint && ` (${answer.tint.name} day)`
  return (
    <div className="feedback" aria-live="polite" ref={box}>
      {picked && (picked.id === answer.id
        ? <p className="good"><b>Correct.</b> <span className="pb">{answer.paiboon}</span>: {answer.english}{day}</p>
        : <>
            <p className="bad"><b>Not quite.</b> The answer is <span className="pb">{answer.paiboon}</span>: {answer.english}{day}</p>
            <p>You picked <span className="pb">{picked.paiboon}</span>: {picked.english}</p>
          </>)}
    </div>
  )
}
