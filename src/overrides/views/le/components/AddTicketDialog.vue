<template>
  <a-modal
    v-model:open="visible"
    :title="modalTitle"
    ok-text="保存"
    cancel-text="取消"
    width="640px"
    @ok="handleOk"
  >
    <div class="mt-4 flex flex-col gap-4">
      <div>
        <p class="mb-1 text-sm font-medium">
          号码（每组 7 个：前区 5 + 后区 2，多组用 ; 分隔）
        </p>
        <a-textarea
          v-model:value="form.numbers"
          :rows="3"
          placeholder="例如：01 06 10 17 26 02 05; 03 05 08 12 22 01 09"
        />
      </div>
      <div>
        <p class="mb-1 text-sm font-medium">
          {{ mode === 'history' ? '期号' : '期号（可选）' }}
        </p>
        <a-select
          v-if="mode === 'history'"
          v-model:value="form.issue"
          show-search
          :options="drawOptions"
          :filter-option="filterDrawOption"
          placeholder="请选择开奖期号"
          class="w-full"
        />
        <a-input
          v-else
          v-model:value="form.issue"
          placeholder="例如：26137，留空表示待开奖"
          allow-clear
        />
      </div>
      <div class="flex items-center gap-2">
        <a-switch v-model:checked="form.additional" />
        <span class="text-sm">追加投注</span>
      </div>
      <a-table
        v-if="previewGroups.length"
        :columns="previewColumns"
        :data-source="previewGroups"
        row-key="key"
        size="small"
        :pagination="false"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'numbers'">
            <NumberBalls
              v-if="record.valid"
              :front="record.front"
              :back="record.back"
            />
            <span
              v-else
              class="text-xs text-red-500"
            >{{ record.error }}</span>
          </template>
          <template v-else-if="column.key === 'status'">
            <a-tag :color="record.valid ? 'green' : 'red'">
              {{ record.valid ? '合法' : '错误' }}
            </a-tag>
          </template>
        </template>
      </a-table>
      <a-alert
        v-if="hint"
        type="error"
        :message="hint"
        show-icon
      />
    </div>
  </a-modal>
</template>
<script setup>
import { message } from 'ant-design-vue'
import { computed, reactive, ref } from 'vue'
import useLotteryStore from '@/_stores/lottery'
import { splitNumberGroups, validateNumberGroup } from '@/_utils/lottery'
import NumberBalls from './NumberBalls.vue'

const lotteryStore = useLotteryStore()
const visible = ref(false)
const mode = ref('current')
const form = reactive({
  numbers: '',
  issue: '',
  additional: false,
})

const previewColumns = [
  { title: '组号', dataIndex: 'index', key: 'index', width: 64 },
  { title: '号码', key: 'numbers' },
  { title: '状态', key: 'status', width: 80 },
]

const modalTitle = computed(() => {
  return mode.value === 'history' ? '添加到历史买' : '添加到当前已买'
})

const drawOptions = computed(() => {
  return lotteryStore.drawRows.map(draw => ({
    value: draw.drawNum,
    label: `${draw.drawNum} / ${draw.drawTime}`,
  }))
})

const previewGroups = computed(() => {
  return splitNumberGroups(form.numbers).map((group, index) => {
    const result = validateNumberGroup(group)
    return {
      key: String(index),
      index: index + 1,
      ...result,
      error: result.errors[0] || '',
    }
  })
})

const hint = computed(() => {
  const invalid = previewGroups.value.find(group => !group.valid)
  if (invalid)
    return `第 ${invalid.index} 组：${invalid.error}`
  if (mode.value === 'current' && form.issue && !/^\d{5}$/.test(form.issue.trim()))
    return '期号应为 5 位数字'
  return ''
})

function filterDrawOption(input, option) {
  return String(option.value).includes(input) || String(option.label).includes(input)
}

function reset() {
  form.numbers = ''
  form.issue = ''
  form.additional = false
}

function show(nextMode = 'current') {
  mode.value = nextMode
  reset()
  visible.value = true
}

function handleOk() {
  const groups = splitNumberGroups(form.numbers)
  if (!groups.length) {
    message.warning('请输入号码')
    return
  }

  const parsed = groups.map(validateNumberGroup)
  const invalidIndex = parsed.findIndex(group => !group.valid)
  if (invalidIndex >= 0) {
    message.warning(`第 ${invalidIndex + 1} 组：${parsed[invalidIndex].errors[0]}`)
    return
  }

  const issue = form.issue.trim()
  if (mode.value === 'history') {
    if (!issue) {
      message.warning('请选择期号')
      return
    }
    if (!lotteryStore.drawRows.some(draw => draw.drawNum === issue)) {
      message.warning('期号不在本地开奖历史中')
      return
    }
  }
  else if (issue && !/^\d{5}$/.test(issue)) {
    message.warning('期号应为 5 位数字')
    return
  }

  let added = 0
  let skipped = 0
  parsed.forEach((group) => {
    if (lotteryStore.isDuplicateTicket(group.front, group.back, issue)) {
      skipped += 1
      return
    }
    lotteryStore.addTicket({
      front: group.front,
      back: group.back,
      issue,
      additional: form.additional,
    })
    added += 1
  })

  if (!added) {
    message.warning('号码均已存在，未添加')
    return
  }

  message.success(`已添加 ${added} 注${skipped ? `，跳过 ${skipped} 注重复` : ''}`)
  visible.value = false
}

defineExpose({ show })
</script>
