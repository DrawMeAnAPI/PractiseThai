import { describe, expect, it } from 'vitest'
import { content } from '../src/content'
import { releasedWords } from '../src/domain/course'
import { introduce, recordAnswer } from '../src/domain/progress'
import { afterAnswer, afterCard, learningCount, MAX_LEARNING, nextStep, SESSION_QUESTIONS, startSession, type Progress } from '../src/domain/session'

const words = releasedWords(content, 'male')
const start = new Date(2027, 0, 5, 10).getTime()

/** Plays a whole session, one step every 10 seconds. */
function play(progress: Progress, now: number, isCorrect: (word: string, question: number) => boolean = () => true) {
  let state = startSession()
  const log: string[] = []
  const answers: { word: string; correct: boolean }[] = []
  for (let i = 0; i < 200; i++, now += 10_000) {
    const step = nextStep(state, words, progress, now, () => 0.5)
    if (step.kind === 'done') return { log, answers, progress, now }
    log.push(`${step.kind}:${step.word.id}`)
    if (step.kind === 'card') {
      expect(learningCount(words, progress)).toBeLessThan(MAX_LEARNING)
      progress = { ...progress, [step.word.id]: introduce(now) }
      state = afterCard(state, step.word)
    } else {
      const correct = isCorrect(step.word.id, state.questions)
      answers.push({ word: step.word.id, correct })
      progress = { ...progress, [step.word.id]: recordAnswer(progress[step.word.id], correct, now) }
      state = afterAnswer(state, step.word, correct)
    }
  }
  throw new Error('the session never ends')
}

describe('session', () => {
  it('shows one card at a time, then practises that word', () => {
    const { log } = play({}, start)
    expect(log.slice(0, 4)).toEqual(['card:i-male', 'exercise:i-male', 'card:polite-male', 'exercise:polite-male'])
    log.forEach((l, i) => l.startsWith('card:') && expect(log[i + 1]).toBe(l.replace('card', 'exercise')))
  })

  it('stops introducing words when 5 are in learning, and asks 15 questions', () => {
    const { log, answers, progress } = play({}, start)
    expect(log.filter((l) => l.startsWith('card')).length).toBe(MAX_LEARNING)
    expect(learningCount(words, progress)).toBe(MAX_LEARNING)
    expect(answers.length).toBe(SESSION_QUESTIONS)
  })

  it('never asks the same word twice in a row once there are several', () => {
    const { answers } = play({}, start)
    answers.slice(1).forEach((a, i) => expect(a.word).not.toBe(answers[i].word))
  })

  it('brings a missed word back later, and before the end', () => {
    for (const missedAt of [0, 4, 8, 14]) {
      const { answers } = play({}, start, (_, q) => q !== missedAt)
      const word = answers[missedAt].word
      const again = answers.findIndex((a, i) => i > missedAt && a.word === word)
      expect(again).toBeGreaterThan(missedAt)
      expect(answers[again].correct).toBe(true)
      if (missedAt === 4 || missedAt === 8) expect(again - missedAt).toBeGreaterThanOrEqual(4)
    }
  })

  it('mixes new words with reviews', () => {
    const progress: Progress = Object.fromEntries(
      words.slice(0, 6).map((w) => [w.id, { ...introduce(start), streak: 5, streakDay: '2026-12-01', status: 'known' as const, due: start - 1 }]))
    const { log } = play(progress, start)
    expect(log[0]).toBe('card:' + words[6].id)
    expect(log.slice(2, 4).every((l) => l.startsWith('exercise'))).toBe(true)
    expect(log[4]).toBe('card:' + words[7].id)
  })

  it('teaches the first 30 words in 12 days, and all of Level 1 in 80, when studied every day', () => {
    let progress: Progress = {}
    let day = 0
    let first30 = 0
    for (; day < 150 && words.some((w) => progress[w.id]?.status !== 'known'); day++) {
      const morning = new Date(2027, 0, 5 + day, 9).getTime()
      for (const hour of [0, 1, 2]) progress = play(progress, morning + hour * 3600_000).progress
      if (!first30 && words.slice(0, 30).every((w) => progress[w.id]?.status === 'known')) first30 = day + 1
    }
    expect(words.every((w) => progress[w.id]?.status === 'known')).toBe(true)
    expect(first30).toBeGreaterThan(0)
    expect(first30).toBeLessThanOrEqual(12)
    expect(day).toBeLessThanOrEqual(80)
  })

  it('ends at once when nothing is due and all words are known', () => {
    const progress: Progress = Object.fromEntries(words.map((w) => [w.id, { ...introduce(start), status: 'known' as const, due: start + 1e9 }]))
    expect(play(progress, start).log).toEqual([])
  })
})
