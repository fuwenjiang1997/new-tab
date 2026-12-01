<template>
  <div class="flex flex-col gap-3">
    <div class="my-card">
      <p class="text-base mb-1">
        数据备份
      </p>
      <p class="text-xs opacity-60 mb-4">
        导出的文件包含菜单、图标、待办、随手记、背景图等全部用户数据。
      </p>
      <div class="flex flex-wrap gap-2">
        <a-button type="primary" :loading="exporting" @click="onExport">
          导出数据
        </a-button>
        <a-button :loading="importing" @click="triggerImport">
          导入数据
        </a-button>
        <a-button danger @click="onClear">
          清空数据
        </a-button>
      </div>
      <input
        ref="fileInputRef"
        type="file"
        accept="application/json,.json"
        class="hidden"
        @change="onFileChange"
      >
    </div>

    <div class="my-card">
      <p class="text-xs opacity-60 leading-relaxed">
        导入会覆盖当前全部数据，导入前会自动备份当前数据。
        清空数据不可撤销，请谨慎操作。
      </p>
    </div>
  </div>
</template>

<script setup>
import { message, Modal } from 'ant-design-vue'
import { ref } from 'vue'
import { resetPersistedState } from '@/_hooks/usePersistedState'
import {
  applyImport,
  buildBackupFileName,
  buildExportPayload,
  clearUserData,
  downloadJSON,
  validateImportPayload,
} from '@/_utils/backup'
import { broadcastReload } from '@/_utils/broadcast'

const exporting = ref(false)
const importing = ref(false)
const fileInputRef = ref()

function delayReload() {
  setTimeout(() => location.reload(), 300)
}

async function onExport() {
  exporting.value = true
  try {
    const payload = await buildExportPayload()
    downloadJSON(payload, buildBackupFileName())
    message.success('导出成功')
  }
  catch (error) {
    console.error(error)
    message.error('导出失败')
  }
  finally {
    exporting.value = false
  }
}

function triggerImport() {
  fileInputRef.value?.click()
}

async function onFileChange(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file)
    return

  importing.value = true
  try {
    const text = await file.text()
    let payload
    try {
      payload = JSON.parse(text)
    }
    catch {
      message.error('文件不是合法的 JSON')
      return
    }

    const validationError = validateImportPayload(payload)
    if (validationError) {
      message.error(validationError)
      return
    }

    Modal.confirm({
      title: '确认导入',
      content: '导入将覆盖当前全部数据，导入前会自动备份当前数据。是否继续？',
      okText: '覆盖导入',
      cancelText: '取消',
      async onOk() {
        try {
          const current = await buildExportPayload()
          downloadJSON(current, buildBackupFileName('newtab-backup-before-import'))
        }
        catch (error) {
          console.error(error)
        }
        resetPersistedState()
        await applyImport(payload)
        message.success('导入成功，正在重新加载…')
        delayReload()
      },
    })
  }
  finally {
    importing.value = false
  }
}

function onClear() {
  Modal.confirm({
    title: '确认清空',
    content: '将删除全部用户数据（菜单、图标、待办、随手记、背景图等），此操作不可撤销。',
    okText: '清空',
    okType: 'danger',
    cancelText: '取消',
    async onOk() {
      resetPersistedState()
      await clearUserData()
      broadcastReload()
      message.success('已清空，正在重新加载…')
      delayReload()
    },
  })
}
</script>
