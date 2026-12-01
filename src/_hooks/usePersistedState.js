import { nextTick, ref, watch } from 'vue'
import { postBroadcast, subscribeBroadcast } from '@/_utils/broadcast'
import { dbGet, dbSet } from '@/_utils/db'

const DEBOUNCE_DELAY = 200

const entries = new Map()
const pendingTimers = new Map()

function clone(value) {
  if (value === undefined || value === null)
    return value
  if (typeof value !== 'object')
    return value
  try {
    return JSON.parse(JSON.stringify(value))
  }
  catch {
    return value
  }
}

async function persistKey(key) {
  pendingTimers.delete(key)
  const entry = entries.get(key)
  if (!entry)
    return
  const value = clone(entry.state.value)
  try {
    await dbSet(key, value)
  }
  catch (error) {
    console.error('[storage] persist failed:', key, error)
    return
  }
  postBroadcast({ type: 'changed', key })
}

function schedulePersist(key) {
  clearTimeout(pendingTimers.get(key))
  pendingTimers.set(key, setTimeout(() => persistKey(key), DEBOUNCE_DELAY))
}

async function hydrateEntry(key, entry) {
  try {
    const stored = await dbGet(key)
    entry.hydrated = true
    // 用户已在加载完成前修改，保留用户的值
    if (stored === undefined || entry.dirty)
      return
    entry.suppress = true
    entry.state.value = stored
    await nextTick()
  }
  catch (error) {
    console.error('[storage] hydrate failed:', key, error)
  }
  finally {
    entry.suppress = false
  }
}

export function usePersistedState(key, defaultValue = null) {
  let entry = entries.get(key)
  if (!entry) {
    entry = {
      state: ref(clone(defaultValue)),
      defaultValue,
      suppress: false,
      dirty: false,
      hydrated: false,
    }
    entries.set(key, entry)
    watch(
      entry.state,
      () => {
        if (entry.suppress)
          return
        entry.dirty = true
        schedulePersist(key)
      },
      { deep: true },
    )
    hydrateEntry(key, entry)
  }
  return entry.state
}

export async function flushAll() {
  const keys = [...pendingTimers.keys()]
  await Promise.all(keys.map((key) => {
    clearTimeout(pendingTimers.get(key))
    pendingTimers.delete(key)
    return persistKey(key)
  }))
}

export function resetPersistedState() {
  pendingTimers.forEach(timer => clearTimeout(timer))
  pendingTimers.clear()
  entries.clear()
}

subscribeBroadcast(async (message) => {
  if (message.type === 'reload') {
    location.reload()
    return
  }
  if (message.type !== 'changed' || !message.key)
    return
  const entry = entries.get(message.key)
  if (!entry)
    return
  try {
    const stored = await dbGet(message.key)
    entry.suppress = true
    entry.state.value = stored === undefined ? clone(entry.defaultValue) : stored
    entry.dirty = false
    await nextTick()
  }
  catch (error) {
    console.error('[storage] sync failed:', message.key, error)
  }
  finally {
    entry.suppress = false
  }
})

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    flushAll()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden')
      flushAll()
  })
}
