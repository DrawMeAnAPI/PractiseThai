import { toggleLessons } from '../domain/practice'
import type { Progress } from '../domain/session'
import { lessonCounts } from '../domain/stats'
import type { Lesson, Word } from '../domain/types'
import { useKeys } from './useKeys'

export function ChooseScreen({ words, lessons, chosen, progress, onChange, onBack }: {
  words: Word[]
  lessons: Lesson[]
  chosen: string[] | undefined
  progress: Progress
  onChange: (chosen: string[] | undefined) => void
  onBack: () => void
}) {
  useKeys({ Escape: onBack })
  const all = lessons.map((l) => l.id)
  const levels = [...new Set(all.map((id) => id.split('.')[0]))]
  const toggle = (ids: string[]) => onChange(toggleLessons(chosen, ids, all))
  return (
    <main className="screen page choose">
      <header className="top sticky">
        <h1>What to practise</h1>
        <button type="button" className="primary" onClick={onBack}>Done</button>
      </header>
      <label className="pick">
        <input type="checkbox" checked={!chosen} onChange={() => onChange(undefined)} />
        <b>Everything</b>
      </label>
      {levels.map((level) => {
        const own = lessons.filter((l) => l.id.startsWith(level + '.'))
        const ids = own.map((l) => l.id)
        const count = ids.filter((id) => chosen?.includes(id)).length
        return (
          <section key={level} className={`level-${level}`}>
            <label className="pick">
              <input
                type="checkbox"
                checked={count === ids.length}
                ref={(el) => { if (el) el.indeterminate = count > 0 && count < ids.length }}
                onChange={() => toggle(ids)}
              />
              <b>Level {level}</b>
            </label>
            <div className="lessons">
            {own.map((lesson) => {
              const c = lessonCounts(words, lesson.id, progress)
              return (
                <label key={lesson.id} className={chosen?.includes(lesson.id) ? 'pick lesson chosen' : 'pick lesson'}>
                  <input type="checkbox" checked={chosen?.includes(lesson.id) ?? false} onChange={() => toggle([lesson.id])} />
                  <span className="lesson-title"><b>{lesson.id}</b> {lesson.title}</span>
                  <span className="quiet">{c.total} words · {c.known} known, {c.learning} learning</span>
                  <span className="bar" aria-hidden="true">
                    <span className="known" style={{ width: `${(c.known / c.total) * 100}%` }} />
                    <span className="learning" style={{ width: `${(c.learning / c.total) * 100}%` }} />
                  </span>
                </label>
              )
            })}
            </div>
          </section>
        )
      })}
    </main>
  )
}
