import { describe, expect, it } from 'vitest'
import { introduce, nextReview, recordAnswer, studyDay, type WordProgress } from '../src/domain/progress'

const at = (day: number, hour = 10, minute = 0) => new Date(2027, 0, day, hour, minute).getTime()
const answer = (p: WordProgress, ...times: number[]) => times.reduce((q, t) => recordAnswer(q, true, t), p)

describe('review times', () => {
  it('follows the intervals', () => {
    const now = at(10)
    expect(nextReview(0, now)).toBe(now)
    expect(nextReview(1, now)).toBe(at(10, 10, 10))
    expect(nextReview(2, now)).toBe(at(11, 4))
    expect(nextReview(3, now)).toBe(at(10, 10, 10))
    expect([4, 5, 6, 7, 8, 20].map((s) => nextReview(s, now))).toEqual([at(13, 4), at(17, 4), at(24, 4), at(40, 4), at(70, 4), at(70, 4)])
  })

  it('starts a new day at 4 a.m.', () => {
    expect(studyDay(at(11, 3, 59))).toBe('2027-01-10')
    expect(studyDay(at(11, 4))).toBe('2027-01-11')
    expect(studyDay(new Date(2027, 0, 1, 1).getTime())).toBe('2026-12-31')
    expect(nextReview(2, at(11, 1))).toBe(at(11, 4))
  })
})

describe('progress', () => {
  it('becomes known after 4 in a row across 2 days', () => {
    let p = answer(introduce(at(1)), at(1), at(1, 10, 10))
    expect(p).toMatchObject({ streak: 2, status: 'learning', seen: 2, correct: 2 })
    p = answer(p, at(2, 9))
    expect(p.status).toBe('learning')
    p = answer(p, at(2, 9, 10))
    expect(p).toMatchObject({ streak: 4, status: 'known', due: at(5, 4) })
  })

  it('needs 2 different days, even with 4 in a row', () => {
    const p = { ...introduce(at(1)), streak: 3, streakDay: '2027-01-01' }
    expect(recordAnswer(p, true, at(1)).status).toBe('learning')
    expect(recordAnswer(p, true, at(2)).status).toBe('known')
  })

  it('goes back to learning after a mistake', () => {
    const p = { ...introduce(at(1)), seen: 6, correct: 6, streak: 6, streakDay: '2027-01-01', status: 'known' as const, due: at(9) }
    expect(recordAnswer(p, false, at(10))).toMatchObject({ status: 'learning', streak: 0, streakDay: null, seen: 7, correct: 6, due: at(10) })
  })

  it('does not count extra practice in the streak, but counts its mistakes', () => {
    const p = answer(introduce(at(1)), at(1))
    expect(recordAnswer(p, true, at(1, 10, 5))).toMatchObject({ streak: 1, due: p.due, seen: 2, correct: 2 })
    expect(recordAnswer(p, false, at(1, 10, 5)).streak).toBe(0)
  })
})
