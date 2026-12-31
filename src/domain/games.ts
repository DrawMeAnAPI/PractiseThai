import { shuffle, type Random } from './choices'
import { ALL_TIMES, formatClock, partOfDay, spokenTime, type ClockTime } from './clock'
import type { Content, Helper } from './types'

export type GameId = 'colours' | 'food' | 'time' | 'days' | 'months'

export interface GameContent {
  colours: { word: string; hex: string }[]
  food: { word: string; emoji: string; notWith?: string[] }[]
  /** Word ids, in calendar order. */
  days: { word: string; hex: string; colour: string }[]
  months: string[]
}

export type Picture = { kind: 'colour'; hex: string } | { kind: 'emoji'; emoji: string } | { kind: 'clock'; time: ClockTime }

/** One thing to learn in a game: a word, or a time made of several words. */
export interface GameItem extends Helper {
  picture: Picture | null
  /** The traditional colour of a day of the week. */
  tint?: Tint
  notWith: string[]
  /** Fruit, drink... Wrong answers of the same kind come first. */
  kind: string
}

export interface Tint { hex: string; name: string }

export type Prompt =
  | { kind: 'picture'; picture: Picture }
  | { kind: 'thai'; item: GameItem }
  | { kind: 'english'; text: string }
  | { kind: 'neighbour'; item: GameItem; next: boolean }

export interface Question {
  answer: GameItem
  prompt: Prompt
  choices: GameItem[]
  choicesAre: 'thai' | 'pictures'
}

export interface GameResult { seen: number; correct: number }
export type GameResults = Record<string, Record<string, GameResult>>

export const QUESTIONS_PER_ROUND = 10

export const GAMES: { id: GameId; title: string; about: string }[] = [
  { id: 'colours', title: 'Colours', about: 'Match colours and words' },
  { id: 'food', title: 'Food', about: 'Match pictures and words' },
  { id: 'time', title: 'Time', about: 'Read the clock the spoken Thai way' },
  { id: 'days', title: 'Days', about: 'Yesterday, today, tomorrow' },
  { id: 'months', title: 'Months', about: 'What comes before and after' },
]

export function gameItems(game: GameId, content: Content, games: GameContent): GameItem[] {
  const find = (id: string): Helper => {
    const entry = content.words.find((w) => w.id === id) ?? content.helpers.find((h) => h.id === id)
    if (!entry) throw new Error(`${game}: unknown word "${id}"`)
    return entry
  }
  const item = (id: string, picture: Picture | null, notWith: string[] = []): GameItem => {
    const { thai, paiboon, spoken, english } = find(id)
    const word = content.words.find((w) => w.id === id)
    const kind = word?.group === 'dish' ? 'food' : (word?.group ?? game)
    return { id, thai, paiboon, spoken, english, picture, notWith: [...notWith, ...(word?.confusableWith ?? [])], kind }
  }
  switch (game) {
    case 'colours':
      return games.colours.map((c) => item(c.word, { kind: 'colour', hex: c.hex }))
    case 'food':
      return games.food.map((f) => item(f.word, { kind: 'emoji', emoji: f.emoji }, f.notWith))
    case 'days':
      return games.days.map((d) => ({ ...item(d.word, null), tint: { hex: d.hex, name: d.colour } }))
    case 'months':
      return games.months.map((id) => item(id, null))
    case 'time':
      return ALL_TIMES.map((time) => {
        const words = spokenTime(time).map(find)
        return {
          id: `${String(time.hour).padStart(2, '0')}:${String(time.minute).padStart(2, '0')}`,
          thai: words.map((w) => w.thai).join(''),
          paiboon: words.map((w) => w.paiboon).join(' '),
          spoken: null,
          english: `${formatClock(time)} ${partOfDay(time.hour)}`,
          picture: { kind: 'clock', time },
          notWith: [],
          kind: game,
        }
      })
  }
}

/** Times worth hesitating about: same clock face, same number in Thai, or one hour away. */
function similarTimes(answer: GameItem, items: GameItem[]): GameItem[] {
  if (answer.picture?.kind !== 'clock') return []
  const { hour, minute } = answer.picture.time
  const numbers = (t: ClockTime) => spokenTime(t).filter((id) => !/^(oclock|half|morning|afternoon|evening)/.test(id)).join()
  return items.filter((i) => {
    if (i === answer || i.picture?.kind !== 'clock' || i.picture.time.minute !== minute) return false
    const other = i.picture.time
    const apart = Math.abs(other.hour - hour)
    return apart % 12 === 0 || apart === 1 || apart === 23 || numbers(other) === numbers({ hour, minute })
  })
}

/** `include` is always offered, `exclude` never. */
export function makeGameChoices(
  answer: GameItem,
  items: GameItem[],
  random: Random,
  { include = [], exclude = [] }: { include?: GameItem[]; exclude?: GameItem[] } = {},
): GameItem[] {
  const similar = similarTimes(answer, items)
  const others = shuffle(items.filter((i) => !similar.includes(i)), random)
  const sameKind = (i: GameItem) => i.kind === answer.kind
  const pool = [...include, ...shuffle(similar, random), ...others.filter(sameKind), ...others.filter((i) => !sameKind(i))]
    .filter((i) => !exclude.includes(i))
  const picked = [answer]
  for (const i of pool) {
    if (picked.length === 4) break
    if (picked.every((p) => p.id !== i.id && p.thai !== i.thai && !p.notWith.includes(i.id) && !i.notWith.includes(p.id))) picked.push(i)
  }
  return shuffle(picked, random)
}

/** A round of 10: half of each question type, in random order, never the same answer twice in a row. */
export function makeRound(game: GameId, items: GameItem[], random: Random): Question[] {
  const half = QUESTIONS_PER_ROUND / 2
  const calendar = game === 'days' || game === 'months'
  const first = shuffle(items, random).slice(0, half).map((answer): Question => ({
    answer,
    prompt: calendar || !answer.picture ? { kind: 'english', text: answer.english } : { kind: 'picture', picture: answer.picture },
    choices: makeGameChoices(answer, items, random),
    choicesAre: 'thai',
  }))
  const second = shuffle(items, random).slice(0, half).map((item): Question => {
    if (!calendar) return { answer: item, prompt: { kind: 'thai', item }, choices: makeGameChoices(item, items, random), choicesAre: 'pictures' }
    const next = random() < 0.5
    const neighbour = (step: number) => items[(items.indexOf(item) + step + items.length) % items.length]
    const [answer, opposite] = next ? [neighbour(1), neighbour(-1)] : [neighbour(-1), neighbour(1)]
    const choices = makeGameChoices(answer, items, random, { include: [opposite], exclude: [item] })
    return { answer, prompt: { kind: 'neighbour', item, next }, choices, choicesAre: 'thai' }
  })
  return spread(shuffle([...first, ...second], random))
}

/** Moves questions so that two in a row never have the same answer. */
function spread(questions: Question[]): Question[] {
  const left = [...questions]
  const out: Question[] = []
  while (left.length > 0) {
    const last = out.at(-1)?.answer.id
    const count = (id: string) => left.filter((q) => q.answer.id === id).length
    const allowed = left.filter((q) => q.answer.id !== last)
    // An answer that is left more often than the others must go first, or its copies end up together.
    const urgent = allowed.find((q) => count(q.answer.id) > left.length / 2)
    const pick = urgent ?? allowed[0] ?? left[0]
    out.push(pick)
    left.splice(left.indexOf(pick), 1)
  }
  return out
}

export function recordGame(results: GameResults, game: GameId, item: string, correct: boolean): GameResults {
  const before = results[game]?.[item] ?? { seen: 0, correct: 0 }
  return { ...results, [game]: { ...results[game], [item]: { seen: before.seen + 1, correct: before.correct + (correct ? 1 : 0) } } }
}
