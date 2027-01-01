import { useEffect, useState } from 'react'
import { chosenLevel, lessonsOfLevel, levelsOf, type Daily, type Outlook } from '../domain/practice'
import type { Mode, Progress } from '../domain/session'
import { countStatus, describeReview, nextDue } from '../domain/stats'
import type { Gender, Lesson, Word } from '../domain/types'
import { Ring } from './Icons'
import { useKeys } from './useKeys'

interface Props {
  /** The chosen words. */
  words: Word[]
  lessons: Lesson[]
  chosen: string[] | undefined
  progress: Progress
  gender: Gender
  outlookAt: (now: number) => { here: Outlook; elsewhere: number }
  dailyAt: (now: number) => Daily
  onStart: (mode: Mode, more?: boolean) => void
  onElsewhere: () => void
  onLessons: (lessons: string[] | undefined) => void
  onChoose: () => void
  onGames: () => void
  onGender: () => void
  onProgress: () => void
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

function choiceLabel(lessons: Lesson[], chosen: string[] | undefined): string {
  if (!chosen) return 'Everything'
  const level = chosenLevel(lessons, chosen)
  if (level) return `Level ${level}`
  if (chosen.length === 1) return `${chosen[0]} ${lessons.find((l) => l.id === chosen[0])?.title}`
  return `${chosen.length} lessons`
}

export function HomeScreen(props: Props) {
  const { words, lessons, chosen, progress, gender, outlookAt, onStart } = props
  // Reviews become due while this screen is open.
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000)
    return () => clearInterval(timer)
  }, [])
  const { here, elsewhere } = outlookAt(now)
  const daily = props.dailyAt(now)
  const counts = countStatus(words, progress)
  const next = nextDue(words, progress)
  const first = Object.keys(progress).length === 0

  const more = () => onStart('learn', true)
  const main = here.ready
    ? { label: first ? 'Start' : 'Practise', go: () => onStart('learn') }
    : here.canAddMore
      ? { label: '10 more words', go: more }
      : { label: 'Practise anyway', go: () => onStart('free') }
  useKeys({ Enter: main.go })

  const message = () => {
    if (first) return 'Learn Thai words, one at a time, in full sentences.'
    if (here.due > 0) return <><b>{here.due}</b> {here.due === 1 ? 'review' : 'reviews'} due</>
    if (here.ready) return daily.limit === 0 ? 'Reviews come first today.' : 'No reviews due.'
    const later = next === null ? '' : ` Next review ${describeReview(next, now)}.`
    return (here.canAddMore ? 'You’ve reached today’s new words.' : 'Nothing new or due here.') + later
  }

  return (
    <main className="screen centred home">
      <h1>PractiseThai</h1>
      <Ring value={daily.added} max={daily.limit} />
      <p className="due">{message()}</p>
      <button type="button" className="primary" onClick={main.go}>{main.label}</button>
      {!here.ready && here.canAddMore && here.canRepeat && (
        <button type="button" className="secondary" onClick={() => onStart('free')}>Practise anyway</button>
      )}
      {elsewhere > 0 && (
        <button type="button" className="secondary" onClick={props.onElsewhere}>
          Do {plural(elsewhere, 'review', 'reviews')} due in other lessons
        </button>
      )}
      <div className="levels" role="group" aria-label="Level">
        <button type="button" aria-pressed={!chosen} onClick={() => props.onLessons(undefined)}>Everything</button>
        {levelsOf(lessons).map((level) => (
          <button
            key={level}
            type="button"
            className={`level-${level}`}
            aria-pressed={chosenLevel(lessons, chosen) === level}
            onClick={() => props.onLessons(lessonsOfLevel(lessons, level).map((l) => l.id))}
          >
            Level {level}
          </button>
        ))}
      </div>
      <button type="button" className="what" onClick={props.onChoose}>
        <span className="quiet">What to practise</span>
        <b>{choiceLabel(lessons, chosen)}</b>
      </button>
      <dl className="counts">
        <div><dt>New</dt><dd>{counts.new}</dd></div>
        <div><dt>Learning</dt><dd>{counts.learning}</dd></div>
        <div><dt>Known</dt><dd>{counts.known}</dd></div>
      </dl>
      <button type="button" className="secondary" onClick={props.onGames}>Mini-games</button>
      <nav>
      <button type="button" className="link" onClick={props.onProgress}>My progress and backup</button>
      <button type="button" className="link" onClick={props.onGender}>Sentences for a {gender === 'male' ? 'man' : 'woman'} · Change</button>
      </nav>
    </main>
  )
}

