import colours from '../content/games/colours.json'
import days from '../content/games/days.json'
import food from '../content/games/food.json'
import months from '../content/games/months.json'
import helpers from '../content/helpers.json'
import level1 from '../content/sentences/level-1.json'
import level2 from '../content/sentences/level-2.json'
import level3 from '../content/sentences/level-3.json'
import words from '../content/words.json'
import type { GameContent } from './domain/games'
import type { Content } from './domain/types'

export const content = { words, helpers, sentences: [...level1, ...level2, ...level3] } as Content

export const gameContent: GameContent = { colours, food, days, months }
