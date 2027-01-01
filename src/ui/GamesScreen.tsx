import { useEffect, useState } from 'react'
import { stopSpeech } from '../audio/speech'
import { GAMES, makeRound, type GameId, type GameItem, type GameResults, type Prompt, type Question, type Tint } from '../domain/games'
import { Feedback } from './Feedback'
import { Celebration, GameIcon } from './Icons'
import { PictureView } from './Picture'
import { PlayButton, Thai } from './Thai'
import { useKeys } from './useKeys'

type Speak = ((text: string) => void) | null

export function GamesScreen({ items, results, speak, onResult, onBack }: {
  items: Record<GameId, GameItem[]>
  results: GameResults
  speak: Speak
  onResult: (question: Question, picked: GameItem) => void
  onBack: () => void
}) {
  const [game, setGame] = useState<GameId | null>(null)
  const [round, setRound] = useState(0)

  if (!game) return <GameMenu onChoose={setGame} onBack={onBack} />
  if (round === 0)
    return (
      <GameWords
        game={game}
        items={items[game]}
        results={results}
        speak={speak}
        onPlay={() => { stopSpeech(); setRound(1) }}
        onBack={() => { stopSpeech(); setGame(null) }}
      />
    )
  return (
    <Round
      key={round}
      game={game}
      items={items[game]}
      speak={speak}
      onResult={onResult}
      onAgain={() => setRound(round + 1)}
      onExit={() => setRound(0)}
    />
  )
}

function GameMenu({ onChoose, onBack }: { onChoose: (game: GameId) => void; onBack: () => void }) {
  useKeys({ ...Object.fromEntries(GAMES.map((g, i) => [String(i + 1), () => onChoose(g.id)])), Escape: onBack })
  return (
    <main className="screen page">
      <header className="top">
        <h1>Mini-games</h1>
        <button type="button" className="link" onClick={onBack}>Back</button>
      </header>
      <div className="menu">
        {GAMES.map((g, i) => (
          <button key={g.id} type="button" className="choice" onClick={() => onChoose(g.id)}>
            <kbd>{i + 1}</kbd>
            <GameIcon game={g.id} />
            <span className="choice-title">{g.title}</span>
            <span className="quiet">{g.about}</span>
          </button>
        ))}
      </div>
    </main>
  )
}

function GameWords({ game, items, results, speak, onPlay, onBack }: {
  game: GameId
  items: GameItem[]
  results: GameResults
  speak: Speak
  onPlay: () => void
  onBack: () => void
}) {
  useKeys({ Enter: onPlay, Escape: onBack })
  const sections = game === 'dates'
    ? [['Days', 'weekday'], ['Months', 'month'], ['Numbers', 'number']].map(([title, kind]) => ({ title, items: items.filter((i) => i.kind === kind) }))
    : [{ title: '', items }]
  return (
    <main className="screen page">
      <header className="top sticky">
        <h1>{GAMES.find((g) => g.id === game)!.title}</h1>
        <button type="button" className="link" onClick={onBack}>Back</button>
        <button type="button" className="primary" onClick={onPlay}>Play</button>
      </header>
      <p className="quiet">See the words first{speak ? ', and tap one to hear it' : ''}. Then play 10 quick questions.</p>
      {game === 'time' && (
        <p className="quiet">
          In spoken Thai the count starts again at 7 in the evening, so 8 at night is “two”:{' '}
          <span className="pb">sɔ̌ɔng tûm</span>. 6:30 is left out, because it sounds the same morning and evening.
        </p>
      )}
      {game === 'dates' && (
        <p className="quiet">
          A date is the day, <span className="pb">tîi</span>, the number and the month:{' '}
          <span className="pb">wan-jan tîi hâa mók-gà-raa-kom</span> is Monday 5 January.
        </p>
      )}
      {sections.map((section) => (
      <section key={section.title}>
      {section.title && <h2>{section.title}</h2>}
      <ul className="game-words">
        {section.items.map((item) => {
          const r = results[item.saveAs]?.[item.id]
          const body = (
            <>
              {item.tint && <DayColour tint={item.tint} />}
              {item.picture && <PictureView picture={item.picture} label={item.english} />}
              <Thai entry={item} />
              {item.name && <b>{item.name}</b>}
              {item.picture?.kind !== 'clock' && <span>{item.english}</span>}
              <small>{r ? `${r.correct} of ${r.seen} correct` : 'Not played yet'}</small>
            </>
          )
          return (
            <li key={item.id}>
              {speak
                ? <button type="button" aria-label={`${item.paiboon}, ${item.name ? `${item.name}, ` : ''}${item.english}. Listen`} onClick={(e) => { e.currentTarget.blur(); speak(item.thai) }}>{body}</button>
                : <div>{body}</div>}
            </li>
          )
        })}
      </ul>
      </section>
      ))}
    </main>
  )
}

/** The traditional colour of a day. */
function DayColour({ tint }: { tint: Tint }) {
  return <span className="day-colour" role="img" aria-label={tint.name} title={tint.name} style={{ background: tint.hex }} />
}

function PromptView({ game, prompt }: { game: GameId; prompt: Prompt }) {
  switch (prompt.kind) {
    case 'picture':
      return (
        <>
          <p className="label">{{ time: 'What time is it?', colours: 'What colour is this?', food: 'What is this in Thai?', dishes: '', dates: '' }[game]}</p>
          <div className="big-picture"><PictureView picture={prompt.picture} label="Picture to name" /></div>
        </>
      )
    case 'thai':
      return (
        <>
          <p className="label">{{ time: 'Which clock is it?', colours: 'Which colour is it?', food: 'Which picture is it?', dishes: 'What is this dish?', dates: 'Which date is it?' }[game]}</p>
          <h1 className={game === 'dates' ? 'word long' : 'word'}><Thai entry={prompt.item} /></h1>
        </>
      )
    case 'english':
      return (
        <>
          <p className="label">{game === 'dishes' ? 'Which dish is it?' : 'How do you say this in Thai?'}</p>
          <h1 className={game === 'dishes' ? 'english-prompt long' : 'english-prompt'}>{prompt.text}</h1>
        </>
      )
  }
}

function Round({ game, items, speak, onResult, onAgain, onExit }: {
  game: GameId
  items: GameItem[]
  speak: Speak
  onResult: (question: Question, picked: GameItem) => void
  onAgain: () => void
  onExit: () => void
}) {
  const [questions] = useState(() => makeRound(game, items, Math.random))
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<GameItem | null>(null)
  const [missed, setMissed] = useState<GameItem[]>([])
  const [right, setRight] = useState(0)
  const question = questions[index]
  // The result may have scrolled the page: a new question starts at the top.
  useEffect(() => { window.scrollTo(0, 0) }, [index])

  const pick = (choice: GameItem | undefined) => {
    if (!question || !choice || picked) return
    const correct = choice.id === question.answer.id
    setPicked(choice)
    onResult(question, choice)
    if (correct) setRight(right + 1)
    else if (!missed.some((m) => m.id === question.answer.id)) setMissed([...missed, question.answer])
  }
  const next = () => {
    stopSpeech()
    setPicked(null)
    setIndex(index + 1)
  }
  // Before the answer, only a word already on screen can be heard.
  const audible = !question ? null : picked ? question.answer : question.prompt.kind === 'thai' ? question.prompt.item : null
  const play = speak && audible ? () => speak(audible.thai) : undefined

  useKeys({
    ...Object.fromEntries([0, 1, 2, 3].map((i) => [String(i + 1), question && !picked ? () => pick(question.choices[i]) : undefined])),
    Enter: !question ? onAgain : picked ? next : undefined,
    ' ': play,
    Escape: () => { stopSpeech(); onExit() },
  })

  if (!question)
    return (
      <main className="screen centred">
        <Celebration />
        <h1>{right} of {questions.length} correct</h1>
        {missed.length > 0 && (
          <section className="missed">
            <p className="quiet">To look at again:</p>
            <ul>{missed.map((m) => <li key={m.id}><Thai entry={m} />{m.name && <b>{m.name}</b>}<span>{m.english}</span></li>)}</ul>
          </section>
        )}
        <button type="button" className="primary" onClick={onAgain}>Play again</button>
        <button type="button" className="link" onClick={onExit}>Back to the words</button>
      </main>
    )

  const correct = picked?.id === question.answer.id
  return (
    <main className="screen">
      <header className="top">
        <button type="button" className="link" onClick={onExit}>Stop</button>
        <progress max={questions.length} value={index + (picked ? 1 : 0)} aria-label="Round progress" />
      </header>
      <section className="question">
        <PromptView game={game} prompt={question.prompt} />
        {play && <PlayButton onPlay={play} />}
      </section>
      <div className={`choices ${question.choicesAre}${question.answer.parts ? ' dates' : ''}`}>
        {question.choices.map((choice, i) => {
          const state = !picked ? '' : choice.id === question.answer.id ? (correct ? ' right pop' : ' right') : choice.id === picked.id ? ' wrong' : ' faded'
          return (
            <button
              key={choice.id}
              type="button"
              className={'choice' + state}
              disabled={picked !== null}
              onClick={(e) => { e.currentTarget.blur(); pick(choice) }}
            >
              <kbd>{i + 1}</kbd>
              {question.choicesAre === 'pictures' && choice.picture
                ? <PictureView picture={choice.picture} label={choice.english} />
                : question.choicesAre === 'english' ? <span className="choice-meaning">{choice.english}</span> : <Thai entry={choice} />}
            </button>
          )
        })}
      </div>
      <Feedback answer={question.answer} picked={picked} />
      <footer className="actions">
        {picked && <button type="button" className="primary" onClick={next}>Next</button>}
      </footer>
    </main>
  )
}
