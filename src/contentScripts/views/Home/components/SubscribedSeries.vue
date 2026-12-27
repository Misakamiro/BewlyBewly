<script setup lang="ts">
import { useEventListener } from '@vueuse/core'
import type { Ref } from 'vue'

import { useBewlyApp } from '~/composables/useAppProvider'
import type { GridLayoutType } from '~/logic'
import type { DataItem as MomentItem, MomentResult } from '~/models/moment/moment'
import api from '~/utils/api'

// https://github.com/starknt/BewlyBewly/blob/fad999c2e482095dc3840bb291af53d15ff44130/src/contentScripts/views/Home/components/ForYou.vue#L16
interface VideoElement {
  uniqueId: string
  item?: MomentItem
}

const props = defineProps<{
  gridLayout: GridLayoutType
}>()

const emit = defineEmits<{
  (e: 'beforeLoading'): void
  (e: 'afterLoading'): void
}>()

const gridClass = computed((): string => {
  if (props.gridLayout === 'adaptive')
    return 'grid-adaptive'
  if (props.gridLayout === 'twoColumns')
    return 'grid-two-columns'
  return 'grid-one-column'
})

const videoList = ref<VideoElement[]>([])
const isLoading = ref<boolean>(false)
const needToLoginFirst = ref<boolean>(false)
const containerRef = ref<HTMLElement>() as Ref<HTMLElement>
const offset = ref<string>('')
const noMoreContent = ref<boolean>(false)
const noMoreContentWarning = ref<boolean>(false)
const loadFailed = ref<boolean>(false)
const { handleReachBottom, handlePageRefresh, haveScrollbar } = useBewlyApp()

let lastWakeRetryAt = 0
function tryAutoRecoverOnWake() {
  if (document.visibilityState === 'hidden' || isLoading.value || needToLoginFirst.value)
    return
  if (videoList.value.some(v => v.item) || !loadFailed.value)
    return
  const now = Date.now()
  if (now - lastWakeRetryAt < 3000)
    return
  lastWakeRetryAt = now
  initData()
}
useEventListener(document, 'visibilitychange', tryAutoRecoverOnWake)
useEventListener(window, 'online', tryAutoRecoverOnWake)

onMounted(() => {
  initData()
  initPageAction()
})

onActivated(() => {
  initPageAction()
})

async function initData() {
  offset.value = ''
  videoList.value.length = 0
  noMoreContent.value = false
  noMoreContentWarning.value = false
  loadFailed.value = false

  await getData()
}

async function getData() {
  emit('beforeLoading')
  isLoading.value = true

  try {
    for (let i = 0; i < 3; i++)
      await getFollowedUsersVideos()
  }
  finally {
    isLoading.value = false
    emit('afterLoading')
  }
}

function initPageAction() {
  handleReachBottom.value = async () => {
    if (isLoading.value)
      return
    if (noMoreContent.value) {
      noMoreContentWarning.value = true
      return
    }
    getData()
  }
  handlePageRefresh.value = async () => {
    if (isLoading.value)
      return
    initData()
  }
}

async function getFollowedUsersVideos() {
  if (noMoreContent.value)
    return

  if (offset.value === '0') {
    noMoreContent.value = true
    return
  }

  try {
    let i = 0
    // https://github.com/starknt/BewlyBewly/blob/fad999c2e482095dc3840bb291af53d15ff44130/src/contentScripts/views/Home/components/ForYou.vue#L208
    const pendingVideos: VideoElement[] = Array.from({ length: 30 }, () => ({
      uniqueId: `unique-id-${(videoList.value.length || 0) + i++})}`,
    } satisfies VideoElement))
    let lastVideoListLength = videoList.value.length
    videoList.value.push(...pendingVideos)

    const response: MomentResult | undefined = await api.moment.getMoments(
      offset.value
        // 翻页:用响应返回的 offset 原样续传(19 位字符串,Number() 会丢精度)
        ? { type: 'pgc', offset: offset.value }
        // 首屏:必须带 page。offset=0 + 空 update_baseline 会被风控拒绝(4101133)
        : { type: 'pgc', page: 1 },
    )

    if (!response) {
      loadFailed.value = true
      return
    }

    if (response.code === -101) {
      noMoreContent.value = true
      needToLoginFirst.value = true
      return
    }

    if (response.code === 0) {
      offset.value = response.data.offset

      const resData = [] as MomentItem[]

      response.data.items.forEach((item: MomentItem) => {
        resData.push(item)
      })

      // when videoList has length property, it means it is the first time to load
      if (!videoList.value.length) {
        videoList.value = resData.map(item => ({ uniqueId: `${item.id_str}`, item }))
      }
      else {
        resData.forEach((item) => {
          videoList.value[lastVideoListLength++] = {
            uniqueId: `${item.id_str}`,
            item,
          }
        })
      }

      if (!await haveScrollbar() && !noMoreContent.value) {
        getFollowedUsersVideos()
      }
    }
    else {
      // 非 0 码的可诊断日志由后台代理统一记录(见 background/utils.ts doRequest)
      loadFailed.value = true
    }
  }
  catch (error) {
    console.warn('[BewlyBewly] 加载订阅剧集失败:', error)
    loadFailed.value = true
  }
  finally {
    videoList.value = videoList.value.filter(video => video.item)
  }
}

function jumpToLoginPage() {
  location.href = 'https://passport.bilibili.com/login'
}

defineExpose({ initData })
</script>

<template>
  <div>
    <Empty v-if="needToLoginFirst" mt-6 :description="$t('common.please_log_in_first')">
      <Button type="primary" @click="jumpToLoginPage()">
        {{ $t('common.login') }}
      </Button>
    </Empty>
    <Empty v-if="videoList.length === 0 && !needToLoginFirst" mt-6 :description="$t('common.no_more_content')">
      <Button type="primary" @click="initData()">
        {{ $t('common.operation.refresh') }}
      </Button>
    </Empty>
    <div
      v-else
      ref="containerRef"
      m="b-0 t-0" relative w-full h-full
      :class="gridClass"
    >
      <VideoCard
        v-for="video in videoList"
        :key="video.uniqueId"
        :skeleton="!video.item"
        type="bangumi"
        :video="video.item ? {
          id: video.item.modules.module_author.mid,
          title: `${video.item.modules.module_dynamic.major.pgc?.title}`,
          cover: `${video.item.modules.module_dynamic.major.pgc?.cover}`,
          author: {
            name: video.item.modules.module_author.name,
            authorUrl: video.item.modules.module_author.jump_url,
            authorFace: video.item.modules.module_author.face,
            mid: video.item.modules.module_author.mid,
          },
          viewStr: video.item.modules.module_dynamic.major.pgc?.stat.play,
          danmakuStr: video.item.modules.module_dynamic.major.pgc?.stat.danmaku,
          capsuleText: video.item.modules.module_author.pub_time,
          epid: video.item.modules.module_dynamic.major.pgc?.epid,
        } : undefined"
        :show-watcher-later="false"
        :horizontal="gridLayout !== 'adaptive'"
      />
    </div>

    <!-- no more content -->
    <Empty v-if="noMoreContentWarning" class="pb-4" :description="$t('common.no_more_content')" />
  </div>
</template>

<style lang="scss" scoped>
.grid-adaptive {
  --uno: "grid 2xl:cols-5 xl:cols-4 lg:cols-3 md:cols-2 sm:cols-1 cols-1 gap-5";
}

.grid-two-columns {
  --uno: "grid cols-1 xl:cols-2 gap-4";
}

.grid-one-column {
  --uno: "grid cols-1 gap-4";
}
</style>
