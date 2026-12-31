import { useMemo, useState } from 'react'
import { useThaiSpeech } from '../audio/speech'
import { content } from '../content'
import { releasedWords } from '../domain/course'
import type { Store, SaveData } from '../storage/store'
import { GenderScreen } from './GenderScreen'
import { HomeScreen } from './HomeScreen'
import { ProgressScreen } from './ProgressScreen'
import { SessionScreen } from './SessionScreen'

export function App({ store }: { store: Store }) {
  const [data, setData] = useState(() => store.load())
  const [screen, setScreen] = useState<'home' | 'session' | 'gender' | 'progress'>('home')
  const [saveFailed, setSaveFailed] = useState(false)
  const speak = useThaiSpeech()
  const { gender } = data
  const words = useMemo(() => (gender ? releasedWords(content, gender) : []), [gender])

  const update = (next: SaveData) => {
    setData(next)
    try {
      store.save(next)
      setSaveFailed(false)
    } catch {
      setSaveFailed(true)
    }
  }

  const view = () => {
    if (!gender || screen === 'gender')
      return (
        <GenderScreen
          current={gender}
          onChoose={(g) => { update({ ...data, gender: g }); setScreen('home') }}
          onBack={gender ? () => setScreen('home') : undefined}
        />
      )
    if (screen === 'session')
      return (
        <SessionScreen
          content={content}
          words={words}
          gender={gender}
          progress={data.words}
          speak={speak}
          onProgress={(word, progress) => update({ ...data, words: { ...data.words, [word]: progress } })}
          onExit={() => setScreen('home')}
        />
      )
    if (screen === 'progress')
      return (
        <ProgressScreen
          allWords={content.words}
          words={words}
          data={data}
          onImport={(imported) => { update(imported); setScreen('home') }}
          onBack={() => setScreen('home')}
        />
      )
    return (
      <HomeScreen words={words} progress={data.words} gender={gender} onStart={() => setScreen('session')} onGender={() => setScreen('gender')} onProgress={() => setScreen('progress')} />
    )
  }

  return (
    <>
      {saveFailed && <p className="warning" role="alert">Your progress could not be saved in this browser.</p>}
      {view()}
    </>
  )
}
