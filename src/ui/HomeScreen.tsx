import { useEffect, useState } from 'react'
import type { Progress } from '../domain/session'
import { dueWords, learningCount } from '../domain/session'
import { describeReview, nextDue } from '../domain/stats'
import type { Gender, Word } from '../domain/types'
import { useKeys } from './useKeys'

export function HomeScreen({ words, progress, gender, onStart, onGames, onGender, onProgress }: {
  words: Word[]
  progress: Progress
  gender: Gender
  onStart: () => void
  onGames: () => void
  onGender: () => void
  onProgress: () => void
}) {
  useKeys({ Enter: onStart })
  // Reviews become due while this screen is open.
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000)
    return () => clearInterval(timer)
  }, [])
  const next = nextDue(words, progress)
  const started = words.filter((w) => progress[w.id])
  const known = started.filter((w) => progress[w.id].status === 'known').length
  const due = dueWords(words, progress, now).length
  return (
    <main className="screen centred">
      <h1>PractiseThai</h1>
      <p className="quiet">
        {started.length === 0
          ? 'Learn Thai words, one at a time, in full sentences.'
          : due > 0
            ? `${due} ${due === 1 ? 'word is' : 'words are'} ready to review.`
            : next !== null && `Next review ${describeReview(next, now)}. You can still practise.`}
      </p>
      <button type="button" className="primary" onClick={onStart}>{started.length === 0 ? 'Start' : 'Practise'}</button>
      <dl className="counts">
        <div><dt>New</dt><dd>{words.length - started.length}</dd></div>
        <div><dt>Learning</dt><dd>{learningCount(words, progress)}</dd></div>
        <div><dt>Known</dt><dd>{known}</dd></div>
      </dl>
      <button type="button" className="secondary" onClick={onGames}>Mini-games</button>
      <button type="button" className="link" onClick={onProgress}>My progress and backup</button>
      <button type="button" className="link" onClick={onGender}>Sentences for a {gender === 'male' ? 'man' : 'woman'} · Change</button>
    </main>
  )
}
