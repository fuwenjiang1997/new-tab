<template>
  <a-modal
    v-model:open="visible"
    title="号码校验"
    :footer="null"
    width="720px"
  >
    <div class="mt-2 flex flex-col gap-3">
      <a-alert
        :type="matchedRows.length ? 'warning' : 'success'"
        show-icon
        :message="summary"
      />
      <a-table
        v-if="rows.length"
        :columns="columns"
        :data-source="rows"
        row-key="key"
        size="small"
        :pagination="false"
        :scroll="{ y: 360 }"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'numbers'">
            <NumberBalls
              :front="record.front"
              :back="record.back"
            />
          </template>
          <template v-else-if="column.key === 'source'">
            {{ record.source === 'longTerm' ? '守号' : '我的号码' }}
          </template>
          <template v-else-if="column.key === 'result'">
            <a-tag
              v-if="record.issues.length"
              color="orange"
            >
              {{ record.issues.join('、') }} 期出现过
            </a-tag>
            <a-tag
              v-else
              color="green"
            >
              未出现
            </a-tag>
          </template>
        </template>
      </a-table>
    </div>
  </a-modal>
</template>
<script setup>
import { computed, ref } from 'vue'
import useLotteryStore from '@/_stores/lottery'
import { drawSignature } from '@/_utils/lottery'
import NumberBalls from './NumberBalls.vue'

const lotteryStore = useLotteryStore()
const visible = ref(false)
const rows = ref([])

const columns = [
  { title: '号码', key: 'numbers', width: 260 },
  { title: '来源', key: 'source', width: 90 },
  { title: '校验结果', key: 'result' },
]

const matchedRows = computed(() => rows.value.filter(row => row.issues.length))

const summary = computed(() => {
  if (!rows.value.length)
    return '当前已买暂无号码'
  if (!matchedRows.value.length)
    return `已校验 ${rows.value.length} 注号码，均未在开奖历史中出现过`
  return `已校验 ${rows.value.length} 注号码，其中 ${matchedRows.value.length} 注曾在开奖历史中出现过`
})

function buildDrawIndex() {
  const index = new Map()
  lotteryStore.drawHistory.forEach((draw) => {
    const signature = drawSignature(draw.front, draw.back)
    const list = index.get(signature)
    if (list)
      list.push(draw.drawNum)
    else
      index.set(signature, [draw.drawNum])
  })
  return index
}

function show() {
  const index = buildDrawIndex()
  rows.value = lotteryStore.currentRows.map(row => ({
    ...row,
    issues: index.get(drawSignature(row.front, row.back)) || [],
  }))
  visible.value = true
}

defineExpose({ show })
</script>
