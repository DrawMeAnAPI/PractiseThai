import { useCallback, useEffect, useState } from 'react'

function thaiVoice(): SpeechSynthesisVoice | undefined {
  if (!('speechSynthesis' in window)) return undefined
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith('th'))
  return voices.find((v) => v.localService) ?? voices[0]
}

/** Says Thai text with the browser's Thai voice. Null when there is none, so play buttons can be hidden. */
export function useThaiSpeech(): ((text: string) => void) | null {
  const [voice, setVoice] = useState(thaiVoice)

  useEffect(() => {
    if (!('speechSynthesis' in window)) return
    // Chrome loads its voices late.
    const update = () => setVoice(thaiVoice())
    update()
    speechSynthesis.addEventListener('voiceschanged', update)
    return () => speechSynthesis.removeEventListener('voiceschanged', update)
  }, [])

  const speak = useCallback(
    (text: string) => {
      if (!voice) return
      speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.voice = voice
      utterance.lang = 'th-TH'
      utterance.rate = 0.8
      speechSynthesis.speak(utterance)
    },
    [voice],
  )
  return voice ? speak : null
}

export function stopSpeech() {
  if ('speechSynthesis' in window) speechSynthesis.cancel()
}
