<script lang="ts">
// 共享单个全局监听器:页面休眠/断网期间加载失败的封面图,在切回可见或恢复联网时自动重试一次,
// 避免每张 VideoCard 各自挂 document/window 监听。
const failedImageRetriers = new Set<() => void>()
let wakeListenerAttached = false

function notifyFailedImages() {
  if (document.visibilityState === 'hidden')
    return
  for (const retry of Array.from(failedImageRetriers))
    retry()
}

function ensureWakeListener() {
  if (wakeListenerAttached || typeof document === 'undefined' || typeof window === 'undefined')
    return
  wakeListenerAttached = true
  document.addEventListener('visibilitychange', notifyFailedImages)
  window.addEventListener('online', notifyFailedImages)
}
</script>

<script setup lang="ts">
const props = defineProps<{
  src: string
  loading: 'lazy' | 'eager'
  alt?: string
}>()

const imgRef = ref<HTMLImageElement | null>(null)
const retryKey = ref(0)
let retried = false

function retryLoad() {
  failedImageRetriers.delete(retryLoad)
  if (retried)
    return
  const img = imgRef.value
  if (img && img.complete && img.naturalWidth > 0)
    return
  retried = true
  retryKey.value += 1
}

function handleError() {
  if (retried)
    return
  ensureWakeListener()
  failedImageRetriers.add(retryLoad)
}

watch(() => props.src, () => {
  retried = false
  failedImageRetriers.delete(retryLoad)
})

onBeforeUnmount(() => {
  failedImageRetriers.delete(retryLoad)
})
</script>

<template>
  <picture :key="retryKey">
    <source :srcset="`${src}.avif`" type="image/avif">
    <source :srcset="`${src}.webp`" type="image/webp">
    <img
      ref="imgRef"
      :src="src"
      :loading="loading"
      :alt="alt"
      block w-full h-full object="[inherit]" aspect-inherit
      rounded-inherit
      @error="handleError"
    >
  </picture>
</template>
