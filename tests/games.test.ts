import { describe, expect, it } from 'vitest'
import { content, gameContent } from '../src/content'
import { ALL_TIMES, formatClock, partOfDay, spokenTime } from '../src/domain/clock'
import { daysInMonth } from '../src/domain/dates'
import { gameItems, GAMES, makeRound, QUESTIONS_PER_ROUND, recordGame } from '../src/domain/games'

function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const items = Object.fromEntries(GAMES.map((g) => [g.id, gameItems(g.id, content, gameContent)]))
const say = (hour: number, minute: 0 | 30 = 0) => items.time.find((i) => i.id === `${String(hour).padStart(2, '0')}:${minute ? '30' : '00'}`)

describe('clock to Thai', () => {
  it('says every hour', () => {
    expect(Array.from({ length: 24 }, (_, h) => say(h)!.paiboon)).toEqual([
      'tîang-kʉʉn', 'dtii nʉ̀ng', 'dtii sɔ̌ɔng', 'dtii sǎam', 'dtii sìi', 'dtii hâa',
      'hòk moong cháao', 'jèt moong cháao', 'bpɛ̀ɛt moong cháao', 'gâao moong cháao', 'sìp moong cháao', 'sìp-èt moong cháao',
      'tîang', 'bàai moong', 'bàai sɔ̌ɔng moong', 'bàai sǎam moong', 'sìi moong yen', 'hâa moong yen', 'hòk moong yen',
      'nʉ̀ng tûm', 'sɔ̌ɔng tûm', 'sǎam tûm', 'sìi tûm', 'hâa tûm',
    ].map((s) => s.normalize('NFC')))
    expect(say(20)!.thai).toBe('สองทุ่ม')
    expect(say(13)!.thai).toBe('บ่ายโมง')
  })

  it('says half hours', () => {
    expect([0, 2, 8, 12, 13, 14, 16, 20].map((h) => say(h, 30)!.thai)).toEqual(
      ['เที่ยงคืนครึ่ง', 'ตีสองครึ่ง', 'แปดโมงครึ่ง', 'เที่ยงครึ่ง', 'บ่ายโมงครึ่ง', 'บ่ายสองโมงครึ่ง', 'สี่โมงครึ่ง', 'สองทุ่มครึ่ง'])
  })

  it('leaves out 6:30, which sounds the same twice a day', () => {
    expect(spokenTime({ hour: 6, minute: 30 })).toEqual(spokenTime({ hour: 18, minute: 30 }))
    expect(say(6, 30)).toBeUndefined()
    expect(say(18, 30)).toBeUndefined()
    expect(ALL_TIMES.length).toBe(46)
  })

  it('says noon and midnight, but only on the hour', () => {
    expect([say(12), say(0), say(12, 30), say(0, 30), say(8)].map((i) => i!.english))
      .toEqual(['noon', 'midnight', '12:30 in the afternoon', '12:30 at night', '8:00 in the morning'])
    expect(partOfDay({ hour: 12, minute: 0 })).toBe('noon')
    expect(partOfDay({ hour: 0, minute: 0 })).toBe('midnight')
  })

  it('never gives two times the same Thai, or the same clock and part of the day', () => {
    expect(new Set(items.time.map((i) => i.thai)).size).toBe(46)
    expect(new Set(ALL_TIMES.map((t) => formatClock(t) + partOfDay(t))).size).toBe(46)
  })
})

describe('game content', () => {
  it('has the full week, the full year, and different pictures', () => {
    const of = (kind: string) => items.dates.filter((i) => i.kind === kind)
    expect(of('weekday').map((i) => i.english)).toEqual(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])
    expect(of('month').map((i) => i.english.slice(0, 3)).join(' ')).toBe('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec')
    for (const game of ['colours', 'food']) expect(new Set(items[game].map((i) => JSON.stringify(i.picture))).size).toBe(items[game].length)
  })

  it('only uses approved words', () => {
    const waiting = content.words.filter((w) => w.status !== 'approved').map((w) => w.id)
    for (const list of Object.values(items)) expect(list.filter((i) => waiting.includes(i.id))).toEqual([])
  })
})

describe.each(GAMES.map((g) => g.id))('%s round', (game) => {
  const rounds = Array.from({ length: 200 }, (_, seed) => makeRound(game, items[game], seeded(seed)))

  it('has 10 questions, half of each type, and no answer twice in a row', () => {
    for (const round of rounds) {
      expect(round.length).toBe(QUESTIONS_PER_ROUND)
      expect(round.filter((q) => q.prompt.kind === 'thai').length).toBe(5)
      round.slice(1).forEach((q, i) => expect(q.answer.id).not.toBe(round[i].answer.id))
    }
  })

  it('offers 4 different choices, one of them correct', () => {
    for (const q of rounds.flat()) {
      expect(new Set(q.choices.map((c) => c.id)).size).toBe(4)
      expect(new Set(q.choices.map((c) => c.thai)).size).toBe(4)
      expect(q.choices.filter((c) => c.id === q.answer.id).length).toBe(1)
      for (const c of q.choices) if (c !== q.answer) expect(q.answer.notWith).not.toContain(c.id)
      if (q.choicesAre === 'pictures') expect(q.choices.every((c) => c.picture)).toBe(true)
    }
  })

  it('offers the same kind of food when there is enough', () => {
    if (game !== 'food') return
    for (const q of rounds.flat()) {
      const same = items.food.filter((i) => i.kind === q.answer.kind && i !== q.answer && !q.answer.notWith.includes(i.id)).length
      expect(q.choices.filter((c) => c !== q.answer && c.kind === q.answer.kind).length).toBeGreaterThanOrEqual(Math.min(3, same) - 1)
    }
  })
})

describe('dates', () => {
  const YEARS = [2027, 2028]
  const questions = YEARS.flatMap((year) =>
    Array.from({ length: 300 }, (_, seed) => makeRound('dates', items.dates, seeded(seed), year)).flat().map((q) => ({ q, year })))
  const index = (part: { kind: string; id: string }) => items.dates.filter((i) => i.kind === part.kind).findIndex((i) => i.id === part.id)

  it('say the numbers 1 to 31', () => {
    const number = (n: number) => items.dates.find((i) => i.id === String(n))!
    expect([1, 10, 11, 19, 20, 21, 30, 31].map((n) => number(n).thai)).toEqual(['หนึ่ง', 'สิบ', 'สิบเอ็ด', 'สิบเก้า', 'ยี่สิบ', 'ยี่สิบเอ็ด', 'สามสิบ', 'สามสิบเอ็ด'])
    expect(number(31).paiboon).toBe('sǎam-sìp-èt'.normalize('NFC'))
  })

  it('say the whole date', () => {
    const dates = new Map(questions.flatMap(({ q }) => q.choices).map((c) => [c.english, c]))
    expect(dates.get('Monday 5 January')).toMatchObject({ thai: 'วันจันทร์ที่ห้ามกราคม', paiboon: 'wan-jan tîi hâa mók-gà-raa-kom'.normalize('NFC') })
  })

  it('have the right weekday for the year, and only days that exist', () => {
    for (const { q, year } of questions) {
      const [weekday, number, month] = q.answer.parts!.map(index)
      expect((new Date(year, month, number + 1).getDay() + 6) % 7, q.answer.english).toBe(weekday)
      for (const c of q.choices) expect(index(c.parts![1]), c.english).toBeLessThan(daysInMonth(index(c.parts![2]), year))
    }
  })

  it('change two parts in all combinations, so the answers give nothing away', () => {
    const changed = new Set<string>()
    for (const { q } of questions) {
      const counts = [0, 1, 2].map((i) => q.choices.map((c) => q.choices.filter((d) => d.parts![i].id === c.parts![i].id).length))
      // Each part is the same in all 4 answers, or split 2 and 2.
      for (const c of counts) expect([[4, 4, 4, 4], [2, 2, 2, 2]]).toContainEqual(c)
      expect(counts.filter((c) => c[0] === 2).length).toBe(2)
      changed.add(counts.map((c) => c[0]).join())
    }
    expect(changed.size).toBe(3)
  })

  it('save a result for each part that was asked, next to the old Days and Months results', () => {
    const { q } = questions[0]
    const old = { days: { monday: { seen: 3, correct: 2 } }, months: { may: { seen: 1, correct: 1 } } }
    for (const picked of q.choices) {
      const saved = recordGame(old, q, picked)
      const total = (r: typeof saved, key: 'seen' | 'correct') => Object.values(r).flatMap((g) => Object.values(g)).reduce((n, x) => n + x[key], 0)
      expect(total(saved, 'seen') - total(old, 'seen')).toBe(2)
      expect(total(saved, 'correct') - total(old, 'correct')).toBe(picked.parts!.filter((p, i) => p.id === q.answer.parts![i].id).length - 1)
      expect(Object.keys(saved).every((k) => ['days', 'months', 'numbers'].includes(k))).toBe(true)
    }
  })
})

describe('dishes', () => {
  it('have different names and descriptions, apart from the Food game', () => {
    expect(items.dishes.length).toBe(22)
    for (const key of ['id', 'thai', 'paiboon', 'english'] as const) expect(new Set(items.dishes.map((d) => d[key])).size, key).toBe(22)
    expect(new Set(items.dishes.map((d) => d.name)).size).toBe(22)
    const food = new Set(items.food.map((f) => f.thai))
    expect(items.dishes.filter((d) => food.has(d.thai))).toEqual([])
    const ids = new Set(items.dishes.map((d) => d.id))
    for (const d of items.dishes) for (const id of d.notWith) expect(ids.has(id), `${d.id}: ${id}`).toBe(true)
  })

  it('new ones are not words of the word list, and use original Paiboon', () => {
    const words = new Map(content.words.map((w) => [w.thai, w.id]))
    for (const d of items.dishes) {
      if (words.has(d.thai)) expect(d.id).toBe(words.get(d.thai))
      expect(d.thai).toMatch(/^[\u0e00-\u0e7f]+$/)
      expect(d.paiboon).not.toMatch(/kh|th|ph|ŋ|ɯ/)
      expect(d.paiboon).toBe(d.paiboon.normalize('NFC'))
    }
  })
})

it('records results per game and per word', () => {
  const find = (game: string, id: string) => items[game].find((i) => i.id === id)!
  const ask = (game: string, id: string) => ({ answer: find(game, id), choices: [] })
  let r = recordGame({}, ask('colours', 'red'), find('colours', 'red'))
  r = recordGame(r, ask('colours', 'red'), find('colours', 'green'))
  r = recordGame(r, ask('time', '08:30'), find('time', '08:30'))
  expect(r).toEqual({ colours: { red: { seen: 2, correct: 1 } }, time: { '08:30': { seen: 1, correct: 1 } } })
})
