import { fixedChoices, makeChoices, type Random } from './choices'
import { sentencesOf } from './course'
import type { WordProgress } from './progress'
import { resolveSentence, speakerOf, type Part } from './sentence'
import type { Content, Gender, Sentence, Word } from './types'

/** From this streak: hear the word and pick its meaning. */
const LISTEN_STREAK = 2
/** From this streak: pick the meaning of a word in a sentence without English, or the missing word, in turn. */
const MEANING_STREAK = 3

export interface Exercise {
  /** blank: find the missing word. listen: hear the word, pick its meaning. meaning: read the sentence, pick its meaning. */
  kind: 'blank' | 'listen' | 'meaning'
  sentence: Sentence
  parts: Part[]
  choices: Word[]
}

/** The exercise gets harder as the streak grows. */
export function makeExercise(options: {
  word: Word
  progress: WordProgress
  /** A Thai voice is there, and the learner can listen now. */
  canListen: boolean
  content: Content
  gender: Gender
  /** All words, in course order. */
  words: Word[]
  introduced: Set<string>
  random: Random
}): Exercise {
  const { word, progress, canListen, content, gender, words, introduced, random } = options
  const own = sentencesOf(word, content)
  const sentence = own[progress.shown % own.length]
  const parts = resolveSentence(sentence, speakerOf(word, gender), content)
  const used = parts.flatMap((p) => (p.kind === 'word' ? [p.entry.id] : []))

  // 3 sentences and 2 kinds: over 6 answers, every sentence comes in both.
  const kind =
    progress.streak === LISTEN_STREAK && canListen ? 'listen'
    : progress.streak >= MEANING_STREAK && progress.shown % 2 === 0 ? 'meaning'
    : 'blank'

  const fixed = kind === 'blank' ? fixedChoices(word, sentence, words, random) : undefined
  return { kind, sentence, parts, choices: fixed ?? makeChoices({ target: word, sentence, used, words, introduced, random }) }
}
