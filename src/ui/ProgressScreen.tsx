import { useRef, useState } from 'react'
import { accuracy, describeReview, levelTotals, statusOf, weakestWords } from '../domain/stats'
import type { Progress } from '../domain/session'
import type { Word } from '../domain/types'
import { createBackup, readBackup, type Backup } from '../storage/backup'
import type { SaveData } from '../storage/store'
import { Thai } from './Thai'
import { useKeys } from './useKeys'

interface Props {
  allWords: Word[]
  words: Word[]
  data: SaveData
  onImport: (data: SaveData) => void
  onBack: () => void
}

export function ProgressScreen({ allWords, words: released, data, onImport, onBack }: Props) {
  const words = released.filter((w) => !w.filler)
  useKeys({ Escape: onBack })
  const [now] = useState(Date.now)
  const progress = data.words
  const weakest = weakestWords(words, progress)
  return (
    <main className="screen page">
      <header className="top">
        <h1>My progress</h1>
        <button type="button" className="link" onClick={onBack}>Back</button>
      </header>

      <section>
        <h2>Levels</h2>
        {levelTotals(allWords, words, progress).map((t) => (
          <div key={t.level} className={`level level-${t.level}`}>
            <p className="level-title">
              <b>Level {t.level}</b>
              <span className="quiet">{t.available === 0 ? `${t.planned} words, coming later` : `${t.available} of ${t.planned} words available`}</span>
            </p>
            {t.available > 0 && (
              <>
                <div className="bar" aria-hidden="true">
                  <span className="known" style={{ width: `${(t.known / t.available) * 100}%` }} />
                  <span className="learning" style={{ width: `${(t.learning / t.available) * 100}%` }} />
                </div>
                <p className="key">
                  <span className="known">{t.known} known</span>
                  <span className="learning">{t.learning} learning</span>
                  <span>{t.new} new</span>
                </p>
              </>
            )}
          </div>
        ))}
      </section>

      <section>
        <h2>Weakest words</h2>
        {weakest.length > 0
          ? <WordTable words={weakest} progress={progress} now={now} />
          : <p className="quiet">None yet. Words you miss will appear here after 3 answers.</p>}
      </section>

      <DataSection data={data} words={words} onImport={onImport} />

      <section>
        <h2>All words</h2>
        <WordTable words={words} progress={progress} now={now} />
      </section>
    </main>
  )
}

function WordTable({ words, progress, now }: { words: Word[]; progress: Progress; now: number }) {
  return (
    <table className="words">
      <thead>
        <tr><th>Word</th><th>Meaning</th><th>Status</th><th className="number">Correct</th><th className="number review">Next review</th></tr>
      </thead>
      <tbody>
        {words.map((w) => {
          const p = progress[w.id]
          const share = accuracy(p)
          return (
            <tr key={w.id} className={p ? undefined : 'not-started'}>
              <td><Thai entry={w} /></td>
              <td>{w.english}</td>
              <td>{{ new: 'New', learning: 'Learning', known: 'Known' }[statusOf(w, progress)]}</td>
              <td className="number">{share === null ? '–' : <>{Math.round(share * 100)}%<small>{p.correct} of {p.seen}</small></>}</td>
              <td className="number review">{p ? describeReview(p.due, now) : '–'}</td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

function DataSection({ data, words, onImport }: { data: SaveData; words: Word[]; onImport: (data: SaveData) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [backup, setBackup] = useState<Backup | null>(null)
  const [error, setError] = useState<string | null>(null)

  const exportFile = () => {
    const { name, text } = createBackup(data, Date.now())
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = name
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const readFile = async (file: File | undefined) => {
    setBackup(null)
    setError(null)
    if (!file) return
    try {
      setBackup(readBackup(await file.text()))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'This file can’t be read.')
    }
  }

  const count = (d: SaveData) => {
    const started = words.filter((w) => d.words[w.id])
    const known = started.filter((w) => d.words[w.id].status === 'known').length
    return `${started.length} ${started.length === 1 ? 'word' : 'words'} started, ${known} known`
  }

  return (
    <section>
      <h2>Your data</h2>
      <p className="quiet">Progress is saved in this browser only. Export it to keep a copy or move it to another browser.</p>
      <div className="data-actions">
        <button type="button" className="secondary" onClick={exportFile}>Export to a file</button>
        <button type="button" className="secondary" onClick={() => input.current?.click()}>Import a file</button>
        <input
          ref={input}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            void readFile(e.target.files?.[0])
            // Lets the same file be chosen again.
            e.target.value = ''
          }}
        />
      </div>
      {error && <p className="confirm" role="alert">{error} Nothing was changed.</p>}
      {backup && (
        <div className="confirm" role="alert">
          <p><b>Replace your current progress?</b> This can’t be undone.</p>
          <p>Now: {count(data)}.</p>
          <p>File from {new Date(backup.exportedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}: {count(backup.data)}.</p>
          <div className="data-actions">
            <button type="button" className="danger" onClick={() => onImport(backup.data)}>Replace my progress</button>
            <button type="button" className="secondary" onClick={() => setBackup(null)}>Keep my current progress</button>
          </div>
        </div>
      )}
    </section>
  )
}
