import { shuffle, type Random } from './choices'
import type { GameItem } from './games'

/** "สามสิบเอ็ด": the numbers of a date, as word ids. After ten, "one" has its own form. */
export function spokenNumber(n: number): string[] {
  const names = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
  if (n <= 9) return [names[n - 1]]
  const unit = n % 10 === 0 ? [] : [n % 10 === 1 ? 'one-after-ten' : names[(n % 10) - 1]]
  const tens = Math.floor(n / 10)
  return [...(tens === 1 ? ['ten'] : tens === 2 ? ['twenty'] : [names[tens - 1], 'ten']), ...unit]
}

export const daysInMonth = (month: number, year: number) => new Date(year, month + 1, 0).getDate()

/** The weekday, the number and the month of a date. */
type Parts = [GameItem, GameItem, GameItem]

export function makeDate([weekday, number, month]: Parts): GameItem {
  return {
    id: [weekday.id, number.id, month.id].join(' '),
    thai: weekday.thai + 'ที่' + number.thai + month.thai,
    paiboon: `${weekday.paiboon} tîi ${number.paiboon} ${month.paiboon}`.normalize('NFC'),
    spoken: null,
    english: `${weekday.english} ${number.english} ${month.english}`,
    picture: null,
    notWith: [],
    kind: 'date',
    saveAs: 'dates',
    parts: [weekday, number, month],
  }
}

/** The parts of a date that change between the answers: [weekday, number], [weekday, month] or [number, month]. */
const PAIRS = [[0, 1], [0, 2], [1, 2]]

export interface DateQuestion { answer: GameItem; choices: GameItem[] }

/**
 * Real dates of this year, each in another month.
 * Two parts change, in all 4 combinations: no answer looks more like the others, so none can be guessed from that.
 */
export function makeDateQuestions(items: GameItem[], count: number, year: number, random: Random): DateQuestion[] {
  const of = (kind: string) => items.filter((i) => i.kind === kind)
  const [weekdays, numbers, months] = [of('weekday'), of('number'), of('month')]
  const other = (list: GameItem[], item: GameItem) => shuffle(list.filter((i) => i !== item), random)[0]

  return shuffle(months, random).slice(0, count).map((month, i) => {
    const m = months.indexOf(month)
    const n = Math.floor(random() * daysInMonth(m, year))
    // weekdays start on Monday, getDay() on Sunday.
    const weekday = weekdays[(new Date(year, m, n + 1).getDay() + 6) % 7]
    const answer: Parts = [weekday, numbers[n], month]

    const pair = PAIRS[i % PAIRS.length]
    const swapMonth = other(months.filter((_, k) => daysInMonth(k, year) > n), month)
    const shortest = pair.includes(2) ? Math.min(daysInMonth(m, year), daysInMonth(months.indexOf(swapMonth), year)) : daysInMonth(m, year)
    const swap: Parts = [other(weekdays, weekday), other(numbers.slice(0, shortest), numbers[n]), swapMonth]
    const choices = [[], [pair[0]], [pair[1]], pair].map((changed) => makeDate(answer.map((p, k) => (changed.includes(k) ? swap[k] : p)) as Parts))
    return { answer: choices[0], choices: shuffle(choices, random) }
  })
}
