import { studyDay } from '../domain/progress'
import { readSaveData, type SaveData } from './store'

const APP = 'practise-thai'

export interface Backup {
  exportedAt: string
  data: SaveData
}

export function createBackup(data: SaveData, now: number): { name: string; text: string } {
  const backup = { app: APP, exportedAt: new Date(now).toISOString(), data }
  return { name: `practise-thai-${studyDay(now)}.json`, text: JSON.stringify(backup, null, 2) + '\n' }
}

/** Reads a file made by createBackup. Throws with a message for the learner when it isn't one. */
export function readBackup(text: string): Backup {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new Error('This file can’t be read. Choose a .json file exported from PractiseThai.')
  }
  const { app, exportedAt, data: saved } = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
  if (app !== APP || typeof exportedAt !== 'string' || Number.isNaN(Date.parse(exportedAt)))
    throw new Error('This file is not a PractiseThai export.')
  const data = readSaveData(saved)
  if (!data) throw new Error('This export is damaged, or comes from another version of the app.')
  return { exportedAt, data }
}
