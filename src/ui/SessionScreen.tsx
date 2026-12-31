import { useEffect, useMemo, useState } from 'react'
import { stopSpeech } from '../audio/speech'
import { makeChoices } from '../domain/choices'
import { orderedWords, sentencesOf } from '../domain/course'
import { introduce, recordAnswer, type WordProgress } from '../domain/progress'
import { resolveSentence, speakerOf, thaiText } from '../domain/sentence'
import { describeReview, nextDue } from '../domain/stats'
import { afterAnswer, afterCard, nextStep, SESSION_QUESTIONS, startSession, type Progress } from '../domain/session'
import type { Content, Gender, Word } from '../domain/types'
import { PlayButton, SentenceView, Thai } from './Thai'
import { useKeys } from './useKeys'

type Speak = ((text: string) => void) | null

interface Props {
  content: Content
  words: Word[]
  gender: Gender
  progress: Progress
  speak: Speak
  onProgress: (word: string, progress: WordProgress) => void
  onExit: () => void
}

export function SessionScreen({ content, words, gender, progress, speak, onProgress, onExit }: Props) {
  const [session, setSession] = useState(startSession)
  const [step, setStep] = useState(() => nextStep(startSession(), words, progress, Date.now(), Math.random))
  const [stepNumber, setStepNumber] = useState(0)
  const [right, setRight] = useState(0)
  const [answered, setAnswered] = useState(false)

  useEffect(() => stopSpeech, [])
  useKeys({ Escape: onExit })

  const advance = (state: typeof session, newProgress: Progress) => {
    stopSpeech()
    setAnswered(false)
    setStep(nextStep(state, words, newProgress, Date.now(), Math.random))
    setStepNumber((n) => n + 1)
  }

  const answer = (word: Word, correct: boolean) => {
    onProgress(word.id, recordAnswer(progress[word.id], correct, Date.now()))
    setSession(afterAnswer(session, word, correct))
    setAnswered(true)
    if (correct) setRight(right + 1)
  }

  if (step.kind === 'done') return <Done right={right} total={session.questions} next={nextDue(words, progress)} onExit={onExit} />

  const introduced = new Set(Object.keys(progress))
  const shared = { content, gender, speak, introduced, word: step.word }
  return (
    <main className="screen">
      <header className="top">
        <button type="button" className="link" onClick={onExit}>Stop</button>
        <progress
          max={Math.max(SESSION_QUESTIONS, session.questions + session.missed.length)}
          value={session.questions}
          aria-label="Session progress"
        />
      </header>
      {step.kind === 'card' ? (
        <Card
          key={stepNumber}
          {...shared}
          onNext={() => {
            const added = introduce(Date.now())
            const state = afterCard(session, step.word)
            onProgress(step.word.id, added)
            setSession(state)
            advance(state, { ...progress, [step.word.id]: added })
          }}
        />
      ) : (
        <Exercise
          key={stepNumber}
          {...shared}
          shown={progress[step.word.id].shown}
          answered={answered}
          onAnswer={(correct) => answer(step.word, correct)}
          onNext={() => advance(session, progress)}
        />
      )}
    </main>
  )
}

interface StepProps {
  content: Content
  gender: Gender
  speak: Speak
  introduced: Set<string>
  word: Word
}

/** Says who is speaking when it changes the words. */
function Speaker({ word }: { word: Word }) {
  if (!word.speaker) return null
  return <p className="speaker">A {word.speaker === 'male' ? 'man' : 'woman'} is speaking{word.group === 'particle' ? ', politely' : ''}</p>
}

function Card({ content, gender, speak, introduced, word, onNext }: StepProps & { onNext: () => void }) {
  const example = sentencesOf(word, content)[0]
  const parts = resolveSentence(example, speakerOf(word, gender), content)
  const play = speak && (() => speak(`${word.thai} ... ${thaiText(parts)}`))
  useKeys({ Enter: onNext, ' ': play ?? undefined })
  return (
    <>
      <section className="card">
        <p className="label">New word</p>
        <h1 className="word"><Thai entry={word} /></h1>
        <p className="english-word">{word.english}</p>
        {word.spoken && <p className="quiet">Usually said <b className="pb">{word.spoken}</b></p>}
        {play && <PlayButton onPlay={play} />}
      </section>
      <section className="example">
        <Speaker word={word} />
        <SentenceView parts={parts} target={word.id} blank={false} introduced={introduced} />
        <p className="translation">{example.english}</p>
      </section>
      <footer className="actions"><button type="button" className="primary" onClick={onNext}>Practise it</button></footer>
    </>
  )
}

function Exercise({ content, gender, speak, introduced, word, shown, answered, onAnswer, onNext }: StepProps & {
  shown: number
  answered: boolean
  onAnswer: (correct: boolean) => void
  onNext: () => void
}) {
  // Fixed for the whole question: answering changes the progress, not the sentence on screen.
  const { sentence, parts, choices } = useMemo(() => {
    const own = sentencesOf(word, content)
    const sentence = own[shown % own.length]
    const parts = resolveSentence(sentence, speakerOf(word, gender), content)
    const used = parts.flatMap((p) => (p.kind === 'word' ? [p.entry.id] : []))
    const choices = makeChoices({ target: word, sentence, used, words: orderedWords(content, gender), introduced, random: Math.random })
    return { sentence, parts, choices }
  }, [])
  const [picked, setPicked] = useState<Word | null>(null)

  const pick = (choice: Word | undefined) => {
    if (!choice || picked) return
    setPicked(choice)
    onAnswer(choice.id === word.id)
  }
  const play = speak && answered ? () => speak(thaiText(parts)) : undefined
  useKeys({
    '1': () => pick(choices[0]),
    '2': () => pick(choices[1]),
    '3': () => pick(choices[2]),
    '4': () => pick(choices[3]),
    Enter: answered ? onNext : undefined,
    ' ': play,
  })

  const correct = picked?.id === word.id
  return (
    <>
      <section className="question">
        <p className="label">Which word is missing?</p>
        <Speaker word={word} />
        <SentenceView parts={parts} target={word.id} blank={!answered} introduced={introduced} />
        <p className="translation">{sentence.english}</p>
        {play && <PlayButton onPlay={play} />}
      </section>
      <div className="choices">
        {choices.map((choice, i) => {
          const state = !picked ? '' : choice.id === word.id ? ' right' : choice.id === picked.id ? ' wrong' : ' faded'
          return (
            <button
              key={choice.id}
              type="button"
              className={'choice' + state}
              disabled={picked !== null}
              onClick={(e) => { e.currentTarget.blur(); pick(choice) }}
            >
              <kbd>{i + 1}</kbd>
              <Thai entry={choice} />
            </button>
          )
        })}
      </div>
      <footer className="actions">
        <div className="feedback" aria-live="polite">
          {picked && (correct
            ? <p className="good"><b>Correct.</b> <span className="pb">{word.paiboon}</span>: {word.english}</p>
            : <>
                <p className="bad"><b>Not quite.</b> The answer is <span className="pb">{word.paiboon}</span>: {word.english}</p>
                <p>You picked <span className="pb">{picked.paiboon}</span>: {picked.english}</p>
              </>)}
        </div>
        {answered && <button type="button" className="primary" onClick={onNext}>Next</button>}
      </footer>
    </>
  )
}

function Done({ right, total, next, onExit }: { right: number; total: number; next: number | null; onExit: () => void }) {
  const [now] = useState(Date.now)
  useKeys({ Enter: onExit })
  return (
    <main className="screen centred">
      <h1>{total === 0 ? 'Nothing to review' : 'Session done'}</h1>
      <p className="quiet">{total === 0 ? 'You know all the words so far. Come back later.' : `${right} of ${total} correct.`}</p>
      {next !== null && <p className="quiet">Next review {describeReview(next, now)}.</p>}
      <button type="button" className="primary" onClick={onExit}>Finish</button>
    </main>
  )
}
