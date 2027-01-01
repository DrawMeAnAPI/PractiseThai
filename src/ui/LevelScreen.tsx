import { lessonsOfLevel, levelsOf } from '../domain/practice'
import type { Lesson } from '../domain/types'
import { useKeys } from './useKeys'

/** Asked once, on the first launch. The home screen changes it later. */
export function LevelScreen({ lessons, onChoose }: { lessons: Lesson[]; onChoose: (lessons: string[] | undefined) => void }) {
  const options = [
    { title: 'Everything', about: 'All levels together, the most useful words first', lessons: undefined, className: '' },
    ...levelsOf(lessons).map((level) => {
      const own = lessonsOfLevel(lessons, level)
      return { title: `Level ${level}`, about: own.map((l) => l.title).join(' · '), lessons: own.map((l) => l.id), className: ` level-${level}` }
    }),
  ]
  useKeys(Object.fromEntries(options.map((o, i) => [String(i + 1), () => onChoose(o.lessons)])))
  return (
    <main className="screen centred">
      <h1>Where do you want to start?</h1>
      <p className="quiet">You can change this at any time on the home screen.</p>
      <div className="start-levels">
        {options.map((o, i) => (
          <button key={o.title} type="button" className={'choice' + o.className} onClick={() => onChoose(o.lessons)}>
            <kbd>{i + 1}</kbd>
            <span className="choice-title">{o.title}</span>
            <span className="quiet">{o.about}</span>
          </button>
        ))}
      </div>
    </main>
  )
}
