import { makeChoices, makeMeaningChoices, shuffle, type Random } from './choices'
import { sentencesOf } from './course'
import type { WordProgress } from './progress'
import { resolveSentence, speakerOf, type Part } from './sentence'
import type { Content, Gender, Sentence, Word } from './types'

/** From this streak: hear the word and pick its meaning. */
const LISTEN_STREAK = 2
/** From this streak: the English comes only after the answer. */
const HIDE_ENGLISH_STREAK = 3

export interface Exercise {
  kind: 'blank' | 'listen'
  sentence: Sentence
  parts: Part[]
  choices: Word[]
  hideEnglish: boolean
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
  const nth = (list: Sentence[]) => list[progress.shown % list.length]
  const parts = (sentence: Sentence) => resolveSentence(sentence, speakerOf(word, gender), content)

  if (progress.streak === LISTEN_STREAK && canListen) {
    const sentence = nth(own)
    return { kind: 'listen', sentence, parts: parts(sentence), choices: makeMeaningChoices(word, words, introduced, random), hideEnglish: true }
  }

  if (progress.streak >= HIDE_ENGLISH_STREAK) {
    // Only fair when all the choices are words already met.
    const clear = own.filter((s) => s.alone?.every((id) => introduced.has(id)))
    if (clear.length > 0) {
      const sentence = nth(clear)
      const wrong = words.filter((w) => sentence.alone!.includes(w.id))
      return { kind: 'blank', sentence, parts: parts(sentence), choices: shuffle([word, ...wrong], random), hideEnglish: true }
    }
  }

  const sentence = nth(own)
  const resolved = parts(sentence)
  const used = resolved.flatMap((p) => (p.kind === 'word' ? [p.entry.id] : []))
  return {
    kind: 'blank',
    sentence,
    parts: resolved,
    choices: makeChoices({ target: word, sentence, used, words, introduced, random }),
    hideEnglish: false,
  }
}
