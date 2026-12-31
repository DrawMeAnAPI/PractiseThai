import { describe, expect, it } from 'vitest'
import { content } from '../src/content'
import { makeChoices } from '../src/domain/choices'
import { orderedWords, releasedWords, SENTENCES_PER_WORD, sentencesOf } from '../src/domain/course'
import { resolveSentence, speakerOf } from '../src/domain/sentence'
import type { Gender } from '../src/domain/types'

const genders: Gender[] = ['male', 'female']
const byId = new Map(content.words.map((w) => [w.id, w]))
/** Repeatable random numbers. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('sentences', () => {
  it('never doubles a word by accident', () => {
    for (const s of content.sentences) {
      const parts = resolveSentence(s, 'male', content)
      parts.slice(1).forEach((p, i) => {
        const before = parts[i]
        if (p.kind !== 'word' || before.kind !== 'word') return
        // "ไปไปเที่ยว" and "ที่ที่ไหน". ไปรษณีย์ (post office) only looks like ไป (to go).
        const doubled = /^(ไป|ที่)$/.test(before.entry.thai) && p.entry.thai.startsWith(before.entry.thai) && p.entry.id !== 'post-office'
        expect(doubled || p.entry.thai === before.entry.thai, s.id).toBe(false)
      })
    }
  })

  it('teaches every word of Levels 1 and 2, for a man and for a woman', () => {
    const first = content.words.filter((w) => w.level <= 2).map((w) => w.id).sort()
    for (const gender of genders) expect(releasedWords(content, gender).map((w) => w.id).sort()).toEqual(first)
    expect(releasedWords(content, 'male').slice(0, 2).map((w) => w.id)).toEqual(['i-male', 'polite-male'])
    expect(releasedWords(content, 'female').slice(0, 2).map((w) => w.id)).toEqual(['i-female', 'polite-female'])
  })

  it('has exactly 3 different sentences per word, or none', () => {
    for (const word of content.words) {
      const own = sentencesOf(word, content)
      expect([0, SENTENCES_PER_WORD], word.id).toContain(own.length)
      expect(new Set(own.map((s) => s.tokens)).size, word.id).toBe(own.length)
    }
  })

  it('has unique ids, real words, English and no unapproved word', () => {
    expect(new Set(content.sentences.map((s) => s.id)).size).toBe(content.sentences.length)
    const ids = [...content.words, ...content.helpers].map((w) => w.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const s of content.sentences) {
      expect(byId.has(s.word), s.id).toBe(true)
      expect(s.english.trim(), s.id).not.toBe('')
      for (const gender of genders)
        for (const part of resolveSentence(s, gender, content))
          if (part.kind === 'word') expect(byId.get(part.entry.id)?.status ?? 'approved', s.id).toBe('approved')
    }
  })

  it('uses the gender tokens instead of a fixed "I" or polite word', () => {
    for (const s of content.sentences)
      expect(s.tokens.split(' ').filter((t) => /^(i|polite)-/.test(t)), s.id).toEqual([])
  })

  it('contains the word to guess exactly once', () => {
    for (const s of content.sentences)
      for (const gender of genders) {
        const word = byId.get(s.word)!
        const parts = resolveSentence(s, speakerOf(word, gender), content)
        expect(parts.filter((p) => p.kind === 'word' && p.entry.id === word.id).length, `${s.id} ${gender}`).toBe(1)
      }
  })
})

describe('choices', () => {
  const cases = genders.flatMap((gender) => {
    const words = orderedWords(content, gender)
    const released = releasedWords(content, gender)
    return [0, 5, 15, 30].flatMap((introducedCount) =>
      content.sentences.map((sentence) => {
        const target = byId.get(sentence.word)!
        const introduced = new Set(released.slice(0, introducedCount).map((w) => w.id))
        const used = resolveSentence(sentence, speakerOf(target, gender), content).flatMap((p) => (p.kind === 'word' ? [p.entry.id] : []))
        const run = (seed: number) => makeChoices({ target, sentence, used, words, introduced, random: seeded(seed) })
        return { name: `${sentence.id} ${gender} ${introducedCount}`, target, sentence, introduced, used, words, run }
      }),
    )
  })

  it('offers 4 different words, one of them correct', () => {
    for (const c of cases)
      for (const seed of [1, 2, 3]) {
        const choices = c.run(seed)
        expect(choices.length, c.name).toBe(4)
        for (const key of ['id', 'thai', 'paiboon', 'english'] as const)
          expect(new Set(choices.map((w) => w[key])).size, c.name).toBe(4)
        expect(choices.filter((w) => w.id === c.target.id).length, c.name).toBe(1)
      }
  })

  it('never offers a word that could also be right', () => {
    for (const c of cases.filter((c) => !c.sentence.choices)) {
      const wrong = c.run(7).filter((w) => w.id !== c.target.id)
      expect(wrong.filter((w) => c.target.confusableWith.includes(w.id) || c.sentence.alsoFits?.includes(w.id)), c.name).toEqual([])
      expect(wrong.every((w) => w.pos === c.target.pos), c.name).toBe(true)
    }
  })

  it('prefers words already introduced', () => {
    for (const c of cases.filter((c) => !c.sentence.choices)) {
      const available = c.words.filter(
        (w) => c.introduced.has(w.id) && w.pos === c.target.pos && w.id !== c.target.id && !c.target.confusableWith.includes(w.id)
          && !c.used.includes(w.id) && !c.sentence.alsoFits?.includes(w.id))
      // Two introduced words can clash with each other, so allow one less.
      const offered = c.run(3).filter((w) => c.introduced.has(w.id) && w.id !== c.target.id).length
      expect(offered, c.name).toBeGreaterThanOrEqual(Math.min(3, available.length) - (available.length ? 1 : 0))
    }
  })

  it('puts the right answer in every position', () => {
    const positions = new Set(Array.from({ length: 40 }, (_, i) => cases[20].run(i + 1).findIndex((w) => w.id === cases[20].target.id)))
    expect(positions.size).toBe(4)
  })
})
