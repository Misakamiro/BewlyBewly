import { describe, expect, it, vi } from 'vitest'

import API_VIDEO from '~/background/messageListeners/api/video'
import type { VideoPreviewResult } from '~/models/video/videoPreview'
import {
  extractPreviewCandidates,
  isOfficialUposPreviewUrl,
  isPcdnPreviewUrl,
  isPreviewUrlExpired,
  normalizePreviewUrl,
} from '~/utils/videoPreview'

vi.mock('webextension-polyfill', () => {
  const api = { cookies: { getAll: vi.fn(async () => []) } }
  return { ...api, default: api }
})

function makePreviewResult(url: string, backupUrl: string[] | null): VideoPreviewResult {
  return {
    code: 0,
    message: '0',
    ttl: 1,
    data: {
      durl: [
        {
          order: 1,
          length: 10000,
          size: 1000,
          ahead: '',
          vhead: '',
          url,
          backup_url: backupUrl,
        },
      ],
    },
  } as VideoPreviewResult
}

describe('video preview CDN selection and expiry', () => {
  it('classifies PCDN/custom-port hosts vs official UPOS hosts', () => {
    expect(isPcdnPreviewUrl('https://svx42w.edge.mountaintoys.cn:4483/a.mp4')).toBe(true)
    expect(isPcdnPreviewUrl('https://xy123.mcdn.bilivideo.cn:4483/a.mp4')).toBe(true)
    expect(isPcdnPreviewUrl('https://node.szbdyd.com/a.mp4')).toBe(true)
    expect(isPcdnPreviewUrl('https://upos-sz-mirrorcoso1.bilivideo.com/a.mp4')).toBe(false)

    expect(isOfficialUposPreviewUrl('https://upos-sz-mirrorcoso1.bilivideo.com/a.mp4')).toBe(true)
    expect(isOfficialUposPreviewUrl('https://cn-sccd-ct-02-05.bilivideo.com/a.mp4')).toBe(true)
    expect(isOfficialUposPreviewUrl('https://svx42w.edge.mountaintoys.cn:4483/a.mp4')).toBe(false)
  })

  it('prefers official UPOS backup URLs ahead of flaky PCDN primary URLs, upgrades http, and deduplicates', () => {
    const res = makePreviewResult(
      'http://svx42w.edge.mountaintoys.cn:4483/v.mp4?deadline=2000000000',
      [
        'https://b-baaa.edge.mountaintoys.cn:4483/v.mp4?deadline=2000000000',
        'http://upos-sz-mirrorcoso1.bilivideo.com/v.mp4?deadline=2000000000',
        'https://upos-sz-mirrorcoso1.bilivideo.com/v.mp4?deadline=2000000000',
        'https://cn-sccd-ct-02-05.bilivideo.com/v.mp4?deadline=2000000000',
      ],
    )

    expect(extractPreviewCandidates(res)).toEqual([
      'https://upos-sz-mirrorcoso1.bilivideo.com/v.mp4?deadline=2000000000',
      'https://cn-sccd-ct-02-05.bilivideo.com/v.mp4?deadline=2000000000',
      'https://svx42w.edge.mountaintoys.cn:4483/v.mp4?deadline=2000000000',
      'https://b-baaa.edge.mountaintoys.cn:4483/v.mp4?deadline=2000000000',
    ])
  })

  it('returns empty candidates safely when response is missing, error, or lacks durl', () => {
    expect(extractPreviewCandidates(undefined)).toEqual([])
    expect(extractPreviewCandidates({ code: -404 } as VideoPreviewResult)).toEqual([])
    expect(extractPreviewCandidates({ code: 0, data: { durl: [] } } as unknown as VideoPreviewResult)).toEqual([])
    expect(normalizePreviewUrl('  http://example.com/a.mp4  ')).toBe('https://example.com/a.mp4')
  })

  it('detects expired or near-expiry signed playurl deadlines', () => {
    const url = 'https://upos-sz-mirrorcoso1.bilivideo.com/v.mp4?deadline=1700001000'
    expect(isPreviewUrlExpired(url, 1700000500)).toBe(false)
    // 提前 60 秒视为过期
    expect(isPreviewUrlExpired(url, 1700000940)).toBe(true)
    expect(isPreviewUrlExpired(url, 1700002000)).toBe(true)
    expect(isPreviewUrlExpired('https://upos-sz-mirrorcoso1.bilivideo.com/v.mp4', 1700002000)).toBe(false)
    expect(isPreviewUrlExpired('', 1700002000)).toBe(true)
  })

  it('uses the non-WBI html5 playurl endpoint to avoid v_voucher and flaky PCDN nodes', () => {
    expect(API_VIDEO.getVideoPreview.url).toBe('https://api.bilibili.com/x/player/playurl')
    expect(API_VIDEO.getVideoPreview.params.platform).toBe('html5')
    expect(API_VIDEO.getVideoPreview.params.fnval).toBe(1)
  })
})
