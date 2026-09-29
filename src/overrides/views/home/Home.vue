<template>
  <div class="pt-10 h-full overflow-y-scroll no-scrollbar">
    <p class="mb-10 text-6xl text-center">
      {{ now.format('HH:mm:ss') }}
    </p>
    <div class="w-2/3 mx-auto">
      <form :action="searchAction" method="GET" class="h-12">
        <div class="flex h-full bg-[rgba(0,0,0,0.5)] rounded-full overflow-hidden">
          <select
            v-model="searchEngine"
            class="h-full px-3 outline-0 bg-transparent text-white text-sm cursor-pointer appearance-none text-center"
          >
            <option value="bing">Bing</option>
            <option value="google">Google</option>
          </select>
          <div class="self-center h-[60%] w-px bg-[rgba(255,255,255,0.2)] shrink-0"></div>
          <input
            class="flex-1 h-full px-5 outline-0 bg-transparent" type="text" name="q"
            :placeholder="searchPlaceholder" autofocus autocomplete="off"
          >
        </div>
      </form>
    </div>

    <VueDraggable
      v-model="homeAppList"
      target="#custom-app-container"
      draggable=".app-item-drag"
      :group="{name: 'g1', put: true, pull: 'clone'}"
    >
      <div class="flex gap-5 mt-20 w-4/5 mx-auto">
        <div id="custom-app-container" class="flex-1 icon-card-container app-item-drop">
          <QuickNote />
          <GoOffWork />

          <MyIconCard
            v-for="(item, index) in homeAppList"
            :id="item.id"
            :key="index"
            :data-id="item.id"
            class="app-item-drag" :class="{
              [`icon-size-${item.size || '1x1'}`]: true,
            }" 
            :title="item.name"
          >
            <VueDraggable
              v-if="item.type === 'group'"
              v-model="item.children"
              class="icon-card-container"
              draggable=".app-item-drag"
              group="g1"
            >
              <MyIconCard
                v-for="childItem in item.children"
                :id="childItem.id"
                :key="childItem.id"
                :data-id="childItem.id"
                class="app-item-drag"
                :class="{
                  [`icon-size-${childItem.size || '1x1'}`]: true,
                }"
                :title="childItem.name"
              >
                <a :href="childItem.link" class="app-item-icon !flex flex-center p-2 bg-white text-black">
                  <img v-if="childItem.icon" :src="childItem.icon" class="w-10 h-10 object-contain">
                  <IconLink v-else class="w-full h-full" />
                </a>
              </MyIconCard>
            </VueDraggable>

            <a v-else :href="item.link" class="app-item-icon !flex flex-center p-2 bg-white text-black">
              <img v-if="item.icon" :src="item.icon" class="w-10 h-10 object-contain">
              <IconLink v-else class="w-full h-full" />
            </a>
          </MyIconCard>

          <EditAppItem />
        </div>
        <div class="fixed-box shrink-0">
          <Todo />
        </div>
      </div>
    </VueDraggable>
  </div>
</template>
<script setup>
import IconLink from '@/_components/icons/IconLink.vue'
import useAppStore from '@/_stores/app'
import QuickNote from '@/overrides/components/cmpCard/QuickNote.vue'
import EditAppItem from '@/overrides/components/cmpCard/EditAppItem.vue'
import GoOffWork from '@/overrides/components/cmpCard/GoOffWork.vue'
import Todo from '@/overrides/components/cmpCard/Todo.vue'
import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import { VueDraggable } from 'vue-draggable-plus'

const appStore = useAppStore()
const { now, homeAppList, searchEngine } = storeToRefs(appStore)

const searchAction = computed(() => {
  return searchEngine.value === 'bing'
    ? 'https://www.bing.com/search'
    : 'https://www.google.com/search'
})

const searchPlaceholder = computed(() => {
  return searchEngine.value === 'bing' ? '搜索 Bing' : '搜索 Google'
})
</script>

<style scoped>
.fixed-box {
  display: flex;
  flex-direction: column;
  gap: var(--icon-gap-y);
  width: calc(var(--icon-size) * 4 + var(--icon-gap-x) * 3);
}
</style>
