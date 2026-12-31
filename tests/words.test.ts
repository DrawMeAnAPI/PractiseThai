import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

interface Word {
  id: string; level: number; lesson: number; order: number
  thai: string; paiboon: string; spoken: string | null
  english: string; pos: string; group: string
  classifiers: string[]; confusableWith: string[]
  status: 'approved' | 'needsReview'
  speaker?: 'male' | 'female'; pair?: string
}

const words: Word[] = JSON.parse(readFileSync(new URL('../content/words.json', import.meta.url), 'utf8'))
const byId = new Map(words.map((w) => [w.id, w]))
const failing = (test: (w: Word) => boolean) => words.filter((w) => !test(w)).map((w) => `${w.id}: ${w.paiboon}`)

/** One valid original-Paiboon syllable, tones removed. */
const SYLLABLE = new RegExp(
  '^(dt|bp|ng|ch|[gkjdtbpmnyrlwsfh])?(r|l|w)?' +
  '(ia|ʉa|ua|aa|ii|ʉʉ|uu|ee|ɛɛ|oo|ɔɔ|əə|[aiʉueɛoɔə])' +
  '(ng|[ktpmniuos])?$',
)
const toneless = (p: string) => p.normalize('NFD').replace(/[\u0300-\u030c]/g, '').normalize('NFC')
const syllables = (w: Word) => [w.paiboon, w.spoken ?? ''].filter(Boolean).flatMap((p) => p.split(/[- ]/))

describe('words.json', () => {
  it('has every field filled in', () => {
    expect(failing((w) => [w.id, w.thai, w.paiboon, w.english, w.pos, w.group].every((f) => typeof f === 'string' && f.trim() === f && f !== '')
      && Array.isArray(w.classifiers) && Array.isArray(w.confusableWith)
      && ['approved', 'needsReview'].includes(w.status))).toEqual([])
  })

  it('has unique ids and a continuous order', () => {
    expect(byId.size).toBe(words.length)
    expect(words.map((w) => w.order)).toEqual(words.map((_, i) => i + 1))
  })

  it('keeps levels in order', () => {
    expect(words.map((w) => w.level)).toEqual(words.map((w) => w.level).sort())
  })

  it('writes Thai in Thai script', () => {
    expect(failing((w) => /^[\u0e00-\u0e7f.]+$/.test(w.thai))).toEqual([])
  })

  it('uses original Paiboon: no kh, th, ph, ŋ or ɯ', () => {
    expect(failing((w) => syllables(w).every((s) => !/kh|th|ph|ŋ|ɯ/.test(toneless(s))))).toEqual([])
  })

  it('only has valid Paiboon syllables', () => {
    expect(failing((w) => syllables(w).every((s) => SYLLABLE.test(toneless(s))))).toEqual([])
  })

  it('has at most one tone mark per syllable, on the first vowel letter', () => {
    expect(failing((w) => syllables(w).every((s) =>
      /^[^aiʉueɛoɔə]*[aiʉueɛoɔə][\u0300\u0301\u0302\u030c]?[^\u0300-\u030c]*$/.test(s.normalize('NFD'))))).toEqual([])
  })

  it('links confusable words both ways, and to real words', () => {
    expect(failing((w) => w.confusableWith.every((id) => id !== w.id && byId.get(id)?.confusableWith.includes(w.id)))).toEqual([])
  })

  it('never lets two words with the same Thai or English be offered together', () => {
    expect(failing((w) => words.every((o) => o === w || (o.thai !== w.thai && o.english !== w.english) || w.confusableWith.includes(o.id)))).toEqual([])
  })

  it('pairs male and female words both ways', () => {
    expect(failing((w) => !w.pair || (byId.get(w.pair)?.pair === w.id && byId.get(w.pair)?.speaker !== w.speaker))).toEqual([])
  })
})
