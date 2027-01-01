import colours from '../content/games/colours.json'
import days from '../content/games/days.json'
import dishes from '../content/games/dishes.json'
import food from '../content/games/food.json'
import months from '../content/games/months.json'
import emoji from '../content/emoji.json'
import fillers from '../content/fillers.json'
import helpers from '../content/helpers.json'
import lessons from '../content/lessons.json'
import level1 from '../content/sentences/level-1.json'
import level2 from '../content/sentences/level-2.json'
import level3 from '../content/sentences/level-3.json'
import words from '../content/words.json'
import order from '../content/order.json'
import type { GameContent } from './domain/games'
import type { Content } from './domain/types'

const pictures: Record<string, string> = { ...Object.fromEntries(food.map((f) => [f.word, f.emoji])), ...emoji }

export const content = {
  lessons,
  words: words.map((w) => ({ ...w, place: order.indexOf(w.id) + 1, filler: fillers.includes(w.id), emoji: pictures[w.id] })),
  helpers,
  sentences: [...level1, ...level2, ...level3],
} as Content

export const gameContent: GameContent = { colours, food, dishes, days, months }
