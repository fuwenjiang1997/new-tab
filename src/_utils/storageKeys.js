export const DB_NAME = 'newTabDb'
export const DB_VERSION = 2
export const KV_STORE = 'kv'
export const LEGACY_STORE = 'newTableStore'
export const MIGRATION_FLAG = '__migratedV2'
export const MIGRATION_LOCK = '__migrateLockV2'
export const TODO_KEY_PREFIX = 'todos_'
export const CHANNEL_NAME = 'newtab-sync'

// 需要持久化并参与导出的用户数据 key
export const USER_DATA_KEYS = [
  'menus',
  'alarmTasks',
  'homeAppList',
  'goOffWorkTimeConfig',
  'config',
  'searchEngine',
  'appSetFrom',
  'quickNotes',
  'lotteryDrawHistory',
  'lotteryTickets',
  'lotteryLongTerm',
  'lotteryHiddenCurrentKeys',
]

// 仅缓存，不参与导出
export const CACHE_KEYS = ['yiyan']

// 内部标记，不参与导出
export const INTERNAL_KEYS = [MIGRATION_FLAG]

export function isTodoKey(key) {
  return typeof key === 'string' && key.startsWith(TODO_KEY_PREFIX)
}

export function isUserDataKey(key) {
  return USER_DATA_KEYS.includes(key) || isTodoKey(key)
}

export function isExportableKey(key) {
  return isUserDataKey(key)
}

export function isCacheKey(key) {
  return CACHE_KEYS.includes(key)
}

export function isInternalKey(key) {
  return INTERNAL_KEYS.includes(key)
}
