import { describe, expect, it } from 'vitest'
import { content } from '../src/content'
import { releasedWords } from '../src/domain/course'
import { chosenWords, newLeft, newWordLimit, outlook, today, withMoreWords, type Daily } from '../src/domain/practice'
import { introduce, recordAnswer } from '../src/domain/progress'
import { afterAnswer, afterCard, dueWords, nextStep, SESSION_QUESTIONS, startSession, type Mode, type Progress } from '../src/domain/session'
import type { Word } from '../src/domain/types'

const words = releasedWords(content, 'male')
const real = words.filter((w) => !w.filler)
const start = new Date(2027, 0, 5, 10).getTime()

interface Options {
  isCorrect?: (word: string, question: number) => boolean
  mode?: Mode
  from?: Word[]
  daily?: Daily
}

/** Plays a whole session, one step every 10 seconds, the way the app does. */
function play(progress: Progress, now: number, { isCorrect = () => true, mode = 'learn', from = words, daily }: Options = {}) {
  let state = startSession()
  let count = today(daily, words, progress, now)
  const log: string[] = []
  const answers: { word: string; correct: boolean }[] = []
  for (let i = 0; i < 300; i++, now += 10_000) {
    const step = nextStep(state, from, progress, now, () => 0.5, { mode, newLeft: newLeft(count) })
    if (step.kind === 'done') return { log, answers, progress, now, daily: count }
    log.push(`${step.kind}:${step.word.id}`)
    if (step.kind === 'card') {
      if (!step.word.filler) count = { ...count, added: count.added + 1 }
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

/** Known words, due or not. */
const known = (list: Word[], due: number): Progress =>
  Object.fromEntries(list.map((w) => [w.id, { ...introduce(start), seen: 5, correct: 5, streak: 5, streakDay: '2026-12-01', status: 'known' as const, due }]))
const newCards = (log: string[]) => log.filter((l) => l.startsWith('card:') && real.some((w) => l === 'card:' + w.id))

describe('session', () => {
  it('shows one card at a time, then practises that word', () => {
    const { log } = play({}, start)
    expect(log.slice(0, 4)).toEqual(['card:i-male', 'exercise:i-male', 'card:polite-male', 'exercise:polite-male'])
    log.forEach((l, i) => l.startsWith('card:') && expect(log[i + 1]).toBe(l.replace('card', 'exercise')))
  })

  it('asks 20 questions, and another session can follow at once', () => {
    const first = play({}, start)
    expect(first.answers.length).toBe(SESSION_QUESTIONS)
    expect(play(first.progress, first.now, { daily: first.daily }).answers.length).toBeGreaterThan(0)
  })

  it('never asks the same word twice in a row', () => {
    const { answers } = play({}, start)
    answers.slice(1).forEach((a, i) => expect(a.word).not.toBe(answers[i].word))
  })

  it('brings a missed word back later, and before the end', () => {
    const progress = known(real.slice(0, 40), start - 1)
    for (const missedAt of [0, 4, 8, 19]) {
      const { answers } = play(progress, start, { from: real, isCorrect: (_, q) => q !== missedAt })
      const again = answers.findIndex((a, i) => i > missedAt && a.word === answers[missedAt].word)
      expect(again).toBeGreaterThan(missedAt)
      expect(answers[again].correct).toBe(true)
      if (missedAt === 4 || missedAt === 8) expect(again - missedAt).toBeGreaterThanOrEqual(4)
    }
  })

  it('mixes new words with reviews', () => {
    const { log } = play(known(words.slice(0, 20), start - 1), start)
    const cards = log.flatMap((l, i) => (l.startsWith('card') ? [i] : []))
    expect(cards.length).toBeGreaterThan(3)
    // The card, its question, then 2 other questions.
    cards.slice(1).forEach((c, i) => expect(c - cards[i]).toBeGreaterThanOrEqual(4))
  })

  it('ends at once when nothing is new or due', () => {
    expect(play(known(words, start + 1e9), start).log).toEqual([])
  })
})

describe('new words per day', () => {
  /** Sessions one after the other until nothing is left. */
  function studyDay(progress: Progress, now: number, daily?: Daily) {
    const log: string[] = []
    for (let i = 0; i < 20; i++) {
      const s = play(progress, now, { daily })
      if (s.log.length === 0) return { log, progress, now, daily: s.daily }
      log.push(...s.log)
      ;({ progress, daily } = s)
      now = s.now + 11 * 60_000
    }
    throw new Error('the day never ends')
  }

  it('stops at 10, all sessions together, then offers 10 more', () => {
    const day = studyDay({}, start)
    expect(newCards(day.log).length).toBe(10)
    expect(outlook(words, day.progress, newLeft(day.daily), day.now)).toMatchObject({ canAddMore: true, fresh: 0 })
    const more = studyDay(day.progress, day.now, withMoreWords(day.daily))
    expect(newCards(more.log).length).toBe(10)
  })

  it('starts again the next day, at 4 a.m.', () => {
    const full = { day: '2027-01-05', added: 10, limit: 10 }
    expect(newLeft(today(full, words, {}, new Date(2027, 0, 6, 3).getTime()))).toBe(0)
    expect(newLeft(today(full, words, {}, new Date(2027, 0, 6, 4).getTime()))).toBe(10)
  })

  it('introduces fewer when more than 40 reviews are due, and keeps that limit all day', () => {
    expect([0, 40, 41, 80, 81].map(newWordLimit)).toEqual([10, 10, 5, 5, 0])
    const day = studyDay(known(real.slice(0, 50), start - 1), start)
    expect(newCards(day.log).length).toBe(5)
    expect(newLeft(withMoreWords({ day: '2027-01-05', added: 0, limit: 0 }))).toBe(10)
  })
})

describe('fillers', () => {
  it('get one card and one question, even when missed', () => {
    let progress: Progress = {}
    const log: string[] = []
    let now = start
    for (let day = 0; day < 12; day++, now += 24 * 3600_000) {
      const s = play(progress, now, { isCorrect: (word) => !words.find((w) => w.id === word)!.filler })
      progress = s.progress
      log.push(...s.log)
    }
    for (const filler of words.filter((w) => w.filler)) {
      expect(log.filter((l) => l === 'card:' + filler.id).length, filler.id).toBe(1)
      expect(log.filter((l) => l === 'exercise:' + filler.id).length, filler.id).toBe(1)
    }
  })

  it('answered before this rule existed are finished too', () => {
    const filler = words.find((w) => w.filler)!
    expect(dueWords(words, { [filler.id]: { ...introduce(start), seen: 3 } }, start)).toEqual([])
  })
})

describe('chosen lessons', () => {
  const lesson = chosenWords(words, ['1.3'])
  const others = words.filter((w) => !lesson.includes(w))
  const inLesson = (log: string[]) => log.every((l) => lesson.some((w) => l.endsWith(':' + w.id)))

  it('limit new words and reviews', () => {
    const progress = known([...lesson.slice(0, 5), ...others.slice(0, 5)], start - 1)
    const { log } = play(progress, start, { from: lesson })
    expect(log.some((l) => l.startsWith('card'))).toBe(true)
    expect(inLesson(log)).toBe(true)
    expect(dueWords(others, progress, start).length).toBe(others.slice(0, 5).filter((w) => !w.filler).length)
  })

  it('share one daily limit', () => {
    const { log } = play({}, start, { from: lesson, daily: { day: '2027-01-05', added: 8, limit: 10 } })
    expect(newCards(log).length).toBe(2)
  })

  it('can be practised when nothing is due, without moving a word forward', () => {
    const progress = known(lesson, start + 1e9)
    expect(outlook(lesson, progress, 10, start)).toMatchObject({ ready: false, canAddMore: false, canRepeat: true })
    const after = play(progress, start, { from: lesson, mode: 'free' })
    expect(after.answers.length).toBe(SESSION_QUESTIONS)
    expect(inLesson(after.log)).toBe(true)
    for (const w of lesson) expect(after.progress[w.id]).toMatchObject({ streak: 5, status: 'known', due: start + 1e9 })
  })

  it('teach nothing new when only doing the reviews due elsewhere', () => {
    const { log } = play(known(others.filter((w) => !w.filler).slice(10, 13), start - 1), start, { from: others, mode: 'reviews' })
    expect(log.length).toBe(3)
    expect(log.every((l) => l.startsWith('exercise'))).toBe(true)
  })
})

describe('30 days with 90% correct answers', () => {
  function random(seed: number) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0
      let t = Math.imul(seed ^ (seed >>> 15), seed | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }

  it.each([2, 3, 99])('with at most %i sessions a day', (perDay) => {
    const runs = 5
    const rows = Array.from({ length: 30 }, (_, d) => ({ day: d + 1, sessions: 0, questions: 0, newWords: 0, started: 0, known: 0 }))
    for (let run = 0; run < runs; run++) {
      const chance = random(run + 1)
      let progress: Progress = {}
      for (let d = 0; d < 30; d++) {
        let now = new Date(2027, 0, 5 + d, 9).getTime()
        let daily: Daily | undefined
        for (let s = 0; s < perDay; s++) {
          const session = play(progress, now, { daily, isCorrect: () => chance() < 0.9 })
          if (session.log.length === 0) break
          ;({ progress, daily } = session)
          now = session.now + 12 * 60_000
          rows[d].sessions += 1 / runs
          rows[d].questions += session.answers.length / runs
        }
        rows[d].newWords += daily!.added / runs
        rows[d].started += real.filter((w) => progress[w.id]).length / runs
        rows[d].known += real.filter((w) => progress[w.id]?.status === 'known').length / runs
        expect(daily!.added).toBeLessThanOrEqual(10)
      }
    }
    if (process.env.SHOW_PACE) {
      const average = rows.reduce((n, r) => n + r.questions, 0) / 30
      console.log(`${perDay} sessions a day, ${average.toFixed(0)} questions a day on average`)
      console.log(rows.filter((r) => [1, 2, 7, 14, 21, 30].includes(r.day)).map((r) => Object.entries(r).map(([k, v]) => `${k} ${Math.round(v)}`).join(', ')).join('\n'))
    }
    expect(rows[29].known).toBeGreaterThan(100)
  }, 30_000)
})
