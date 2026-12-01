<template>
  <a-modal
    v-model:open="visible"
    title="随机号码"
    :footer="null"
    width="720px"
  >
    <div class="mt-4 flex flex-col gap-4">
      <div class="flex flex-wrap items-center gap-4">
        <div class="flex items-center gap-2">
          <a-switch v-model:checked="includeHistory" />
          <span class="text-sm">包含往期中奖号码</span>
        </div>
        <div class="flex items-center gap-2">
          <span class="text-sm">随机数量</span>
          <a-input-number
            v-model:value="count"
            :min="1"
            :max="50"
            class="w-24"
          />
        </div>
        <a-button
          type="primary"
          @click="handleGenerate"
        >
          随机
        </a-button>
        <a-button @click="visible = false">
          关闭
        </a-button>
      </div>

      <div class="max-h-[50vh] overflow-auto">
        <a-table
          v-if="results.length"
          :columns="columns"
          :data-source="results"
          row-key="key"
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
            <template v-else-if="column.key === 'action'">
              <a-button
                type="link"
                size="small"
                @click="addToMine(record)"
              >
                加入我的
              </a-button>
              <a-button
                type="link"
                size="small"
                @click="addToLongTerm(record)"
              >
                守号
              </a-button>
            </template>
          </template>
        </a-table>
        <div
          v-else
          class="py-10 text-center text-sm opacity-60"
        >
          设置数量后点击「随机」生成号码
        </div>
      </div>
    </div>
  </a-modal>
</template>
<script setup>
import { message } from 'ant-design-vue'
import { ref } from 'vue'
import useLotteryStore from '@/_stores/lottery'
import { buildDrawSignatureSet, generateRandomNumbers } from '@/_utils/lottery'
import NumberBalls from './NumberBalls.vue'

const lotteryStore = useLotteryStore()
const visible = ref(false)
const includeHistory = ref(false)
const count = ref(1)
const results = ref([])

const columns = [
  { title: '序号', dataIndex: 'index', key: 'index', width: 70 },
  { title: '号码', key: 'numbers' },
  { title: '操作', key: 'action', width: 150 },
]

function show() {
  includeHistory.value = false
  count.value = 1
  results.value = []
  visible.value = true
}

function handleGenerate() {
  const excludeSignatures = includeHistory.value
    ? new Set()
    : buildDrawSignatureSet(lotteryStore.drawHistory)
  const list = generateRandomNumbers({ count: count.value, excludeSignatures })
  results.value = list.map((item, index) => ({
    ...item,
    key: `${Date.now()}-${index}`,
    index: index + 1,
  }))
  if (list.length < count.value)
    message.warning(`仅生成 ${list.length} 组，可能存在被排除的号码`)
}

function addToMine(record) {
  if (lotteryStore.isDuplicateTicket(record.front, record.back, '')) {
    message.warning('该号码已在当前已买中')
    return
  }
  lotteryStore.addTicket({ front: record.front, back: record.back, issue: '' })
  message.success('已加入我的号码')
}

function addToLongTerm(record) {
  if (lotteryStore.isDuplicateLongTerm(record.front, record.back)) {
    message.warning('该号码已在守号池中')
    return
  }
  lotteryStore.addLongTerm({ front: record.front, back: record.back })
  message.success('已加入守号池')
}

defineExpose({ show })
</script>
