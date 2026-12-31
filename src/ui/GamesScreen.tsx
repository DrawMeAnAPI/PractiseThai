import { useState } from 'react'
import { stopSpeech } from '../audio/speech'
import { GAMES, makeRound, type GameId, type GameItem, type GameResults, type Prompt, type Tint } from '../domain/games'
import { Celebration, GameIcon } from './Icons'
import { PictureView } from './Picture'
import { PlayButton, Thai } from './Thai'
import { useKeys } from './useKeys'

type Speak = ((text: string) => void) | null

export function GamesScreen({ items, results, speak, onResult, onBack }: {
  items: Record<GameId, GameItem[]>
  results: GameResults
  speak: Speak
  onResult: (game: GameId, item: string, correct: boolean) => void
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
        results={results[game] ?? {}}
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
      onResult={(item, correct) => onResult(game, item, correct)}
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
  results: GameResults[string]
  speak: Speak
  onPlay: () => void
  onBack: () => void
}) {
  useKeys({ Enter: onPlay, Escape: onBack })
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
      <ul className="game-words">
        {items.map((item) => {
          const r = results[item.id]
          const body = (
            <>
              {item.tint && <DayColour tint={item.tint} />}
              {item.picture && <PictureView picture={item.picture} label={item.english} />}
              <Thai entry={item} />
              {item.picture?.kind !== 'clock' && <span>{item.english}</span>}
              <small>{r ? `${r.correct} of ${r.seen} correct` : 'Not played yet'}</small>
            </>
          )
          return (
            <li key={item.id}>
              {speak
                ? <button type="button" aria-label={`${item.paiboon}, ${item.english}. Listen`} onClick={(e) => { e.currentTarget.blur(); speak(item.thai) }}>{body}</button>
                : <div>{body}</div>}
            </li>
          )
        })}
      </ul>
    </main>
  )
}

/** The traditional colour of a day. In a game it only shows after the answer. */
function DayColour({ tint }: { tint: Tint }) {
  return <span className="day-colour" role="img" aria-label={tint.name} title={tint.name} style={{ background: tint.hex }} />
}

function PromptView({ game, prompt }: { game: GameId; prompt: Prompt }) {
  switch (prompt.kind) {
    case 'picture':
      return (
        <>
          <p className="label">{{ time: 'What time is it?', colours: 'What colour is this?', food: 'What is this in Thai?', days: '', months: '' }[game]}</p>
          <div className="big-picture"><PictureView picture={prompt.picture} label="Picture to name" /></div>
        </>
      )
    case 'thai':
      return (
        <>
          <p className="label">{{ time: 'Which clock is it?', colours: 'Which colour is it?', food: 'Which picture is it?', days: '', months: '' }[game]}</p>
          <h1 className="word"><Thai entry={prompt.item} /></h1>
        </>
      )
    case 'english':
      return (
        <>
          <p className="label">How do you say this in Thai?</p>
          <h1 className="english-prompt">{prompt.text}</h1>
        </>
      )
    case 'neighbour':
      return (
        <>
          <p className="label">{game === 'days' ? 'Today is' : `Which month comes ${prompt.next ? 'after' : 'before'}`}</p>
          <h1 className="word"><Thai entry={prompt.item} /></h1>
          {game === 'days' && <p className="translation">What {prompt.next ? 'is tomorrow' : 'was yesterday'}?</p>}
        </>
      )
  }
}

function Round({ game, items, speak, onResult, onAgain, onExit }: {
  game: GameId
  items: GameItem[]
  speak: Speak
  onResult: (item: string, correct: boolean) => void
  onAgain: () => void
  onExit: () => void
}) {
  const [questions] = useState(() => makeRound(game, items, Math.random))
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<GameItem | null>(null)
  const [missed, setMissed] = useState<GameItem[]>([])
  const [right, setRight] = useState(0)
  const question = questions[index]

  const pick = (choice: GameItem | undefined) => {
    if (!question || !choice || picked) return
    const correct = choice.id === question.answer.id
    setPicked(choice)
    onResult(question.answer.id, correct)
    if (correct) setRight(right + 1)
    else if (!missed.includes(question.answer)) setMissed([...missed, question.answer])
  }
  const next = () => {
    stopSpeech()
    setPicked(null)
    setIndex(index + 1)
  }
  // Before the answer, only a word already on screen can be heard.
  const audible = !question ? null : picked ? question.answer : question.prompt.kind === 'thai' || question.prompt.kind === 'neighbour' ? question.prompt.item : null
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
            <ul>{missed.map((m) => <li key={m.id}><Thai entry={m} /><span>{m.english}</span></li>)}</ul>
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
      <div className={question.choicesAre === 'pictures' ? 'choices pictures' : 'choices'}>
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
              {picked && choice.tint && <DayColour tint={choice.tint} />}
              {question.choicesAre === 'pictures' && choice.picture
                ? <PictureView picture={choice.picture} label={choice.english} />
                : <Thai entry={choice} />}
            </button>
          )
        })}
      </div>
      <footer className="actions">
        <div className="feedback" aria-live="polite">
          {picked && (correct
            ? <p className="good"><b>Correct.</b> <span className="pb">{picked.paiboon}</span>: {picked.english}{picked.tint && ` (${picked.tint.name} day)`}</p>
            : <>
                <p className="bad"><b>Not quite.</b> The answer is <span className="pb">{question.answer.paiboon}</span>: {question.answer.english}{question.answer.tint && ` (${question.answer.tint.name} day)`}</p>
                <p>You picked <span className="pb">{picked.paiboon}</span>: {picked.english}</p>
              </>)}
        </div>
        {picked && <button type="button" className="primary" onClick={next}>Next</button>}
      </footer>
    </main>
  )
}
