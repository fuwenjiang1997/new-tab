<template>
  <a-modal
    v-model:open="visible"
    title="守号配置"
    :footer="null"
    width="640px"
  >
    <div class="mt-4 flex flex-col gap-4">
      <div class="rounded-lg border border-gray-200 p-3">
        <p class="mb-2 text-sm font-medium">
          新增守号
        </p>
        <div class="flex flex-col gap-3">
          <a-input
            v-model:value="form.front"
            placeholder="前区 5 个，例如：01 06 10 17 26"
            allow-clear
          />
          <a-input
            v-model:value="form.back"
            placeholder="后区 2 个，例如：02 05"
            allow-clear
          />
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <a-switch v-model:checked="form.additional" />
              <span class="text-sm">追加投注</span>
            </div>
            <a-button
              type="primary"
              @click="handleAdd"
            >
              添加守号
            </a-button>
          </div>
          <div
            v-if="preview.valid"
            class="rounded-lg bg-black/5 p-2"
          >
            <NumberBalls
              :front="preview.front"
              :back="preview.back"
            />
          </div>
          <a-alert
            v-if="hint"
            type="error"
            :message="hint"
            show-icon
          />
        </div>
      </div>

      <div>
        <p class="mb-2 text-sm font-medium">
          守号列表（{{ lotteryStore.longTermPool.length }}）
        </p>
        <div
          v-if="!lotteryStore.longTermPool.length"
          class="py-6 text-center text-sm opacity-60"
        >
          暂无守号，添加一组长期有效的号码吧
        </div>
        <div
          v-else
          class="flex max-h-72 flex-col gap-2 overflow-auto"
        >
          <div
            v-for="item in lotteryStore.longTermPool"
            :key="item.id"
            class="flex items-center justify-between gap-3 rounded-lg bg-black/5 px-3 py-2"
          >
            <div class="flex flex-col gap-1">
              <NumberBalls
                :front="item.front"
                :back="item.back"
              />
              <span
                v-if="item.additional"
                class="text-xs opacity-60"
              >追加</span>
            </div>
            <a-button
              danger
              size="small"
              type="text"
              @click="handleRemove(item)"
            >
              删除
            </a-button>
          </div>
        </div>
      </div>
    </div>
  </a-modal>
</template>
<script setup>
import { message } from 'ant-design-vue'
import { computed, reactive, ref } from 'vue'
import useLotteryStore from '@/_stores/lottery'
import { validateNumbers } from '@/_utils/lottery'
import NumberBalls from './NumberBalls.vue'

const lotteryStore = useLotteryStore()
const visible = ref(false)
const form = reactive({
  front: '',
  back: '',
  additional: false,
})

const preview = computed(() => validateNumbers(form.front, form.back))

const hint = computed(() => {
  if (form.front && form.back && !preview.value.valid)
    return preview.value.errors[0]
  return ''
})

function reset() {
  form.front = ''
  form.back = ''
  form.additional = false
}

function show() {
  reset()
  visible.value = true
}

function handleAdd() {
  const result = validateNumbers(form.front, form.back)
  if (!result.valid) {
    message.warning(result.errors[0])
    return
  }
  if (lotteryStore.isDuplicateLongTerm(result.front, result.back)) {
    message.warning('该守号已存在')
    return
  }
  lotteryStore.addLongTerm({
    front: result.front,
    back: result.back,
    additional: form.additional,
  })
  message.success('已添加守号')
  reset()
}

function handleRemove(item) {
  lotteryStore.removeLongTerm(item.id)
  message.success('已删除守号')
}

defineExpose({ show })
</script>
