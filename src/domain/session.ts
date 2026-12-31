import type { Random } from './choices'
import { isDue, type WordProgress } from './progress'
import type { Word } from './types'

export const SESSION_QUESTIONS = 20
const REVIEWS_BETWEEN_NEW = 2
const MISSED_GAP = 3

export type Progress = Record<string, WordProgress>

export interface SessionState {
  questions: number
  lastWord: string | null
  /** A word whose card was just shown: practise it now. */
  justIntroduced: string | null
  reviewsSinceNew: number
  /** Missed words, with the question count from which they may come back. */
  missed: { word: string; from: number }[]
}

/**
 * learn: reviews and new words. reviews: only what is due.
 * free: any started word, least recently seen first, when nothing is new or due.
 */
export type Mode = 'learn' | 'reviews' | 'free'

export type Step = { kind: 'card'; word: Word } | { kind: 'exercise'; word: Word } | { kind: 'done' }

export const startSession = (): SessionState => ({
  questions: 0,
  lastWord: null,
  justIntroduced: null,
  reviewsSinceNew: REVIEWS_BETWEEN_NEW,
  missed: [],
})

/** A filler is asked once, right or wrong. */
export const isFinished = (word: Word, p: WordProgress | undefined) => Boolean(word.filler && p && p.seen > 0)

export function learningCount(words: Word[], progress: Progress): number {
  return words.filter((w) => !w.filler && progress[w.id]?.status === 'learning').length
}

export function dueWords(words: Word[], progress: Progress, now: number): Word[] {
  return words
    .filter((w) => progress[w.id] && !isFinished(w, progress[w.id]) && isDue(progress[w.id], now))
    .sort((a, b) => progress[a.id].due - progress[b.id].due)
}

/** The next word to teach. Fillers come at their place in the course and don't use up the day's new words. */
export function nextNewWord(words: Word[], progress: Progress, newLeft: number): Word | undefined {
  const word = words.find((w) => !progress[w.id])
  return word && (word.filler || newLeft > 0) ? word : undefined
}

/** What to show next. `words` are the words to practise, in course order; `newLeft` how many new ones may still come today. */
export function nextStep(
  state: SessionState,
  words: Word[],
  progress: Progress,
  now: number,
  random: Random,
  { mode, newLeft }: { mode: Mode; newLeft: number },
): Step {
  const find = (id: string) => words.find((w) => w.id === id)
  const exercise = (word: Word): Step => ({ kind: 'exercise', word })

  const introduced = state.justIntroduced && find(state.justIntroduced)
  if (introduced) return exercise(introduced)

  const missedIds = state.missed.map((m) => m.word)
  const back = state.missed.find((m) => state.questions >= m.from && m.word !== state.lastWord)
  const backWord = back && find(back.word)
  if (backWord) return exercise(backWord)

  if (state.questions < SESSION_QUESTIONS) {
    const due = dueWords(words, progress, now).filter((w) => !missedIds.includes(w.id) && w.id !== state.lastWord)
    const fresh = mode === 'learn' ? nextNewWord(words, progress, newLeft) : undefined
    if (fresh && state.reviewsSinceNew >= REVIEWS_BETWEEN_NEW) return { kind: 'card', word: fresh }
    if (due.length > 0) return exercise(due[0])

    // Extra practice, least recently seen first: between two new words, or because the learner asked for it.
    if (fresh || mode === 'free') {
      const pool = words
        .filter((w) => progress[w.id] && !w.filler && !missedIds.includes(w.id) && w.id !== state.lastWord)
        .filter((w) => mode === 'free' || progress[w.id].status === 'learning')
        .sort((a, b) => progress[a.id].lastSeen - progress[b.id].lastSeen)
        .slice(0, 2)
      if (pool.length > 0) return exercise(pool[Math.floor(random() * pool.length)])
    }
    if (fresh) return { kind: 'card', word: fresh }
  }

  // Missed words always come back before the end, even if it is a bit early.
  const pending = state.missed.find((m) => m.word !== state.lastWord) ?? state.missed[0]
  const pendingWord = pending && find(pending.word)
  return pendingWord ? exercise(pendingWord) : { kind: 'done' }
}

export function afterCard(state: SessionState, word: Word): SessionState {
  return { ...state, justIntroduced: word.id, reviewsSinceNew: 0 }
}

export function afterAnswer(state: SessionState, word: Word, correct: boolean): SessionState {
  const questions = state.questions + 1
  const missed = state.missed.filter((m) => m.word !== word.id)
  if (!correct && !word.filler) missed.push({ word: word.id, from: questions + MISSED_GAP })
  return {
    questions,
    lastWord: word.id,
    justIntroduced: null,
    reviewsSinceNew: state.justIntroduced === word.id ? 0 : state.reviewsSinceNew + 1,
    missed,
  }
}
