import { dbGet, dbSet } from './db'
import {
  MIGRATION_FLAG,
  MIGRATION_LOCK,
  TODO_KEY_PREFIX,
  USER_DATA_KEYS,
} from './storageKeys'

function parseStoredValue(raw) {
  try {
    return JSON.parse(raw)
  }
  catch {
    return raw
  }
}

function collectLocalStorageKeys() {
  const keys = new Set(USER_DATA_KEYS)
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (key && key.startsWith(TODO_KEY_PREFIX))
      keys.add(key)
  }
  return keys
}

export async function migrateLocalStorageToIndexedDb() {
  if (typeof localStorage === 'undefined')
    return

  try {
    const migrated = await dbGet(MIGRATION_FLAG)
    if (migrated)
      return

    // 廉价锁：即使多标签页同时迁移，迁移逻辑本身也是幂等的
    localStorage.setItem(MIGRATION_LOCK, String(Date.now()))

    const keys = collectLocalStorageKeys()
    for (const key of keys) {
      const raw = localStorage.getItem(key)
      if (raw === null)
        continue
      const existing = await dbGet(key)
      if (existing !== undefined)
        continue
      await dbSet(key, parseStoredValue(raw))
    }

    await dbSet(MIGRATION_FLAG, true)
  }
  catch (error) {
    console.error('[storage] migration failed:', error)
  }
  finally {
    localStorage.removeItem(MIGRATION_LOCK)
  }
}
