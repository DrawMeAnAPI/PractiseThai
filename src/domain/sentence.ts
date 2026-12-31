import type { Content, Gender, Helper, Sentence, Word } from './types'

const GENDER_TOKENS: Record<string, Record<Gender, string>> = {
  '{I}': { male: 'i-male', female: 'i-female' },
  '{polite}': { male: 'polite-male', female: 'polite-female' },
  '{politeQ}': { male: 'polite-male', female: 'polite-female-question' },
}

export type Part = { kind: 'word'; entry: Helper } | { kind: 'pause' }

/** "I (woman speaking)" is always said by a woman. Everything else is said by the learner. */
export function speakerOf(word: Word, learner: Gender): Gender {
  return word.speaker ?? learner
}

export function resolveSentence(sentence: Sentence, speaker: Gender, content: Content): Part[] {
  return sentence.tokens.split(' ').map((token): Part => {
    if (token === ',') return { kind: 'pause' }
    const id = GENDER_TOKENS[token]?.[speaker] ?? token
    const entry = content.words.find((w) => w.id === id) ?? content.helpers.find((h) => h.id === id)
    if (!entry) throw new Error(`${sentence.id}: unknown word "${token}"`)
    return { kind: 'word', entry }
  })
}

export function thaiText(parts: Part[]): string {
  return parts.map((p) => (p.kind === 'pause' ? ' ' : p.entry.thai)).join('')
}
