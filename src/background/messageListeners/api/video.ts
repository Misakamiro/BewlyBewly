import type { APIMAP } from '../../utils'
import { AHS } from '../../utils'

const API_VIDEO = {
  getRecommendVideos: {
    url: 'https://api.bilibili.com/x/web-interface/wbi/index/top/feed/rcmd',
    _fetch: {
      method: 'get',
    },
    params: {
      fresh_type: 4,
      feed_version: 'V8',
      homepage_ver: 1,
      ps: 30,
      fresh_idx: 1,
    },
    afterHandle: AHS.J_D,
  },
  getAppRecommendVideos: {
    url: 'https://app.bilibili.com/x/v2/feed/index',
    _fetch: {
      method: 'get',
    },
    params: {
      build: 74800100,
      device: 'pad',
      mobi_app: 'iphone',
      c_locate: 'CN',
      s_locale: 'zh-CN',
      idx: 0,
      appkey: '27eb53fc9058f8c3',
      access_key: '',
    },
    afterHandle: AHS.J_D,
  },
  // https://github.com/indefined/UserScripts/blob/master/bilibiliHome/bilibiliHome.API.md#%E6%8F%90%E4%BA%A4%E4%B8%8D%E5%96%9C%E6%AC%A2
  dislikeVideo: {
    url: 'https://app.bilibili.com/x/feed/dislike',
    _fetch: {
      method: 'get',
    },
    params: {
      access_key: '',
      goto: '',
      id: 0,
      idx: '',
      reason_id: 1,
      device: '',
      mobi_app: '',
      build: 0,
      appkey: '',
      sign: '',
    },
    afterHandle: AHS.J_D,
  },
  // https://github.com/indefined/UserScripts/blob/master/bilibiliHome/bilibiliHome.API.md#%E6%92%A4%E9%94%80%E4%B8%8D%E5%96%9C%E6%AC%A2
  undoDislikeVideo: {
    url: 'https://app.bilibili.com/x/feed/dislike/cancel',
    _fetch: {
      method: 'get',
    },
    params: {
      access_key: '',
      goto: '',
      id: 0,
      idx: 0,
      reason_id: 1,
      device: '',
      mobi_app: '',
      build: 0,
      sign: '',
      appkey: '',
    },
    afterHandle: AHS.J_D,
  },
  // https://socialsisteryi.github.io/bilibili-API-collect/docs/video/info.html#%E8%8E%B7%E5%8F%96%E8%A7%86%E9%A2%91%E8%AF%A6%E7%BB%86%E4%BF%A1%E6%81%AF-web%E7%AB%AF
  getVideoInfo: {
    url: 'https://api.bilibili.com/x/web-interface/view',
    _fetch: {
      method: 'get',
    },
    params: {
      aid: '',
      bvid: '',
    },
    afterHandle: AHS.J_D,
  },
  // https://github.com/SocialSisterYi/bilibili-API-collect/blob/def57d7a70ed1f39080069ba0f40648ce6ce2b90/docs/video_ranking/popular.md#%E8%8E%B7%E5%8F%96%E5%BD%93%E5%89%8D%E7%83%AD%E9%97%A8%E8%A7%86%E9%A2%91%E5%88%97%E8%A1%A8
  getPopularVideos: {
    url: 'https://api.bilibili.com/x/web-interface/popular',
    _fetch: {
      method: 'get',
    },
    params: {
      pn: 1,
      ps: 20,
    },
    afterHandle: AHS.J_D,
  },
  // https://socialsisteryi.github.io/bilibili-API-collect/docs/video/videostream_url.html#%E8%8E%B7%E5%8F%96%E8%A7%86%E9%A2%91%E6%B5%81%E5%9C%B0%E5%9D%80-web%E7%AB%AF
  // 注意:未带 WBI 签名的 /x/player/wbi/playurl 在扩展后台请求时会大概率触发风控返回
  // { code: 0, data: { v_voucher: "..." } }(无 durl);且默认易分配不稳定的 PCDN 节点。
  // 改用 /x/player/playurl + platform=html5:不触发 v_voucher、直接返回 mp4 官方 CDN 节点。
  getVideoPreview: {
    url: 'https://api.bilibili.com/x/player/playurl',
    _fetch: {
      method: 'get',
    },
    params: {
      qn: 32,
      fnver: 0,
      fnval: 1,
      platform: 'html5',
      bvid: '',
      aid: undefined as number | undefined,
      cid: 0,
    },
    afterHandle: AHS.J_D,
  },
} satisfies APIMAP

export default API_VIDEO
