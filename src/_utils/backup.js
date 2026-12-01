import { flushAll } from '@/_hooks/usePersistedState'
import { broadcastReload } from './broadcast'
import { dbDel, dbEntries, dbKeys, dbSet } from './db'
import { isExportableKey, isUserDataKey } from './storageKeys'

export const BACKUP_APP = 'new-tab'
export const BACKUP_FORMAT_VERSION = 1

export async function buildExportPayload() {
  await flushAll()
  const entries = await dbEntries()
  const data = {}
  for (const [key, value] of entries) {
    if (isExportableKey(key))
      data[key] = value
  }
  return {
    app: BACKUP_APP,
    formatVersion: BACKUP_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    data,
  }
}

export function buildBackupFileName(prefix = 'newtab-backup') {
  const date = new Date()
  const pad = value => String(value).padStart(2, '0')
  const stamp = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`
  return `${prefix}-${stamp}.json`
}

export function downloadJSON(payload, fileName) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export function validateImportPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload))
    return '文件内容不是有效的数据对象'
  if (payload.app !== BACKUP_APP)
    return '不是本扩展的数据文件'
  if (payload.formatVersion !== BACKUP_FORMAT_VERSION)
    return `不支持的数据版本: ${payload.formatVersion}`
  if (!payload.data || typeof payload.data !== 'object' || Array.isArray(payload.data))
    return '数据文件缺少有效的 data 字段'
  return null
}

export async function clearUserData() {
  const keys = await dbKeys()
  const targets = keys.filter(isUserDataKey)
  await Promise.all(targets.map(key => dbDel(key)))
}

export async function applyImport(payload) {
  await clearUserData()
  const entries = Object.entries(payload.data).filter(([key]) => isExportableKey(key))
  for (const [key, value] of entries)
    await dbSet(key, value)
  broadcastReload()
}
