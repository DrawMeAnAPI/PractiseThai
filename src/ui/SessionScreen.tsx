import { useEffect, useMemo, useState } from 'react'
import { stopSpeech } from '../audio/speech'
import { orderedWords, sentencesOf } from '../domain/course'
import { makeExercise } from '../domain/exercise'
import { introduce, recordAnswer, type WordProgress } from '../domain/progress'
import { resolveSentence, speakerOf, thaiText } from '../domain/sentence'
import type { Outlook } from '../domain/practice'
import { describeReview, nextDue } from '../domain/stats'
import { afterAnswer, afterCard, nextStep, SESSION_QUESTIONS, startSession, type Mode, type Progress } from '../domain/session'
import type { Content, Gender, Word } from '../domain/types'
import { Celebration } from './Icons'
import { PlayButton, SentenceView, Thai } from './Thai'
import { useKeys } from './useKeys'

type Speak = ((text: string) => void) | null

interface Props {
  content: Content
  words: Word[]
  mode: Mode
  gender: Gender
  progress: Progress
  /** How many new words may still come today. */
  newLeft: () => number
  speak: Speak
  onProgress: (word: Word, progress: WordProgress) => void
  outlookAt: (now: number) => { here: Outlook; elsewhere: number }
  onStart: (mode: Mode, more?: boolean) => void
  onElsewhere: () => void
  onExit: () => void
}

export function SessionScreen(props: Props) {
  const { content, words, mode, gender, progress, speak, onProgress, onExit } = props
  const [session, setSession] = useState(startSession)
  const [step, setStep] = useState(() => nextStep(startSession(), words, progress, Date.now(), Math.random, { mode, newLeft: props.newLeft() }))
  const [stepNumber, setStepNumber] = useState(0)
  const [right, setRight] = useState(0)
  const [answered, setAnswered] = useState(false)
  /** For the rest of the session: no question that needs sound. */
  const [silent, setSilent] = useState(false)

  useEffect(() => stopSpeech, [])
  useKeys({ Escape: onExit })

  const advance = (state: typeof session, newProgress: Progress, newLeft = props.newLeft()) => {
    stopSpeech()
    setAnswered(false)
    setStep(nextStep(state, words, newProgress, Date.now(), Math.random, { mode, newLeft }))
    setStepNumber((n) => n + 1)
  }

  const answer = (word: Word, correct: boolean) => {
    onProgress(word, recordAnswer(progress[word.id], correct, Date.now()))
    setSession(afterAnswer(session, word, correct))
    setAnswered(true)
    if (correct) setRight(right + 1)
  }

  if (step.kind === 'done') return <Done {...props} right={right} total={session.questions} />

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
            onProgress(step.word, added)
            setSession(state)
            advance(state, { ...progress, [step.word.id]: added })
          }}
        />
      ) : (
        <Exercise
          key={`${stepNumber}-${silent}`}
          {...shared}
          progress={progress[step.word.id]}
          canListen={speak !== null && !silent}
          onSilent={() => { stopSpeech(); setSilent(true) }}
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
      <section className={`card level-${word.level}`}>
        <p className="label">New word</p>
        {word.emoji && <p className="card-emoji" aria-hidden="true">{word.emoji}</p>}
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

function Exercise({ content, gender, speak, introduced, word, progress, canListen, onSilent, answered, onAnswer, onNext }: StepProps & {
  progress: WordProgress
  canListen: boolean
  onSilent: () => void
  answered: boolean
  onAnswer: (correct: boolean) => void
  onNext: () => void
}) {
  // Fixed for the whole question: answering changes the progress, not the sentence on screen.
  const { kind, sentence, parts, choices, hideEnglish } = useMemo(
    () => makeExercise({ word, progress, canListen, content, gender, words: orderedWords(content, gender), introduced, random: Math.random }),
    [],
  )
  const listening = kind === 'listen'
  const [picked, setPicked] = useState<Word | null>(null)

  const pick = (choice: Word | undefined) => {
    if (!choice || picked) return
    setPicked(choice)
    onAnswer(choice.id === word.id)
  }
  const play = !speak ? undefined : answered ? () => speak(thaiText(parts)) : listening ? () => speak(word.thai) : undefined
  useEffect(() => { if (listening) speak?.(word.thai) }, [])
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
        <p className="label">{listening ? 'Listen. What does it mean?' : 'Which word is missing?'}</p>
        {(!listening || answered) && (
          <>
            <Speaker word={word} />
            <SentenceView parts={parts} target={word.id} blank={!answered} introduced={introduced} />
            {hideEnglish && !answered
              ? <p className="quiet">The English comes after your answer.</p>
              : <p className="translation">{sentence.english}</p>}
          </>
        )}
        {play && <PlayButton onPlay={play} />}
        {listening && !answered && <button type="button" className="link" onClick={onSilent}>I can’t listen now</button>}
      </section>
      <div className="choices">
        {choices.map((choice, i) => {
          const state = !picked ? '' : choice.id === word.id ? (correct ? ' right pop' : ' right') : choice.id === picked.id ? ' wrong' : ' faded'
          return (
            <button
              key={choice.id}
              type="button"
              className={'choice' + state}
              disabled={picked !== null}
              onClick={(e) => { e.currentTarget.blur(); pick(choice) }}
            >
              <kbd>{i + 1}</kbd>
              {listening ? <span className="choice-meaning">{choice.english}</span> : <Thai entry={choice} />}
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

function Done({ words, progress, right, total, outlookAt, onStart, onElsewhere, onExit }: Props & { right: number; total: number }) {
  const [now] = useState(Date.now)
  const { here, elsewhere } = outlookAt(now)
  const next = nextDue(words, progress)
  // One clear action: go on while something is new or due, otherwise finish.
  const again = here.ready ? () => onStart('learn') : undefined
  useKeys({ Enter: again ?? onExit })
  return (
    <main className="screen centred">
      {total > 0 && <Celebration />}
      <h1>{total === 0 ? 'Nothing to review' : 'Session done'}</h1>
      {total > 0 && <p className="quiet">{right} of {total} correct.</p>}
      {!here.ready && next !== null && <p className="quiet">Nothing more for now. Next review {describeReview(next, now)}.</p>}
      {again && <button type="button" className="primary" onClick={again}>Another session</button>}
      <button type="button" className={again ? 'secondary' : 'primary'} onClick={onExit}>Finish</button>
      {!here.ready && here.canAddMore && <button type="button" className="secondary" onClick={() => onStart('learn', true)}>10 more words</button>}
      {!here.ready && here.canRepeat && <button type="button" className="secondary" onClick={() => onStart('free')}>Practise anyway</button>}
      {elsewhere > 0 && <button type="button" className="secondary" onClick={onElsewhere}>Do {elsewhere} {elsewhere === 1 ? 'review' : 'reviews'} due in other lessons</button>}
    </main>
  )
}
