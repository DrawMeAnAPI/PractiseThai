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

const soundOf = (w: Word) => w.spoken ?? w.paiboon

/** Two words that can't be offered together: same sound, same writing, same or nearly same meaning. */
export function clash(a: Word, b: Word): boolean {
  return a.id === b.id || a.thai === b.thai || a.paiboon === b.paiboon || soundOf(a) === soundOf(b) || a.english === b.english
    || a.confusableWith.includes(b.id) || b.confusableWith.includes(a.id)
}

/**
 * The right word and 3 wrong ones, in random order.
 * Wrong ones come from the same group (family, food...), learned or not. When the group is too small:
 * learned words of the same type, then the nearest ones in the course. Other types only as a last resort
 * ("or not" and "yet" have almost no word of their type).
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
  const excluded = new Set([...used, ...(sentence.alsoFits ?? [])])
  const candidates = shuffle(words.filter((w) => w.status === 'approved' && !excluded.has(w.id) && !clash(w, target)), random)
  const position = new Map(words.map((w, i) => [w.id, i]))
  const distance = (w: Word) => Math.abs(position.get(w.id)! - position.get(target.id)!)
  const sameType = (w: Word) => w.pos === target.pos
  const known = (w: Word) => introduced.has(w.id)

  const group = candidates
    .filter((w) => w.group === target.group)
    .sort((a, b) => Number(sameType(b)) - Number(sameType(a)) || Number(known(b)) - Number(known(a)))
  const others = candidates.filter((w) => w.group !== target.group)
  const learnedThenNearest = (list: Word[]) => [
    ...list.filter(known),
    ...list.filter((w) => !known(w)).sort((a, b) => distance(a) - distance(b)),
  ]
  // Each list is only made when the ones before were not enough.
  const lists = [
    () => group,
    () => learnedThenNearest(others.filter(sameType)),
    () => learnedThenNearest(others.filter((w) => !sameType(w))),
  ]

  const picked: Word[] = [target]
  for (const list of lists) {
    if (picked.length === 4) break
    for (const w of list()) {
      if (picked.length === 4) break
      if (!picked.some((p) => clash(p, w))) picked.push(w)
    }
  }
  if (picked.length < 4) throw new Error(`${sentence.id}: not enough wrong choices`)
  return shuffle(picked, random)
}

/** The fixed wrong words of a sentence, for when the English can't settle which word is missing. */
export function fixedChoices(target: Word, sentence: Sentence, words: Word[], random: Random): Word[] | undefined {
  const fixed = sentence.choices?.map((id) => {
    const word = words.find((w) => w.id === id)
    if (!word) throw new Error(`${sentence.id}: unknown choice "${id}"`)
    return word
  })
  return fixed && shuffle([target, ...fixed], random)
}
