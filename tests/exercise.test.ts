import { describe, expect, it } from 'vitest'
import { content } from '../src/content'
import { clash } from '../src/domain/choices'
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

  it('asks for the missing word until 2 correct answers in a row', () => {
    for (const streak of [0, 1]) expect(make(eat, streak).kind).toBe('blank')
  })

  it('makes the learner listen at 2, or keeps the first exercise without a Thai voice', () => {
    expect(make(eat, 2).kind).toBe('listen')
    expect(make(eat, 2, { canListen: false }).kind).toBe('blank')
  })

  it('takes turns from 3: the meaning in a Thai sentence, then the missing word, each with every sentence', () => {
    for (const streak of [3, 4, 9]) {
      const six = [4, 5, 6, 7, 8, 9].map((shown) => make(eat, streak, { shown }))
      expect(six.map((e) => e.kind)).toEqual(['meaning', 'blank', 'meaning', 'blank', 'meaning', 'blank'])
      expect(new Set(six.map((e) => e.kind + e.sentence.id)).size).toBe(6)
    }
  })

  it('offers 4 meanings, none of them a word that sounds the same, whatever is already known', () => {
    for (const gender of ['male', 'female'] as const)
      for (const introduced of [everything, new Set<string>()])
        for (const w of words[gender])
          for (const [streak, kind] of [[2, 'listen'], [3, 'meaning']] as const) {
            const e = make(w, streak, { gender, introduced })
            expect(e.kind).toBe(kind)
            expect(e.choices.length).toBe(4)
            expect(e.choices.filter((c) => c.id === w.id).length).toBe(1)
            for (const key of ['english', 'thai', 'paiboon'] as const) expect(new Set(e.choices.map((c) => c[key])).size, w.id).toBe(4)
          }
  })
})

describe('wrong answers', () => {
  /** Whether 3 of these words can be offered together. */
  const threeTogether = (list: Word[]) =>
    list.some((a, i) => list.slice(i + 1).some((b, j) => !clash(a, b) && list.slice(i + j + 2).some((c) => !clash(a, c) && !clash(b, c))))

  // shown 0, 1, 2 with streak 0 and 2: the 3 sentences. Streak 3: shown 0, 4, 2.
  const questions = [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2], [3, 0], [3, 4], [3, 2]]
  const cases = (['male', 'female'] as const).flatMap((gender) =>
    [0, 30, 200, 629].flatMap((count) => {
      const introduced = new Set(words[gender].slice(0, count).map((w) => w.id))
      return words[gender].flatMap((word) =>
        questions.map(([streak, shown]) => {
          const e = make(word, streak, { gender, introduced, shown })
          const inSentence = new Set(e.parts.flatMap((p) => (p.kind === 'word' ? [p.entry.id] : [])))
          const valid = words[gender].filter((w) => !clash(w, word) && !inSentence.has(w.id) && !e.sentence.alsoFits?.includes(w.id))
          return { name: `${e.sentence.id} ${e.kind} ${gender} ${count}`, word, e, introduced, valid, wrong: e.choices.filter((c) => c.id !== word.id) }
        }),
      )
    }),
  ).filter((c) => !(c.e.kind === 'blank' && c.e.sentence.choices))

  it('all come from the group when it has at least 3 valid other words', () => {
    let checked = 0
    for (const { name, word, valid, wrong } of cases) {
      if (!threeTogether(valid.filter((w) => w.group === word.group))) continue
      checked++
      if (wrong.some((w) => w.group !== word.group)) expect.fail(`${name}: ${wrong.map((w) => w.id)}`)
    }
    expect(checked).toBeGreaterThan(cases.length * 0.9)
  })

  it('are always valid, and of the same group or type while there are enough', () => {
    for (const { name, word, valid, wrong } of cases) {
      const related = (w: Word) => w.group === word.group || w.pos === word.pos
      const ok = wrong.length === 3 && wrong.every((w) => valid.includes(w)) && (wrong.every(related) || !threeTogether(valid.filter(related)))
      if (!ok) expect.fail(`${name}: ${wrong.map((w) => w.id)}`)
    }
  })

  it('outside the group, are words already learned before others', () => {
    let checked = 0
    for (const { name, word, valid, wrong, introduced } of cases) {
      if (!wrong.some((w) => w.group !== word.group && w.pos === word.pos && !introduced.has(w.id))) continue
      checked++
      // An unlearned word is only there when no other learned one could be added.
      const left = valid.filter((w) => w.group !== word.group && w.pos === word.pos && introduced.has(w.id) && !wrong.includes(w))
      if (!left.every((w) => wrong.some((x) => clash(w, x)))) expect.fail(`${name}: ${wrong.map((w) => w.id)}`)
    }
    expect(checked).toBeGreaterThan(0)
  })
})
