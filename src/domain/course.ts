import type { Content, Gender, Sentence, Word } from './types'

export const SENTENCES_PER_WORD = 3

export function sentencesOf(word: Word, content: Content): Sentence[] {
  return content.sentences.filter((s) => s.word === word.id)
}

/**
 * Words in teaching order for this learner. A woman learns ฉัน and ค่ะ first,
 * a man ผม and ครับ, so paired words swap places.
 */
export function orderedWords(content: Content, gender: Gender): Word[] {
  const sorted = [...content.words].sort((a, b) => a.order - b.order)
  if (gender === 'male') return sorted
  const byId = new Map(sorted.map((w) => [w.id, w]))
  return sorted.map((w) => (w.pair && byId.get(w.pair)) || w)
}

/** Words ready to be taught: approved, with all their sentences. */
export function releasedWords(content: Content, gender: Gender): Word[] {
  return orderedWords(content, gender).filter(
    (w) => w.status === 'approved' && sentencesOf(w, content).length >= SENTENCES_PER_WORD,
  )
}
