import { shuffle, type Random } from './choices'
import { ALL_TIMES, describeTime, spokenTime, type ClockTime } from './clock'
import { makeDateQuestions, spokenNumber } from './dates'
import type { Content, Helper } from './types'

export type GameId = 'colours' | 'food' | 'dishes' | 'time' | 'dates'

export interface GameContent {
  colours: { word: string; hex: string }[]
  food: { word: string; emoji: string; notWith?: string[] }[]
  /** Dishes of the word list, or only known by this game. The description is the question. */
  dishes: ({ kind: string; name: string; description: string; notWith?: string[] } & ({ word: string } | { id: string; thai: string; paiboon: string }))[]
  /** Word ids, in calendar order. */
  days: { word: string; hex: string; colour: string }[]
  months: string[]
}

export type Picture = { kind: 'colour'; hex: string } | { kind: 'emoji'; emoji: string } | { kind: 'clock'; time: ClockTime }

/** One thing to learn in a game: a word, or a time made of several words. */
export interface GameItem extends Helper {
  picture: Picture | null
  /** English name of a dish. Not shown in the question: it often sounds like the Thai. */
  name?: string
  /** The traditional colour of a day of the week. */
  tint?: Tint
  notWith: string[]
  /** Fruit, drink... Wrong answers of the same kind come first. */
  kind: string
  /** Where its results are saved. */
  saveAs: string
  /** A date: its weekday, number and month. Results are saved for these. */
  parts?: GameItem[]
}

export interface Tint { hex: string; name: string }

export type Prompt =
  | { kind: 'picture'; picture: Picture }
  | { kind: 'thai'; item: GameItem }
  | { kind: 'english'; text: string }

export interface Question {
  answer: GameItem
  prompt: Prompt
  choices: GameItem[]
  choicesAre: 'thai' | 'pictures' | 'english'
}

export interface GameResult { seen: number; correct: number }
export type GameResults = Record<string, Record<string, GameResult>>

export const QUESTIONS_PER_ROUND = 10

export const GAMES: { id: GameId; title: string; about: string }[] = [
  { id: 'colours', title: 'Colours', about: 'Match colours and words' },
  { id: 'food', title: 'Food', about: 'Match pictures and words' },
  { id: 'dishes', title: 'Thai dishes', about: 'Match dishes and what they are' },
  { id: 'time', title: 'Time', about: 'Read the clock the spoken Thai way' },
  { id: 'dates', title: 'Dates', about: 'Day, number and month together' },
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
    return { id, thai, paiboon, spoken, english, picture, notWith: [...notWith, ...(word?.confusableWith ?? [])], kind, saveAs: game }
  }
  switch (game) {
    case 'colours':
      return games.colours.map((c) => item(c.word, { kind: 'colour', hex: c.hex }))
    case 'food':
      return games.food.map((f) => item(f.word, { kind: 'emoji', emoji: f.emoji }, f.notWith))
    case 'dishes':
      // The descriptions tell apart words that the sentences can't (green and red curry), so only notWith counts here.
      return games.dishes.map(({ kind, name, description, notWith = [], ...dish }) => {
        const { id, thai, paiboon } = 'word' in dish ? find(dish.word) : dish
        return { id, thai, paiboon, spoken: null, name, english: description, picture: null, notWith, kind, saveAs: game }
      })
    case 'dates':
      return [
        ...games.days.map((d) => ({ ...item(d.word, null), tint: { hex: d.hex, name: d.colour }, saveAs: 'days' })),
        ...games.months.map((id) => ({ ...item(id, null), saveAs: 'months' })),
        ...Array.from({ length: 31 }, (_, i): GameItem => {
          const words = spokenNumber(i + 1).map(find)
          return {
            id: String(i + 1),
            thai: words.map((w) => w.thai).join(''),
            paiboon: words.map((w) => w.paiboon).join('-'),
            spoken: null,
            english: String(i + 1),
            picture: null,
            notWith: [],
            kind: 'number',
            saveAs: 'numbers',
          }
        }),
      ]
    case 'time':
      return ALL_TIMES.map((time) => {
        const words = spokenTime(time).map(find)
        return {
          id: `${String(time.hour).padStart(2, '0')}:${String(time.minute).padStart(2, '0')}`,
          thai: words.map((w) => w.thai).join(''),
          paiboon: words.map((w) => w.paiboon).join(' '),
          spoken: null,
          english: describeTime(time),
          picture: { kind: 'clock', time },
          notWith: [],
          kind: game,
          saveAs: game,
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

export function makeGameChoices(answer: GameItem, items: GameItem[], random: Random): GameItem[] {
  const similar = similarTimes(answer, items)
  const others = shuffle(items.filter((i) => !similar.includes(i)), random)
  const sameKind = (i: GameItem) => i.kind === answer.kind
  const pool = [...shuffle(similar, random), ...others.filter(sameKind), ...others.filter((i) => !sameKind(i))]
  const picked = [answer]
  for (const i of pool) {
    if (picked.length === 4) break
    if (picked.every((p) => p.id !== i.id && p.thai !== i.thai && !p.notWith.includes(i.id) && !i.notWith.includes(p.id))) picked.push(i)
  }
  return shuffle(picked, random)
}

/** A round of 10: half from a picture or English to Thai, half from Thai, never the same answer twice in a row. */
export function makeRound(game: GameId, items: GameItem[], random: Random, year = new Date().getFullYear()): Question[] {
  const half = QUESTIONS_PER_ROUND / 2
  const withChoices = (answer: GameItem) => ({ answer, choices: makeGameChoices(answer, items, random) })
  const draw = () => shuffle(items, random).slice(0, half).map(withChoices)
  const dates = game === 'dates' ? makeDateQuestions(items, QUESTIONS_PER_ROUND, year, random) : null

  const toThai = (dates?.slice(0, half) ?? draw()).map(({ answer, choices }): Question => ({
    answer,
    prompt: answer.picture ? { kind: 'picture', picture: answer.picture } : { kind: 'english', text: answer.english },
    choices,
    choicesAre: 'thai',
  }))
  const fromThai = (dates?.slice(half) ?? draw()).map(({ answer, choices }): Question => ({
    answer,
    prompt: { kind: 'thai', item: answer },
    choices,
    choicesAre: answer.picture ? 'pictures' : 'english',
  }))
  return spread(shuffle([...toThai, ...fromThai], random))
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

function recordItem(results: GameResults, { saveAs, id }: GameItem, correct: boolean): GameResults {
  const before = results[saveAs]?.[id] ?? { seen: 0, correct: 0 }
  return { ...results, [saveAs]: { ...results[saveAs], [id]: { seen: before.seen + 1, correct: before.correct + (correct ? 1 : 0) } } }
}

/** For a date, only the parts that changed between the answers were really asked. */
export function recordGame(results: GameResults, { answer, choices }: Pick<Question, 'answer' | 'choices'>, picked: GameItem): GameResults {
  if (!answer.parts) return recordItem(results, answer, picked.id === answer.id)
  return answer.parts.reduce((all, part, i) => {
    const asked = choices.some((c) => c.parts![i].id !== part.id)
    return asked ? recordItem(all, part, picked.parts![i].id === part.id) : all
  }, results)
}
