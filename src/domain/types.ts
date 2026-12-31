export type Gender = 'male' | 'female'

/** What is shown when a word is tapped. Helpers are used in sentences but not taught. */
export interface Helper {
  id: string
  thai: string
  paiboon: string
  spoken: string | null
  english: string
}

export interface Word extends Helper {
  level: number
  lesson: number
  order: number
  pos: string
  group: string
  classifiers: string[]
  confusableWith: string[]
  status: 'approved' | 'needsReview'
  /** Place when practising everything. `order` is the place in the lessons. */
  place: number
  /** Very common small word: one card and one question, then never the blank again. */
  filler?: boolean
  emoji?: string
  speaker?: Gender
  /** The word the other gender says instead. */
  pair?: string
}

export interface Sentence {
  id: string
  word: string
  /** Word ids separated by spaces. {I}, {polite} and {politeQ} depend on the speaker, a comma is a pause. */
  tokens: string
  english: string
  source: 'notes' | 'original'
  /** Fixed wrong choices, when the English alone can't settle it. */
  choices?: string[]
  /** Words that would also be right here, never offered. */
  alsoFits?: string[]
  /** 3 wrong words that don't fit even without the English: this sentence has one possible answer. */
  alone?: string[]
}

export interface Lesson {
  /** Level and lesson: "1.3". */
  id: string
  title: string
}

export interface Content {
  lessons: Lesson[]
  words: Word[]
  helpers: Helper[]
  sentences: Sentence[]
}
