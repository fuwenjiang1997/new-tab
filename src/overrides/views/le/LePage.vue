<template>
  <div class="flex h-full flex-col gap-4 overflow-hidden p-6">
    <div class="flex shrink-0 items-center gap-3">
      <h2 class="mr-auto text-xl font-bold">
        乐 · 超级大乐透
      </h2>
      <a-button
        type="primary"
        :loading="lotteryStore.isFetching"
        :disabled="lotteryStore.isFetchingAll"
        @click="onRefresh"
      >
        <template #icon>
          <ReloadOutlined />
        </template>
        重新获取开奖记录
      </a-button>
      <a-button
        :loading="lotteryStore.isFetchingAll"
        :disabled="lotteryStore.isFetching"
        @click="onFetchAll"
      >
        {{ fetchAllText }}
      </a-button>
      <a-button @click="randomDialogRef?.show()">
        随机号码
      </a-button>
      <a-button @click="longTermDialogRef?.show()">
        守号配置
      </a-button>
    </div>

    <div class="grid min-h-0 flex-1 gap-4" style="grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);">
      <div class="flex min-h-0 flex-col gap-4">
        <section class="flex min-h-0 flex-1 flex-col rounded-xl bg-white/90 p-3 text-neutral-800 shadow">
          <header class="mb-2 flex items-center justify-between">
            <span class="font-bold">当前已买</span>
            <div class="flex items-center gap-3">
              <span class="text-xs opacity-60">{{ lotteryStore.currentRows.length }} 注</span>
              <a-button
                size="small"
                @click="checkDialogRef?.show()"
              >
                校验
              </a-button>
              <a-button
                size="small"
                type="primary"
                @click="openAddDialog('current')"
              >
                添加
              </a-button>
            </div>
          </header>
          <div class="min-h-0 flex-1 overflow-auto">
            <a-table
              :columns="currentColumns"
              :data-source="lotteryStore.currentRows"
              row-key="key"
              size="small"
              :pagination="false"
              :scroll="{ x: 'max-content' }"
            >
              <template #bodyCell="{ column, record }">
                <template v-if="column.key === 'numbers'">
                  <span
                    v-if="hiddenCurrentKeys.has(record.key)"
                    class="text-xs opacity-60"
                  >** ** ** ** ** + ** **</span>
                  <NumberBalls
                    v-else
                    :front="record.front"
                    :back="record.back"
                  />
                </template>
                <template v-else-if="column.key === 'additional'">
                  {{ record.additional ? '追加' : '-' }}
                </template>
                <template v-else-if="column.key === 'source'">
                  {{ record.source === 'longTerm' ? '守号' : '我的号码' }}
                </template>
                <template v-else-if="column.key === 'status'">
                  <a-tag :color="record.drawStatus === 'missing' ? 'orange' : 'blue'">
                    {{ record.drawStatus === 'missing' ? '未获取开奖' : '待开奖' }}
                  </a-tag>
                </template>
                <template v-else-if="column.key === 'action'">
                  <a-tooltip title="复制号码">
                    <a-button
                      size="small"
                      type="text"
                      @click="copyNumbers(record)"
                    >
                      <template #icon>
                        <CopyOutlined />
                      </template>
                    </a-button>
                  </a-tooltip>
                  <a-tooltip :title="hiddenCurrentKeys.has(record.key) ? '显示号码' : '隐藏号码'">
                    <a-button
                      size="small"
                      type="text"
                      @click="toggleNumberHidden(record.key)"
                    >
                      <template #icon>
                        <EyeOutlined v-if="hiddenCurrentKeys.has(record.key)" />
                        <EyeInvisibleOutlined v-else />
                      </template>
                    </a-button>
                  </a-tooltip>
                  <a-button
                    danger
                    size="small"
                    type="text"
                    @click="handleRemoveCurrent(record)"
                  >
                    删除
                  </a-button>
                </template>
              </template>
              <template #emptyText>
                <span class="text-xs opacity-60">暂无号码</span>
              </template>
            </a-table>
          </div>
        </section>

        <section class="flex min-h-0 flex-1 flex-col rounded-xl bg-white/90 p-3 text-neutral-800 shadow">
          <header class="mb-2 flex items-center justify-between">
            <span class="font-bold">历史买（我买过）</span>
            <div class="flex items-center gap-3">
              <span class="text-xs opacity-60">{{ lotteryStore.historyRows.length }} 注</span>
              <a-button
                size="small"
                type="primary"
                @click="openAddDialog('history')"
              >
                添加
              </a-button>
            </div>
          </header>
          <div class="min-h-0 flex-1 overflow-auto">
            <a-table
              :columns="historyColumns"
              :data-source="pagedHistoryRows"
              row-key="key"
              size="small"
              :pagination="false"
              :scroll="{ x: 'max-content' }"
            >
              <template #bodyCell="{ column, record }">
                <template v-if="column.key === 'numbers'">
                  <NumberBalls
                    :front="record.front"
                    :back="record.back"
                  />
                </template>
                <template v-else-if="column.key === 'additional'">
                  {{ record.additional ? '追加' : '-' }}
                </template>
                <template v-else-if="column.key === 'hit'">
                  前{{ record.frontHit }} 后{{ record.backHit }}
                </template>
                <template v-else-if="column.key === 'prize'">
                  <a-tag :color="record.prizeLevel ? 'green' : 'default'">
                    {{ formatPrizeLevel(record.prizeLevel) }}
                  </a-tag>
                </template>
                <template v-else-if="column.key === 'source'">
                  {{ record.source === 'longTerm' ? '守号' : '我的号码' }}
                </template>
                <template v-else-if="column.key === 'action'">
                  <a-tooltip title="复制号码">
                    <a-button
                      size="small"
                      type="text"
                      @click="copyNumbers(record)"
                    >
                      <template #icon>
                        <CopyOutlined />
                      </template>
                    </a-button>
                  </a-tooltip>
                  <a-button
                    v-if="record.source === 'ticket'"
                    danger
                    size="small"
                    type="text"
                    @click="handleRemoveHistory(record)"
                  >
                    删除
                  </a-button>
                </template>
              </template>
              <template #emptyText>
                <span class="text-xs opacity-60">暂无历史号码</span>
              </template>
            </a-table>
          </div>
          <footer class="flex shrink-0 justify-end pt-2">
            <a-pagination
              :current="historyPagination.current"
              :page-size="historyPagination.pageSize"
              :total="lotteryStore.historyRows.length"
              :page-size-options="historyPageSizeOptions"
              :show-total="total => `共 ${total} 注`"
              show-size-changer
              size="small"
              @change="onHistoryPageChange"
              @show-size-change="onHistoryPageSizeChange"
            />
          </footer>
        </section>
      </div>

      <section class="flex min-h-0 flex-col rounded-xl bg-white/90 p-3 text-neutral-800 shadow">
        <header class="mb-2 flex items-center justify-between">
          <span class="font-bold">开奖历史记录</span>
          <span class="text-xs opacity-60">{{ lotteryStore.drawRows.length }} 期</span>
        </header>
        <div class="min-h-0 flex-1 overflow-auto">
          <a-table
            :columns="drawColumns"
            :data-source="pagedDrawRows"
            row-key="drawNum"
            size="small"
            :pagination="false"
          >
            <template #bodyCell="{ column, record }">
              <template v-if="column.key === 'numbers'">
                <NumberBalls
                  :front="record.front"
                  :back="record.back"
                />
              </template>
              <template v-else-if="column.key === 'poolBalance'">
                <span class="tabular-nums">{{ record.poolBalance || '-' }}</span>
              </template>
            </template>
            <template #emptyText>
              <span class="text-xs opacity-60">暂无开奖记录，点击「重新获取开奖记录」</span>
            </template>
          </a-table>
        </div>
        <footer class="flex shrink-0 justify-end pt-2">
          <a-pagination
            :current="drawPagination.current"
            :page-size="drawPagination.pageSize"
            :total="lotteryStore.drawRows.length"
            :page-size-options="drawPageSizeOptions"
            :show-total="total => `共 ${total} 期`"
            show-size-changer
            size="small"
            @change="onDrawPageChange"
            @show-size-change="onDrawPageSizeChange"
          />
        </footer>
      </section>
    </div>

    <AddTicketDialog ref="addDialogRef" />
    <CheckNumbersDialog ref="checkDialogRef" />
    <LongTermPoolDialog ref="longTermDialogRef" />
    <RandomNumbersDialog ref="randomDialogRef" />
  </div>
</template>
<script setup>
import { CopyOutlined, EyeInvisibleOutlined, EyeOutlined, ReloadOutlined } from '@ant-design/icons-vue'
import { useClipboard } from '@vueuse/core'
import { message } from 'ant-design-vue'
import { computed, reactive, ref } from 'vue'
import { usePersistedState } from '@/_hooks/usePersistedState'
import useLotteryStore from '@/_stores/lottery'
import { formatNumbers, formatPrizeLevel } from '@/_utils/lottery'
import AddTicketDialog from './components/AddTicketDialog.vue'
import CheckNumbersDialog from './components/CheckNumbersDialog.vue'
import LongTermPoolDialog from './components/LongTermPoolDialog.vue'
import NumberBalls from './components/NumberBalls.vue'
import RandomNumbersDialog from './components/RandomNumbersDialog.vue'

const lotteryStore = useLotteryStore()
const addDialogRef = ref()
const checkDialogRef = ref()
const longTermDialogRef = ref()
const randomDialogRef = ref()

const historyPageSizeOptions = ['10', '20', '30', '50']
const drawPageSizeOptions = ['10', '15', '30', '50', '100']

const historyPagination = reactive({ current: 1, pageSize: 30 })
const drawPagination = reactive({ current: 1, pageSize: 30 })

function sliceRows(rows, pagination) {
  const maxPage = Math.max(1, Math.ceil(rows.length / pagination.pageSize))
  const current = Math.min(pagination.current, maxPage)
  const start = (current - 1) * pagination.pageSize
  return rows.slice(start, start + pagination.pageSize)
}

const pagedHistoryRows = computed(() => sliceRows(lotteryStore.historyRows, historyPagination))
const pagedDrawRows = computed(() => sliceRows(lotteryStore.drawRows, drawPagination))

function openAddDialog(mode) {
  addDialogRef.value?.show(mode)
}

const { copy } = useClipboard()
const hiddenCurrentKeyList = usePersistedState('lotteryHiddenCurrentKeys', [])
const hiddenCurrentKeys = computed(() => new Set(hiddenCurrentKeyList.value))

function copyNumbers(record) {
  copy(formatNumbers(record.front, record.back))
  message.success('已复制号码')
}

function toggleNumberHidden(key) {
  if (hiddenCurrentKeys.value.has(key))
    hiddenCurrentKeyList.value = hiddenCurrentKeyList.value.filter(item => item !== key)
  else
    hiddenCurrentKeyList.value = [...hiddenCurrentKeyList.value, key]
}

function onHistoryPageChange(page, pageSize) {
  historyPagination.current = page
  historyPagination.pageSize = pageSize
}

function onHistoryPageSizeChange(_current, size) {
  historyPagination.pageSize = size
  historyPagination.current = 1
}

function onDrawPageChange(page, pageSize) {
  drawPagination.current = page
  drawPagination.pageSize = pageSize
}

function onDrawPageSizeChange(_current, size) {
  drawPagination.pageSize = size
  drawPagination.current = 1
}

function resetPagination() {
  historyPagination.current = 1
  drawPagination.current = 1
}

const currentColumns = [
  { title: '期号', dataIndex: 'issue', key: 'issue', width: 86 },
  { title: '号码', key: 'numbers', width: 230 },
  { title: '追加', key: 'additional', width: 68 },
  { title: '来源', key: 'source', width: 86 },
  { title: '状态', key: 'status', width: 100 },
  { title: '操作', key: 'action', width: 156, fixed: 'right' },
]

const historyColumns = [
  { title: '期号', dataIndex: 'issue', key: 'issue', width: 86 },
  { title: '开奖日期', dataIndex: 'drawTime', key: 'drawTime', width: 110 },
  { title: '号码', key: 'numbers', width: 230 },
  { title: '命中', key: 'hit', width: 90 },
  { title: '奖级', key: 'prize', width: 92 },
  { title: '来源', key: 'source', width: 86 },
  { title: '操作', key: 'action', width: 112, fixed: 'right' },
]

const drawColumns = [
  { title: '期号', dataIndex: 'drawNum', key: 'drawNum', width: 90 },
  { title: '开奖日期', dataIndex: 'drawTime', key: 'drawTime', width: 120 },
  { title: '开奖号码', key: 'numbers', width: 250 },
  { title: '奖池', key: 'poolBalance' },
]

const fetchAllText = computed(() => {
  const progress = lotteryStore.fetchAllProgress
  if (lotteryStore.isFetchingAll && progress.total)
    return `获取全部历史（${progress.completed}/${progress.total}）`
  return '获取全部历史'
})

async function onRefresh() {
  const result = await lotteryStore.refreshDraws()
  if (result.ok) {
    resetPagination()
    message.success(`已获取 ${result.count} 条开奖记录`)
  }
  else {
    message.error(result.message)
  }
}

async function onFetchAll() {
  const result = await lotteryStore.refreshAllDraws()
  if (result.ok) {
    resetPagination()
    if (result.count === 0)
      message.success('已是最新，没有新增开奖记录')
    else
      message.success(`新增 ${result.count} 期，本地共 ${lotteryStore.drawHistory.length} 期`)
  }
  else if (result.partial) {
    message.warning(`${result.message}，本次新增 ${result.count} 期`)
  }
  else {
    message.error(result.message)
  }
}

function handleRemoveCurrent(record) {
  if (record.source === 'longTerm')
    lotteryStore.removeLongTerm(record.id)
  else
    lotteryStore.removeTicket(record.id)
  hiddenCurrentKeyList.value = hiddenCurrentKeyList.value.filter(item => item !== record.key)
  message.success('已删除')
}

function handleRemoveHistory(record) {
  lotteryStore.removeTicket(record.id)
  message.success('已删除')
}
</script>
