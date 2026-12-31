import { describe, expect, it } from 'vitest'
import { content } from '../src/content'
import { releasedWords } from '../src/domain/course'
import { makeExercise } from '../src/domain/exercise'
import { introduce } from '../src/domain/progress'
import type { Gender, Word } from '../src/domain/types'

const byId = new Map(content.words.map((w) => [w.id, w]))
const everything = new Set(content.words.map((w) => w.id))
const words = { male: releasedWords(content, 'male'), female: releasedWords(content, 'female') }

function make(word: Word, streak: number, { canListen = true, introduced = everything, shown = 0, gender = 'male' as Gender } = {}) {
  const progress = { ...introduce(0), streak, shown }
  return makeExercise({ word, progress, canListen, content, gender, words: words[gender], introduced, random: Math.random })
}

describe('exercise for each streak', () => {
  const eat = byId.get('eat')!

  it('shows the English until 2 correct answers in a row', () => {
    for (const streak of [0, 1]) expect(make(eat, streak)).toMatchObject({ kind: 'blank', hideEnglish: false })
  })

  it('makes the learner listen at 2, or keeps the first exercise without a Thai voice', () => {
    expect(make(eat, 2)).toMatchObject({ kind: 'listen' })
    expect(make(eat, 2, { canListen: false })).toMatchObject({ kind: 'blank', hideEnglish: false })
  })

  it('hides the English from 3, only for sentences with one possible answer', () => {
    for (const w of words.male) {
      for (const streak of [3, 4, 9]) {
        const e = make(w, streak, { shown: streak })
        expect(e.kind).toBe('blank')
        expect(e.hideEnglish, w.id).toBe(content.sentences.some((s) => s.word === w.id && s.alone))
        if (e.hideEnglish) expect(e.choices.map((c) => c.id).sort()).toEqual([w.id, ...e.sentence.alone!].sort())
      }
    }
  })

  it('keeps the English while a choice is a word not met yet', () => {
    expect(make(eat, 3, { introduced: new Set(['eat']) }).hideEnglish).toBe(false)
  })

  it('offers 4 meanings, none of them a word that sounds the same, whatever is already known', () => {
    for (const gender of ['male', 'female'] as const)
      for (const introduced of [everything, new Set<string>()])
        for (const w of words[gender]) {
          const { choices } = make(w, 2, { gender, introduced })
          expect(choices.length).toBe(4)
          expect(choices.filter((c) => c.id === w.id).length).toBe(1)
          expect(new Set(choices.map((c) => c.english)).size).toBe(4)
          expect(new Set(choices.map((c) => c.thai)).size, w.id).toBe(4)
          expect(new Set(choices.map((c) => c.paiboon)).size, w.id).toBe(4)
        }
  })
})

describe('sentences with one possible answer', () => {
  it('have 3 wrong words of the same type, not in the sentence and not nearly the same', () => {
    for (const s of content.sentences) {
      if (!s.alone) continue
      const target = byId.get(s.word)!
      expect(new Set(s.alone).size, s.id).toBe(3)
      for (const id of s.alone) {
        expect(byId.get(id)?.pos, `${s.id}: ${id}`).toBe(target.pos)
        expect([...s.tokens.split(' '), ...target.confusableWith, ...(s.alsoFits ?? [])], s.id).not.toContain(id)
      }
    }
  })
})
