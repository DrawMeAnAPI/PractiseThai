import type { Sentence, Word } from './types'

export type Random = () => number

export function shuffle<T>(items: T[], random: Random): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/**
 * The right word and 3 wrong ones, in random order.
 * Wrong ones are the same type of word: already introduced first, then the next ones in the course.
 */
export function makeChoices(options: {
  target: Word
  sentence: Sentence
  /** Ids of the words in the sentence. */
  used: string[]
  /** All words, in course order. */
  words: Word[]
  introduced: Set<string>
  random: Random
}): Word[] {
  const { target, sentence, used, words, introduced, random } = options

  if (sentence.choices) {
    const fixed = sentence.choices.map((id) => {
      const word = words.find((w) => w.id === id)
      if (!word) throw new Error(`${sentence.id}: unknown choice "${id}"`)
      return word
    })
    return shuffle([target, ...fixed], random)
  }

  const excluded = new Set([target.id, ...target.confusableWith, ...used, ...(sentence.alsoFits ?? [])])
  const candidates = words.filter((w) => w.status === 'approved' && w.pos === target.pos && !excluded.has(w.id))
  const position = new Map(words.map((w, i) => [w.id, i]))
  const distance = (w: Word) => Math.abs(position.get(w.id)! - position.get(target.id)!)
  const sameGroupFirst = (a: Word, b: Word) => Number(b.group === target.group) - Number(a.group === target.group)

  const known = shuffle(candidates.filter((w) => introduced.has(w.id)), random).sort(sameGroupFirst)
  const upcoming = candidates
    .filter((w) => !introduced.has(w.id))
    .sort((a, b) => sameGroupFirst(a, b) || distance(a) - distance(b))

  const picked: Word[] = [target]
  for (const w of [...known, ...upcoming]) {
    if (picked.length === 4) break
    const clashes = picked.some((p) => p.paiboon === w.paiboon || p.english === w.english || p.confusableWith.includes(w.id))
    if (!clashes) picked.push(w)
  }
  if (picked.length < 4) throw new Error(`${sentence.id}: not enough wrong choices`)
  return shuffle(picked, random)
}

/**
 * For a word that is only heard: 3 other meanings, of the same type of word when possible.
 * Never a word that sounds the same or means nearly the same.
 */
export function makeMeaningChoices(target: Word, words: Word[], introduced: Set<string>, random: Random): Word[] {
  const rank = (w: Word) => Number(!introduced.has(w.id)) * 4 + Number(w.pos !== target.pos) * 2 + Number(w.group !== target.group)
  const sameSound = (a: Word, b: Word) => a.thai === b.thai || a.paiboon === b.paiboon || (a.spoken ?? a.paiboon) === (b.spoken ?? b.paiboon)
  const candidates = shuffle(words.filter((w) => w.status === 'approved' && !w.filler), random).sort((a, b) => rank(a) - rank(b))
  const picked: Word[] = [target]
  for (const w of candidates) {
    if (picked.length === 4) break
    const clashes = picked.some((p) => p.id === w.id || p.english === w.english || sameSound(p, w) || p.confusableWith.includes(w.id) || w.confusableWith.includes(p.id))
    if (!clashes) picked.push(w)
  }
  return shuffle(picked, random)
}
