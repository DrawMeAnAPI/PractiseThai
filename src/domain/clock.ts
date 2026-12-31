export interface ClockTime {
  /** 0 to 23 */
  hour: number
  minute: 0 | 30
}

const NUMBERS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven']
const number = (n: number) => NUMBERS[n - 1]

/**
 * A time in the spoken 6-hour system, as word ids.
 * With "half", the part of the day is dropped after moong (แปดโมงครึ่ง), so 6:30 sounds the same morning and evening.
 */
export function spokenTime({ hour, minute }: ClockTime): string[] {
  const half = minute === 30 ? ['half'] : []
  const partOfDay = (word: string) => (half.length ? half : [word])
  if (hour === 0) return ['midnight', ...half]
  if (hour <= 5) return ['oclock-night', number(hour), ...half]
  if (hour <= 11) return [number(hour), 'oclock-day', ...partOfDay('morning')]
  if (hour === 12) return ['noon', ...half]
  if (hour === 13) return ['afternoon', 'oclock-day', ...half]
  if (hour <= 15) return ['afternoon', number(hour - 12), 'oclock-day', ...half]
  if (hour <= 18) return [number(hour - 12), 'oclock-day', ...partOfDay('evening')]
  return [number(hour - 18), 'oclock-evening', ...half]
}

/** Shown with every clock: 8:00 alone could be morning or evening. */
export function partOfDay({ hour, minute }: ClockTime): string {
  if (minute === 0 && hour === 0) return 'midnight'
  if (minute === 0 && hour === 12) return 'noon'
  if (hour < 6 || hour >= 19) return 'at night'
  if (hour < 12) return 'in the morning'
  if (hour < 16) return 'in the afternoon'
  return 'in the evening'
}

export const formatClock = ({ hour, minute }: ClockTime) => `${hour % 12 || 12}:${String(minute).padStart(2, '0')}`

/** "8:00 in the morning", but only "noon" and "midnight". */
export function describeTime(time: ClockTime): string {
  const part = partOfDay(time)
  return part === 'noon' || part === 'midnight' ? part : `${formatClock(time)} ${part}`
}

/** Every hour and half hour, except 6:30. */
export const ALL_TIMES: ClockTime[] = Array.from({ length: 48 }, (_, i): ClockTime => ({ hour: Math.floor(i / 2), minute: i % 2 ? 30 : 0 }))
  .filter((t) => !(t.minute === 30 && t.hour % 12 === 6))
