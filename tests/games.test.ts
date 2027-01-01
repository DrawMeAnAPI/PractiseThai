import { describe, expect, it } from 'vitest'
import { content, gameContent } from '../src/content'
import { ALL_TIMES, formatClock, partOfDay, spokenTime } from '../src/domain/clock'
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
    expect(items.days.map((i) => i.english)).toEqual(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])
    expect(items.months.map((i) => i.english.slice(0, 3)).join(' ')).toBe('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec')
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
      expect(round.filter((q) => q.prompt.kind === 'thai' || q.prompt.kind === 'neighbour').length).toBe(5)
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

  it('never offers the day or month of the question, and always its other neighbour', () => {
    for (const q of rounds.flat()) {
      if (q.prompt.kind !== 'neighbour') continue
      const list = items[game]
      const { item, next } = q.prompt
      const ids = q.choices.map((c) => c.id)
      expect(ids).not.toContain(item.id)
      expect(ids).toContain(list[(list.indexOf(item) + (next ? list.length - 1 : 1)) % list.length].id)
    }
  })

  it('offers the same kind of food when there is enough', () => {
    if (game !== 'food') return
    for (const q of rounds.flat()) {
      const same = items.food.filter((i) => i.kind === q.answer.kind && i !== q.answer && !q.answer.notWith.includes(i.id)).length
      expect(q.choices.filter((c) => c !== q.answer && c.kind === q.answer.kind).length).toBeGreaterThanOrEqual(Math.min(3, same) - 1)
    }
  })

  it('finds the right day or month before and after', () => {
    for (const q of rounds.flat()) {
      if (q.prompt.kind !== 'neighbour') continue
      const list = items[game]
      const [from, to] = [list.indexOf(q.prompt.item), list.indexOf(q.answer)]
      expect(to).toBe((from + (q.prompt.next ? 1 : list.length - 1)) % list.length)
    }
  })
})

it('records results per game and per word', () => {
  let r = recordGame({}, 'colours', 'red', true)
  r = recordGame(r, 'colours', 'red', false)
  r = recordGame(r, 'time', '08:30', true)
  expect(r).toEqual({ colours: { red: { seen: 2, correct: 1 } }, time: { '08:30': { seen: 1, correct: 1 } } })
})
