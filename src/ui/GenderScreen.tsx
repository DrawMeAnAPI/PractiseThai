import type { Gender } from '../domain/types'
import { useKeys } from './useKeys'

export function GenderScreen({ current, onChoose, onBack }: {
  current: Gender | null
  onChoose: (gender: Gender) => void
  onBack?: () => void
}) {
  useKeys({ '1': () => onChoose('male'), '2': () => onChoose('female'), Escape: onBack })
  return (
    <main className="screen centred">
      <h1>Are you male or female?</h1>
      <p className="quiet">Thai uses different words for “I” and for politeness. Your sentences will match.</p>
      <div className="gender">
        <button type="button" className="choice" aria-pressed={current === 'male'} onClick={() => onChoose('male')}>
          <kbd>1</kbd>
          <span className="choice-title">Male</span>
          <span className="thai-pair"><span className="paiboon">pǒm · kráp</span><span className="script" lang="th">ผม · ครับ</span></span>
        </button>
        <button type="button" className="choice" aria-pressed={current === 'female'} onClick={() => onChoose('female')}>
          <kbd>2</kbd>
          <span className="choice-title">Female</span>
          <span className="thai-pair"><span className="paiboon">chǎn · kâ</span><span className="script" lang="th">ฉัน · ค่ะ</span></span>
        </button>
      </div>
      {onBack && <button type="button" className="link" onClick={onBack}>Back</button>}
    </main>
  )
}
