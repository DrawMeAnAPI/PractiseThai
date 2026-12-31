import { emptyData, readSaveData, type Store } from './store'

const KEY = 'practise-thai'

/** Saves in the browser. Tied to the address, hence the fixed port. */
export function browserStore(storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage): Store {
  return {
    load() {
      const raw = storage.getItem(KEY)
      if (raw === null) return emptyData()
      try {
        const data = readSaveData(JSON.parse(raw))
        if (data) return data
      } catch {
        // handled below
      }
      // Unreadable: start again, but keep the old data so it can be recovered.
      storage.setItem(`${KEY}.unreadable`, raw)
      return emptyData()
    },
    save(data) {
      storage.setItem(KEY, JSON.stringify(data))
    },
  }
}
