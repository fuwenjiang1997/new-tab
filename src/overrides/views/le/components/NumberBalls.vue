<template>
  <div class="flex flex-wrap items-center gap-1">
    <span
      v-for="number in front"
      :key="`front-${number}`"
      class="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-red-500 px-1 text-xs font-bold text-white"
    >
      {{ number }}
    </span>
    <span class="px-0.5 text-xs font-bold opacity-60">+</span>
    <span
      v-for="number in back"
      :key="`back-${number}`"
      class="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-blue-500 px-1 text-xs font-bold text-white"
    >
      {{ number }}
    </span>
  </div>
</template>
<script setup>
defineProps({
  front: {
    type: Array,
    default: () => [],
  },
  back: {
    type: Array,
    default: () => [],
  },
})
</script>
