import { describe, expect, it } from 'vitest'
import emoji from '../content/emoji.json'
import fillers from '../content/fillers.json'
import { content, gameContent } from '../src/content'
import { chosenLevel, chosenWords, lessonId, lessonsOfLevel, levelsOf, toggleLessons } from '../src/domain/practice'

const lessons = content.lessons.map((l) => l.id)
const ids = new Set(content.words.map((w) => w.id))

describe('lessons', () => {
  it('cover every word, and none is empty', () => {
    expect([...new Set(content.words.map(lessonId))].sort()).toEqual(lessons)
    expect(content.lessons.every((l) => l.title)).toBe(true)
  })

  it('can be chosen one by one, by level, or all', () => {
    const level2 = lessons.filter((l) => l.startsWith('2.'))
    expect(toggleLessons(undefined, ['1.3'], lessons)).toEqual(['1.3'])
    expect(toggleLessons(['1.3'], level2, lessons)).toEqual(['1.3', ...level2])
    expect(toggleLessons(['1.3', ...level2], level2, lessons)).toEqual(['1.3'])
    // Nothing or everything chosen: practise everything.
    expect(toggleLessons(['1.3'], ['1.3'], lessons)).toBeUndefined()
    expect(toggleLessons(lessons.slice(1), ['1.1'], lessons)).toBeUndefined()
    expect(chosenWords(content.words, undefined)).toBe(content.words)
    expect(chosenWords(content.words, ['1.3', '2.2']).every((w) => ['1.3', '2.2'].includes(lessonId(w)))).toBe(true)
  })
})

describe('levels', () => {
  it('are the 3 levels, and choosing one practises only its words', () => {
    expect(levelsOf(content.lessons)).toEqual(['1', '2', '3'])
    for (const level of ['1', '2', '3']) {
      const own = lessonsOfLevel(content.lessons, level).map((l) => l.id)
      expect(chosenLevel(content.lessons, own)).toBe(level)
      expect(chosenWords(content.words, own)).toEqual(content.words.filter((w) => String(w.level) === level))
    }
  })

  it('are not chosen when everything, one lesson or a mix is', () => {
    const level2 = lessons.filter((l) => l.startsWith('2.'))
    for (const chosen of [undefined, ['2.1'], [...level2, '1.1']]) expect(chosenLevel(content.lessons, chosen)).toBeUndefined()
  })
})

describe('word lists', () => {
  it('never give two words the same picture, on the cards or in the games', () => {
    const cards = content.words.flatMap((w) => (w.emoji ? [w.emoji] : []))
    expect(cards.filter((e, i) => cards.indexOf(e) !== i)).toEqual([])
    for (const f of gameContent.food) expect(content.words.find((w) => w.id === f.word)?.emoji).toBe(f.emoji)
  })

  it('only name real words', () => {
    expect([...fillers, ...Object.keys(emoji)].filter((id) => !ids.has(id))).toEqual([])
  })
})

describe('sentences', () => {
  it('end questions with the question form of the polite word', () => {
    const asks = ['question-word', 'what', 'where', 'who', 'which', 'when', 'how', 'how-much', 'how-many', 'yet', 'or-not']
    const wrong = content.sentences.filter((s) => {
      const t = s.tokens.split(' ')
      const counted = t.at(-1) === '{polite}' && s.english.endsWith('?') && ['how-many', 'which'].includes(t.at(-3)!)
      return counted || t.some((x, i) => x === '{polite}' && asks.includes(t[i - 1]))
    })
    expect(wrong.map((s) => s.id)).toEqual([])
  })

  it('never make the learner a mother, a father, or a skirt wearer: {I} can be a man or a woman', () => {
    const wrong = content.sentences.filter((s) => /\{I\} be (mother|father)\b|\{I\} .*\bwear skirt\b/.test(s.tokens))
    expect(wrong.map((s) => s.id)).toEqual([])
  })
})
