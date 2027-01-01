import { useMemo, useState } from 'react'
import { useThaiSpeech } from '../audio/speech'
import { content, gameContent } from '../content'
import { releasedWords } from '../domain/course'
import { gameItems, GAMES, recordGame, type GameId, type GameItem } from '../domain/games'
import { chosenWords, newLeft, outlook, today, withMoreWords } from '../domain/practice'
import { dueWords, type Mode } from '../domain/session'
import type { Store, SaveData } from '../storage/store'
import { ChooseScreen } from './ChooseScreen'
import { GamesScreen } from './GamesScreen'
import { GenderScreen } from './GenderScreen'
import { HomeScreen } from './HomeScreen'
import { LevelScreen } from './LevelScreen'
import { ProgressScreen } from './ProgressScreen'
import { SessionScreen } from './SessionScreen'

const items = Object.fromEntries(GAMES.map((g) => [g.id, gameItems(g.id, content, gameContent)])) as Record<GameId, GameItem[]>

export function App({ store }: { store: Store }) {
  const [data, setData] = useState(() => store.load())
  const [screen, setScreen] = useState<'home' | 'session' | 'gender' | 'progress' | 'games' | 'choose' | 'level'>('home')
  const [session, setSession] = useState<{ number: number; mode: Mode; elsewhere: boolean }>({ number: 0, mode: 'learn', elsewhere: false })
  const [saveFailed, setSaveFailed] = useState(false)
  const speak = useThaiSpeech()
  const { gender } = data
  const words = useMemo(() => (gender ? releasedWords(content, gender) : []), [gender])

  // A choice of lessons follows the order of the lessons.
  const chosen = useMemo(
    () => (gender && data.lessons ? chosenWords(releasedWords(content, gender, 'order'), data.lessons) : words),
    [gender, words, data.lessons],
  )
  const others = useMemo(() => words.filter((w) => !chosen.includes(w)), [words, chosen])

  const update = (next: SaveData) => {
    setData(next)
    try {
      store.save(next)
      setSaveFailed(false)
    } catch {
      setSaveFailed(true)
    }
  }

  const dailyAt = (now: number) => today(data.daily, words, data.words, now)
  const outlookAt = (now: number) => ({
    here: outlook(chosen, data.words, newLeft(dailyAt(now)), now),
    elsewhere: dueWords(others, data.words, now).length,
  })
  const start = (mode: Mode, { more = false, elsewhere = false } = {}) => {
    // Saved now, so that the day's limit doesn't change once the reviews are done.
    const daily = dailyAt(Date.now())
    update({ ...data, daily: more ? withMoreWords(daily) : daily })
    setSession({ number: session.number + 1, mode, elsewhere })
    setScreen('session')
  }

  const view = () => {
    if (!gender || screen === 'gender')
      return (
        <GenderScreen
          current={gender}
          onChoose={(g) => { update({ ...data, gender: g }); setScreen(gender ? 'home' : 'level') }}
          onBack={gender ? () => setScreen('home') : undefined}
        />
      )
    if (screen === 'level')
      return <LevelScreen lessons={content.lessons} onChoose={(lessons) => { update({ ...data, lessons }); setScreen('home') }} />
    if (screen === 'session')
      return (
        <SessionScreen
          key={session.number}
          content={content}
          words={session.elsewhere ? others : chosen}
          mode={session.mode}
          gender={gender}
          progress={data.words}
          newLeft={() => newLeft(dailyAt(Date.now()))}
          speak={speak}
          onProgress={(word, progress) => {
            const isNew = !data.words[word.id] && !word.filler
            const daily = dailyAt(Date.now())
            update({ ...data, words: { ...data.words, [word.id]: progress }, daily: isNew ? { ...daily, added: daily.added + 1 } : daily })
          }}
          outlookAt={outlookAt}
          onStart={(mode, more) => start(mode, { more })}
          onElsewhere={() => start('reviews', { elsewhere: true })}
          onExit={() => setScreen('home')}
        />
      )
    if (screen === 'games')
      return (
        <GamesScreen
          items={items}
          results={data.games}
          speak={speak}
          onResult={(question, picked) => update({ ...data, games: recordGame(data.games, question, picked) })}
          onBack={() => setScreen('home')}
        />
      )
    if (screen === 'choose')
      return (
        <ChooseScreen
          words={words}
          lessons={content.lessons}
          chosen={data.lessons}
          progress={data.words}
          onChange={(lessons) => update({ ...data, lessons })}
          onBack={() => setScreen('home')}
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
      <HomeScreen
        words={chosen}
        lessons={content.lessons}
        chosen={data.lessons}
        progress={data.words}
        gender={gender}
        outlookAt={outlookAt}
        dailyAt={dailyAt}
        onStart={(mode, more) => start(mode, { more })}
        onElsewhere={() => start('reviews', { elsewhere: true })}
        onLessons={(lessons) => update({ ...data, lessons })}
        onChoose={() => setScreen('choose')}
        onGames={() => setScreen('games')}
        onProgress={() => setScreen('progress')}
        onGender={() => setScreen('gender')}
      />
    )
  }

  return (
    <>
      {saveFailed && <p className="warning" role="alert">Your progress could not be saved in this browser.</p>}
      {view()}
    </>
  )
}
