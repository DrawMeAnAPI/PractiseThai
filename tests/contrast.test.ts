import css from '../src/ui/styles.css?raw'
import { describe, expect, it } from 'vitest'

const blocks = [...css.matchAll(/:root \{([^}]*)\}/g)].map((m) => Object.fromEntries([...m[1].matchAll(/--([\w-]+): (#[0-9a-f]{6})/g)].map((v) => [v[1], v[2]])))

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (high + 0.05) / (low + 0.05)
}

/** Text colour, then the backgrounds it is used on. */
const pairs: [string, string[]][] = [
  ['ink', ['bg', 'surface', 'line', 'level-1-bg', 'level-2-bg', 'level-3-bg', 'good-bg', 'bad-bg']],
  ['quiet', ['bg', 'surface']],
  ['accent', ['bg', 'surface', 'level-1-bg', 'level-2-bg', 'level-3-bg']],
  ['on-accent', ['accent']],
  ['good', ['bg']],
  ['bad', ['bg', 'bad-bg']],
  ['level-1', ['bg', 'surface', 'level-1-bg']],
  ['level-2', ['bg', 'surface', 'level-2-bg']],
  ['level-3', ['bg', 'surface', 'level-3-bg']],
]

describe.each([['light', blocks[0]], ['dark', blocks[1]]] as const)('%s mode', (_, colours) => {
  it.each(pairs)('%s text is readable (WCAG AA)', (text, backgrounds) => {
    for (const b of backgrounds) expect(contrast(colours[text], colours[b]), `${text} on ${b}`).toBeGreaterThanOrEqual(4.5)
  })
})
