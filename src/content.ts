import helpers from '../content/helpers.json'
import level1 from '../content/sentences/level-1.json'
import words from '../content/words.json'
import type { Content } from './domain/types'

export const content = { words, helpers, sentences: [...level1] } as Content
