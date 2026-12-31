import { describe, expect, it } from 'vitest'
import emoji from '../content/emoji.json'
import fillers from '../content/fillers.json'
import { content, gameContent } from '../src/content'
import { chosenWords, lessonId, toggleLessons } from '../src/domain/practice'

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
