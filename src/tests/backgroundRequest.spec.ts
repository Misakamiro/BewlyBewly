import { describe, expect, it, vi } from 'vitest'

import API_SPONSOR_BLOCK, {
  buildSponsorBlockEndpoints,
  DEFAULT_SPONSOR_BLOCK_SERVERS,
  normalizeSponsorBlockServerUrl,
  parseSponsorBlockResponse,
} from '~/background/messageListeners/api/sponsorBlock'
import { TABS_MESSAGE } from '~/background/messageListeners/tabs'
import {
  apiListenerFactory,
  createTimeoutSignal,
  REQUEST_TIMEOUT_MS,
  toJsonHandler,
} from '~/background/utils'

vi.mock('webextension-polyfill', () => {
  // 后台模块在导入时会引用 polyfill;测试环境没有真实扩展 API,铺一个最小替身
  const api = { cookies: { getAll: vi.fn(async () => []) } }
  return { ...api, default: api }
})

describe('createTimeoutSignal', () => {
  it('uses a positive timeout', () => {
    expect(REQUEST_TIMEOUT_MS).toBeGreaterThan(0)
  })

  it('aborts once the timeout elapses', async () => {
    const signal = createTimeoutSignal(10)

    expect(signal).toBeInstanceOf(AbortSignal)
    expect(signal?.aborted).toBe(false)

    await new Promise<void>((resolve) => {
      signal?.addEventListener('abort', () => resolve(), { once: true })
    })

    expect(signal?.aborted).toBe(true)
  })
})

describe('background request timeout wiring', () => {
  it('passes an abort signal to fetch, so a stalled request cannot hang the caller forever', async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => ({ ok: true, json: async () => ({}) }))
    vi.stubGlobal('fetch', fetchMock)

    const apiMap = {
      ping: {
        url: 'https://api.bilibili.com/x/test',
        _fetch: { method: 'GET' },
        afterHandle: [],
      },
    }

    const listener = apiListenerFactory(apiMap)
    await listener({ contentScriptQuery: 'ping' })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [, init] = fetchMock.mock.calls[0]
    expect(init?.signal).toBeInstanceOf(AbortSignal)

    vi.unstubAllGlobals()
  })
})

// 「正在关注 / 订阅剧集」曾因接口返回非 0 码(风控 4101133)被静默当成空列表,
// 坏了很久都没人发现。后台代理现在统一观察响应码并留痕;这组测试锁住该行为,
// 同时确认它不改变返回值。
describe('unexpected api code logging', () => {
  async function runWithCode(code: number) {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => ({ ok: true, json: async () => ({ code }) }))
    vi.stubGlobal('fetch', fetchMock)

    const apiMap = {
      ping: {
        url: 'https://api.bilibili.com/x/test',
        _fetch: { method: 'GET' },
        afterHandle: [toJsonHandler],
      },
    }

    const listener = apiListenerFactory(apiMap)
    const result = await listener({ contentScriptQuery: 'ping' })

    const warnings = warn.mock.calls.map(call => String(call[0]))
    warn.mockRestore()
    vi.unstubAllGlobals()
    return { result, warnings }
  }

  it('warns when an endpoint returns an unexpected code, without touching the result', async () => {
    const { result, warnings } = await runWithCode(4101133)

    expect(result).toEqual({ code: 4101133 })
    expect(warnings).toHaveLength(1)
    expect(warnings[0]).toContain('4101133')
    expect(warnings[0]).toContain('/x/test')
  })

  it('stays silent for a healthy response and for the normal not-logged-in code', async () => {
    expect((await runWithCode(0)).warnings).toHaveLength(0)
    expect((await runWithCode(-101)).warnings).toHaveLength(0)
  })
})

describe('sponsorBlock failover and safe response parsing', () => {
  it('returns [] immediately on 404 without logging console.error or hitting backup nodes', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const html404 = '<html>\r\n<head><title>404 Not Found</title></head><body>404</body></html>'
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => ({
      ok: false,
      status: 404,
      statusText: 'Not Found',
      text: async () => html404,
    }))
    vi.stubGlobal('fetch', fetchMock)

    const listener = apiListenerFactory(API_SPONSOR_BLOCK)
    const result = await listener({ contentScriptQuery: 'getSponsorSegments', videoID: 'BV1bNSJzLEQt' })

    expect(result).toEqual([])
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(String(fetchMock.mock.calls[0][0])).toContain(`${DEFAULT_SPONSOR_BLOCK_SERVERS[0]}/api/skipSegments`)
    expect(fetchMock.mock.calls[0][1]?.credentials).toBe('omit')
    expect(errSpy).not.toHaveBeenCalled()

    errSpy.mockRestore()
    vi.unstubAllGlobals()
  })

  it('fails over to the secondary primary node when the first node returns 502 HTML or network error', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const valid = [{ UUID: 'u1', segment: [10, 20], category: 'sponsor', actionType: 'skip' }]
    let callCount = 0
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => {
      callCount++
      if (callCount === 1) {
        return {
          ok: false,
          status: 502,
          text: async () => '<html>Bad Gateway</html>',
        }
      }
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify(valid),
      }
    })
    vi.stubGlobal('fetch', fetchMock)

    const listener = apiListenerFactory(API_SPONSOR_BLOCK)
    const result = await listener({ contentScriptQuery: 'getSponsorSegments', videoID: 'BV1bY4y1v7Mb' })

    expect(result).toEqual(valid)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(String(fetchMock.mock.calls[0][0])).toContain(DEFAULT_SPONSOR_BLOCK_SERVERS[0])
    expect(String(fetchMock.mock.calls[1][0])).toContain(DEFAULT_SPONSOR_BLOCK_SERVERS[1])
    expect(errSpy).not.toHaveBeenCalled()

    errSpy.mockRestore()
    vi.unstubAllGlobals()
  })

  it('normalizes custom https server URLs and ignores invalid or non-https values', () => {
    expect(normalizeSponsorBlockServerUrl('https://bsb.rhinelab.top/')).toBe('https://bsb.rhinelab.top')
    expect(normalizeSponsorBlockServerUrl('https://example.com/bsb///?a=1')).toBe('https://example.com/bsb')
    expect(normalizeSponsorBlockServerUrl('http://insecure.example.com')).toBeNull()
    expect(normalizeSponsorBlockServerUrl('javascript:alert(1)')).toBeNull()
    expect(normalizeSponsorBlockServerUrl('')).toBeNull()

    expect(buildSponsorBlockEndpoints('https://bsb.rhinelab.top/')).toEqual([
      'https://bsb.rhinelab.top/api/skipSegments',
      `${DEFAULT_SPONSOR_BLOCK_SERVERS[0]}/api/skipSegments`,
      `${DEFAULT_SPONSOR_BLOCK_SERVERS[1]}/api/skipSegments`,
    ])
    expect(buildSponsorBlockEndpoints('http://bad.example.com')).toEqual([
      `${DEFAULT_SPONSOR_BLOCK_SERVERS[0]}/api/skipSegments`,
      `${DEFAULT_SPONSOR_BLOCK_SERVERS[1]}/api/skipSegments`,
    ])
  })

  it('parses valid arrays and rejects non-JSON or 5xx responses cleanly', async () => {
    expect(await parseSponsorBlockResponse({
      ok: false,
      status: 502,
      text: async () => '<html>Bad Gateway</html>',
    } as Response)).toEqual({ ok: false, segments: [] })

    expect(await parseSponsorBlockResponse({
      ok: true,
      status: 200,
      text: async () => '<html>captive portal</html>',
    } as Response)).toEqual({ ok: false, segments: [] })

    const valid = [{ UUID: 'u1', segment: [10, 20], category: 'sponsor' }]
    expect(await parseSponsorBlockResponse({
      ok: true,
      status: 200,
      text: async () => JSON.stringify(valid),
    } as Response)).toEqual({ ok: true, segments: valid })
  })
})

describe('apiListenerFactory cross-talk and HTTP error handling', () => {
  it('synchronously returns undefined without error for ignored tab messages', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const listener = apiListenerFactory({}, new Set<string>(Object.values(TABS_MESSAGE)))
    const ret = listener({ contentScriptQuery: TABS_MESSAGE.OPEN_LINK_IN_BACKGROUND, url: 'https://www.bilibili.com/' })

    expect(ret).toBeUndefined()
    expect(errSpy).not.toHaveBeenCalled()
    errSpy.mockRestore()
  })

  it('turns non-JSON HTTP error pages into readable HTTP status errors in toJsonHandler', async () => {
    const res = {
      ok: false,
      status: 502,
      statusText: 'Bad Gateway',
      headers: new Headers({ 'content-type': 'text/html' }),
      json: async () => {
        throw new SyntaxError('Unexpected token <')
      },
    } as unknown as Response

    await expect(toJsonHandler(res)).rejects.toThrow('HTTP 502 Bad Gateway')
  })
})
