import { openDB } from 'idb'
import { DB_NAME, DB_VERSION, KV_STORE, LEGACY_STORE } from './storageKeys'

let dbPromise

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        // 旧版本仅存放脚本，脚本功能已移除，直接删除整个遗留 store
        if (db.objectStoreNames.contains(LEGACY_STORE)) {
          db.deleteObjectStore(LEGACY_STORE)
        }
        if (!db.objectStoreNames.contains(KV_STORE)) {
          db.createObjectStore(KV_STORE)
        }
      },
    })
  }
  return dbPromise
}

export async function dbGet(key) {
  const db = await getDB()
  return db.get(KV_STORE, key)
}

export async function dbSet(key, value) {
  const db = await getDB()
  return db.put(KV_STORE, value, key)
}

export async function dbDel(key) {
  const db = await getDB()
  return db.delete(KV_STORE, key)
}

export async function dbKeys() {
  const db = await getDB()
  return db.getAllKeys(KV_STORE)
}

export async function dbEntries() {
  const db = await getDB()
  const keys = await db.getAllKeys(KV_STORE)
  const values = await Promise.all(keys.map(key => db.get(KV_STORE, key)))
  return keys.map((key, index) => [key, values[index]])
}

export async function dbClear() {
  const db = await getDB()
  return db.clear(KV_STORE)
}
