<script setup lang="ts">
import { onKeyStroke, useEventListener } from '@vueuse/core'
import type { Ref } from 'vue'

import { useBewlyApp } from '~/composables/useAppProvider'
import { FilterType, useFilter } from '~/composables/useFilter'
import { LanguageType } from '~/enums/appEnums'
import type { GridLayoutType } from '~/logic'
import { accessKey, settings } from '~/logic'
import type { AppForYouResult, Item as AppVideoItem } from '~/models/video/appForYou'
import { Type as ThreePointV2Type } from '~/models/video/appForYou'
import type { forYouResult, Item as VideoItem } from '~/models/video/forYou'
import api, { isBackgroundMessagingAvailable, isExtensionContextInvalidated } from '~/utils/api'
import { TVAppKey } from '~/utils/authProvider'
import { isUsableWebRecommendationItem, type UsableWebRecommendationItem } from '~/utils/recommendation'
import { isVerticalVideo } from '~/utils/uriParse'

const props = defineProps<{
  gridLayout: GridLayoutType
}>()

const emit = defineEmits<{
  (e: 'beforeLoading'): void
  (e: 'afterLoading'): void
}>()

const filterFunc = useFilter(
  ['is_followed'],
  [FilterType.duration, FilterType.viewCount, FilterType.title, FilterType.user, FilterType.user],
  [['duration'], ['stat', 'view'], ['title'], ['owner', 'name'], ['owner', 'mid']],
)
const appFilterFunc = useFilter(
  ['bottom_rcmd_reason'],
  [FilterType.filterOutVerticalVideos, FilterType.duration, FilterType.viewCountStr, FilterType.title, FilterType.user, FilterType.user],
  [['uri'], ['player_args', 'duration'], ['cover_left_text_1'], ['title'], ['mask', 'avatar', 'text'], ['mask', 'avatar', 'up_id']],
)

// https://github.com/starknt/BewlyBewly/blob/fad999c2e482095dc3840bb291af53d15ff44130/src/contentScripts/views/Home/components/ForYou.vue#L16
interface VideoElement {
  uniqueId: string
  item?: UsableWebRecommendationItem
}

interface AppVideoElement {
  uniqueId: string
  item?: AppVideoItem
}

const gridClass = computed((): string => {
  if (props.gridLayout === 'adaptive')
    return 'grid-adaptive'
  if (props.gridLayout === 'twoColumns')
    return 'grid-two-columns'
  return 'grid-one-column'
})

const videoList = ref<VideoElement[]>([])
const appVideoList = ref<AppVideoElement[]>([])
const isLoading = ref<boolean>(false)
const needToLoginFirst = ref<boolean>(false)
const containerRef = ref<HTMLElement>() as Ref<HTMLElement>
const refreshIdx = ref<number>(1)
const noMoreContent = ref<boolean>(false)
const loadFailed = ref<boolean>(false)
const contextInvalidated = ref<boolean>(false)
const { handleReachBottom, handlePageRefresh, haveScrollbar } = useBewlyApp()
const activatedAppVideo = ref<AppVideoItem | null>()
const videoCardRef = ref(null)
const showDislikeDialog = ref<boolean>(false)
const selectedDislikeReason = ref<number>(1)
const PAGE_SIZE = 30
let requestGeneration = 0
let lastWakeRetryAt = 0
const WAKE_RETRY_COOLDOWN_MS = 3000
// 过滤器连续滤空整页的兜底次数,避免个别过滤条件直接掐死整条推荐流
const MAX_CONSECUTIVE_FILTERED_EMPTY_PAGES = 3
let consecutiveFilteredEmptyPages = 0

const hasVisibleItems = computed(() =>
  settings.value.recommendationMode === 'web'
    ? videoList.value.some(v => v.item)
    : appVideoList.value.some(v => v.item),
)

function tryAutoRecoverOnWake() {
  if (document.visibilityState === 'hidden')
    return
  if (isLoading.value || needToLoginFirst.value || hasVisibleItems.value)
    return
  if (!loadFailed.value && !noMoreContent.value)
    return
  if (!isBackgroundMessagingAvailable()) {
    contextInvalidated.value = true
    return
  }
  const now = Date.now()
  if (now - lastWakeRetryAt < WAKE_RETRY_COOLDOWN_MS)
    return
  lastWakeRetryAt = now
  initData().catch(console.error)
}

useEventListener(document, 'visibilitychange', tryAutoRecoverOnWake)
useEventListener(window, 'online', tryAutoRecoverOnWake)

function reloadCurrentPage() {
  location.reload()
}

onKeyStroke((e: KeyboardEvent) => {
  if (showDislikeDialog.value) {
    const dislikeReasons = activatedAppVideo.value?.three_point_v2?.find(option => option.type === ThreePointV2Type.Dislike)?.reasons || []

    if (e.key >= '0' && e.key <= '9') {
      e.preventDefault()
      dislikeReasons.forEach((reason) => {
        if (dislikeReasons[Number(e.key) - 1] && reason.id === dislikeReasons[Number(e.key) - 1].id)
          selectedDislikeReason.value = reason.id
      })
    }
    else if (e.key === 'ArrowUp') {
      e.preventDefault()
      const currentIndex = dislikeReasons.findIndex(reason => selectedDislikeReason.value === reason.id)
      if (currentIndex > 0)
        selectedDislikeReason.value = dislikeReasons[currentIndex - 1].id
    }
    else if (e.key === 'ArrowDown') {
      e.preventDefault()
      const currentIndex = dislikeReasons.findIndex(reason => selectedDislikeReason.value === reason.id)
      if (currentIndex < dislikeReasons.length - 1)
        selectedDislikeReason.value = dislikeReasons[currentIndex + 1].id
    }
  }
})

watch(() => settings.value.recommendationMode, () => {
  initData()
})

onMounted(() => {
  // Delay by 0.2 seconds to obtain the `settings.value.recommendationMode` value
  // otherwise the `settings.value.recommendationMode` value will be undefined
  // i have no idea to fix that...
  setTimeout(() => {
    initData()
  }, 200)

  initPageAction()
})

onActivated(() => {
  initPageAction()
})

async function initData() {
  requestGeneration++
  refreshIdx.value = 1
  noMoreContent.value = false
  loadFailed.value = false
  contextInvalidated.value = isExtensionContextInvalidated()
  needToLoginFirst.value = false
  consecutiveFilteredEmptyPages = 0
  videoList.value.length = 0
  appVideoList.value.length = 0
  await getData(requestGeneration)
}

async function getData(generation = requestGeneration) {
  emit('beforeLoading')
  isLoading.value = true
  try {
    if (settings.value.recommendationMode === 'web') {
      await getRecommendVideos(generation)
    }
    else {
      for (let i = 0; i < 3; i++)
        await getAppRecommendVideos(generation)
    }
  }
  finally {
    if (generation === requestGeneration) {
      isLoading.value = false
      emit('afterLoading')
    }
  }
}

function initPageAction() {
  handleReachBottom.value = async () => {
    if (isLoading.value)
      return
    if (noMoreContent.value)
      return

    getData().catch(console.error)
  }

  handlePageRefresh.value = async () => {
    if (isLoading.value)
      return

    initData().catch(console.error)
  }
}

async function getRecommendVideos(generation = requestGeneration): Promise<void> {
  if (generation !== requestGeneration)
    return
  try {
    let i = 0
    if (!filterFunc.value || (videoList.value.length < PAGE_SIZE && filterFunc.value)) {
      const pendingVideos: VideoElement[] = Array.from({
        length: videoList.value.length < PAGE_SIZE ? PAGE_SIZE - videoList.value.length : PAGE_SIZE,
      }, () => ({
        uniqueId: `unique-id-${(videoList.value.length || 0) + i++})}`,
      } satisfies VideoElement))

      videoList.value.push(...pendingVideos)
    }

    const currentRefreshIdx = refreshIdx.value
    const response: forYouResult | undefined = await api.video.getRecommendVideos({
      fresh_idx: currentRefreshIdx,
      ps: PAGE_SIZE,
    })

    if (generation !== requestGeneration)
      return

    if (!response) {
      contextInvalidated.value = isExtensionContextInvalidated()
      loadFailed.value = true
      return
    }

    if (response.code === 0) {
      if (!response.data || !Array.isArray(response.data.item)) {
        noMoreContent.value = true
        return
      }
      refreshIdx.value++
      const resData = [] as UsableWebRecommendationItem[]

      response.data.item.forEach((item: VideoItem) => {
        if (!isUsableWebRecommendationItem(item))
          return

        if (!filterFunc.value || filterFunc.value(item))
          resData.push(item)
      })
      if (!response.data.item.length) {
        // 接口本身已经没有更多内容
        noMoreContent.value = true
      }
      else if (!resData.length) {
        // 整页被过滤器滤空:允许连续若干页,而不是立即终止整条推荐流
        consecutiveFilteredEmptyPages++
        if (consecutiveFilteredEmptyPages >= MAX_CONSECUTIVE_FILTERED_EMPTY_PAGES)
          noMoreContent.value = true
      }
      else {
        consecutiveFilteredEmptyPages = 0
      }

      // when videoList has length property, it means it is the first time to load
      if (!videoList.value.length) {
        videoList.value = resData.map(item => ({ uniqueId: `${item.id}`, item }))
      }
      else {
        resData.forEach((item) => {
          // If the `filterFunc` is unset, indicating that the user hasn't specified the filter,
          // skep the `findFirstEmptyItemIndex` check to enhance the performance
          if (!filterFunc.value) {
            videoList.value.push({
              uniqueId: `${item.id}`,
              item,
            })
          }
          else {
            const findFirstEmptyItemIndex = videoList.value.findIndex(video => !video.item)
            if (findFirstEmptyItemIndex !== -1) {
              videoList.value[findFirstEmptyItemIndex] = {
                uniqueId: `${item.id}`,
                item,
              }
            }
            else {
              videoList.value.push({
                uniqueId: `${item.id}`,
                item,
              })
            }
          }
        })
      }
    }
    else if (response.code === 62011) {
      needToLoginFirst.value = true
    }
    else {
      console.error('Failed to load web recommendations:', response.code, response.message)
      loadFailed.value = true
    }
  }
  catch (error) {
    if (generation === requestGeneration) {
      console.error('Failed to request web recommendations:', error)
      contextInvalidated.value = isExtensionContextInvalidated()
      loadFailed.value = true
    }
  }
  finally {
    if (generation === requestGeneration) {
      const filledItems = videoList.value.filter(video => video.item)
      videoList.value = filledItems

      if (!needToLoginFirst.value && !noMoreContent.value && !loadFailed.value) {
        await nextTick()
        if (!await haveScrollbar() || filledItems.length < PAGE_SIZE || filledItems.length < 1)
          await getRecommendVideos(generation)
      }
    }
  }
}

async function getAppRecommendVideos(generation = requestGeneration): Promise<void> {
  if (generation !== requestGeneration)
    return
  try {
    let i = 0
    if (!appFilterFunc.value || (appVideoList.value.length < PAGE_SIZE && appFilterFunc.value)) {
      const pendingVideos: AppVideoElement[] = Array.from({
        length: appVideoList.value.length < PAGE_SIZE ? PAGE_SIZE - appVideoList.value.length : PAGE_SIZE,
      }, () => ({
        uniqueId: `unique-id-${(appVideoList.value.length || 0) + i++})}`,
      } satisfies AppVideoElement))

      appVideoList.value.push(...pendingVideos)
    }

    const response: AppForYouResult | undefined = await api.video.getAppRecommendVideos({
      access_key: accessKey.value,
      s_locale: settings.value.language === LanguageType.Mandarin_TW || settings.value.language === LanguageType.Cantonese ? 'zh-Hant_TW' : 'zh-Hans_CN',
      c_locate: settings.value.language === LanguageType.Mandarin_TW || settings.value.language === LanguageType.Cantonese ? 'zh-Hant_TW' : 'zh-Hans_CN',
      appkey: TVAppKey.appkey,
      idx: appVideoList.value.length > 0 ? appVideoList.value[appVideoList.value.length - 1].item?.idx : 1,
    })

    if (generation !== requestGeneration)
      return

    if (!response) {
      contextInvalidated.value = isExtensionContextInvalidated()
      loadFailed.value = true
      return
    }

    if (response.code === 0) {
      if (!response.data || !Array.isArray(response.data.items)) {
        noMoreContent.value = true
        return
      }
      const resData = [] as AppVideoItem[]

      response.data.items.forEach((item: AppVideoItem) => {
        // Remove banner & ad cards
        if (!item.card_type.includes('banner') && item.card_type !== 'cm_v1' && (!appFilterFunc.value || appFilterFunc.value(item)))
          resData.push(item)
      })

      // when videoList has length property, it means it is the first time to load
      if (!appVideoList.value.length) {
        appVideoList.value = resData.map(item => ({ uniqueId: `${item.idx}`, item }))
      }
      else {
        resData.forEach((item) => {
          // If the `appFilterFunc` is unset, indicating that the user hasn't specified the filter,
          // skep the `findFirstEmptyItemIndex` check to enhance the performance
          if (!appFilterFunc.value) {
            appVideoList.value.push({
              uniqueId: `${item.idx}`,
              item,
            })
          }
          else {
            const findFirstEmptyItemIndex = appVideoList.value.findIndex(video => !video.item)
            if (findFirstEmptyItemIndex !== -1) {
              appVideoList.value[findFirstEmptyItemIndex] = {
                uniqueId: `${item.idx}`,
                item,
              }
            }
            else {
              appVideoList.value.push({
                uniqueId: `${item.idx}`,
                item,
              })
            }
          }
        })
      }

      if (!response.data.items.length) {
        // 接口本身已经没有更多内容
        noMoreContent.value = true
      }
      else if (!resData.length) {
        // 整页被过滤器滤空:允许连续若干页,而不是立即终止整条推荐流
        consecutiveFilteredEmptyPages++
        if (consecutiveFilteredEmptyPages >= MAX_CONSECUTIVE_FILTERED_EMPTY_PAGES)
          noMoreContent.value = true
      }
      else {
        consecutiveFilteredEmptyPages = 0
      }
    }
    else if (response.code === 62011) {
      needToLoginFirst.value = true
    }
    else {
      console.error('Failed to load app recommendations:', response.code, response.message)
      loadFailed.value = true
    }
  }
  catch (error) {
    if (generation === requestGeneration) {
      console.error('Failed to request app recommendations:', error)
      contextInvalidated.value = isExtensionContextInvalidated()
      loadFailed.value = true
    }
  }
  finally {
    if (generation === requestGeneration) {
      const filledItems = appVideoList.value.filter(video => video.item)
      appVideoList.value = filledItems

      if (!needToLoginFirst.value && !noMoreContent.value && !loadFailed.value) {
        await nextTick()
        if (!await haveScrollbar() || filledItems.length < PAGE_SIZE || filledItems.length < 1)
          await getAppRecommendVideos(generation)
      }
    }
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

    <div
      v-else
      ref="containerRef"
      m="b-0 t-0" relative w-full h-full
      :class="gridClass"
    >
      <template v-if="settings.recommendationMode === 'web'">
        <VideoCard
          v-for="video in videoList"
          :key="video.uniqueId"
          :skeleton="!video.item"
          type="rcmd"
          :video="video.item ? {
            id: video.item.id,
            duration: video.item.duration,
            title: video.item.title,
            cover: video.item.pic,
            author: {
              name: video.item.owner.name,
              authorFace: video.item.owner.face,
              followed: !!video.item.is_followed,
              mid: video.item.owner.mid,
            },
            view: video.item.stat.view,
            danmaku: video.item.stat.danmaku,
            publishedTimestamp: video.item.pubdate,
            bvid: video.item.bvid,
            cid: video.item.cid,
          } : undefined"
          show-preview
          :horizontal="gridLayout !== 'adaptive'"
          more-btn
        />
      </template>
      <template v-else>
        <VideoCard
          v-for="video in appVideoList"
          :key="video.uniqueId"
          ref="videoCardRef"
          :skeleton="!video.item"
          type="appRcmd"
          :video="video.item ? {
            id: video.item.args.aid ?? 0,
            durationStr: video.item.cover_right_text,
            title: `${video.item.title}`,
            cover: `${video.item.cover}`,
            author: {
              name: video.item?.mask?.avatar.text,
              authorFace: video.item?.mask?.avatar.cover || video.item?.avatar?.cover,
              followed: video.item?.bottom_rcmd_reason === '已关注' || video.item?.bottom_rcmd_reason === '已關注',
              mid: video.item?.mask?.avatar.up_id,
            },
            capsuleText: video.item?.desc?.split('·')[1],
            bvid: video.item.bvid,
            viewStr: video.item.cover_left_text_1,
            danmakuStr: video.item.cover_left_text_2,
            cid: video.item?.player_args?.cid,
            goto: video.item?.goto,
            url: video.item?.goto === 'bangumi' ? video.item.uri : '',
            type: video.item.card_goto === 'bangumi' ? 'bangumi' : isVerticalVideo(video.item.uri!) ? 'vertical' : 'horizontal',
            threePointV2: video.item?.three_point_v2,
          } : undefined"
          show-preview
          :horizontal="gridLayout !== 'adaptive'"
          more-btn
        />
        <!-- :more-options="video.three_point_v2" -->
      </template>
    </div>

    <Loading v-show="isLoading" />
    <!-- load failed / extension reloaded -->
    <Empty
      v-if="loadFailed && !isLoading && !needToLoginFirst"
      class="pb-4"
      :description="contextInvalidated ? '扩展已更新或重载，请刷新页面恢复内容' : $t('common.no_more_content')"
    >
      <Button type="primary" @click="contextInvalidated ? reloadCurrentPage() : initData()">
        {{ $t('common.operation.refresh') }}
      </Button>
    </Empty>
    <!-- no more content -->
    <Empty v-else-if="noMoreContent && !isLoading" class="pb-4" :description="$t('common.no_more_content')">
      <Button v-if="!hasVisibleItems" type="primary" @click="initData()">
        {{ $t('common.operation.refresh') }}
      </Button>
    </Empty>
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
