import { useEffect, useRef } from 'react'

/** Page-wide shortcuts, by KeyboardEvent.key. */
export function useKeys(keys: Record<string, (() => void) | undefined>) {
  const latest = useRef(keys)
  useEffect(() => {
    latest.current = keys
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      // A button reached with Tab keeps its own Enter.
      if (e.key === 'Enter' && document.activeElement instanceof HTMLButtonElement) return
      const action = latest.current[e.key]
      if (!action) return
      e.preventDefault()
      action()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
