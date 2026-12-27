import { describe, expect, it, vi } from 'vitest'

import {
  isBackgroundMessagingAvailable,
  isExtensionContextInvalidated,
  isReadOnlyQuery,
  isRetryableMessageError,
  sendApiMessageWithRetry,
} from '~/utils/api'

vi.mock('webextension-polyfill', () => {
  const api = { runtime: { id: 'mock-extension-id' } }
  return { ...api, default: api }
})

describe('background messaging availability and retry', () => {
  it('allows messaging on a healthy extension context', () => {
    expect(isBackgroundMessagingAvailable()).toBe(true)
    expect(isExtensionContextInvalidated()).toBe(false)
  })

  it('classifies read-only queries and retryable transient errors accurately', () => {
    expect(isReadOnlyQuery('getRecommendVideos')).toBe(true)
    expect(isReadOnlyQuery('saveToWatchLater')).toBe(false)

    expect(isRetryableMessageError(new Error('Could not establish connection. Receiving end does not exist.'), 'saveToWatchLater')).toBe(true)
    expect(isRetryableMessageError(new Error('The message port closed before a response was received.'), 'getRecommendVideos')).toBe(true)
    expect(isRetryableMessageError(new Error('The message port closed before a response was received.'), 'saveToWatchLater')).toBe(false)
  })

  it('retries transient service-worker cold-start errors and succeeds', async () => {
    let calls = 0
    const send = vi.fn(async () => {
      calls++
      if (calls === 1)
        throw new Error('Could not establish connection. Receiving end does not exist.')
      return { code: 0, data: { ok: true } }
    })

    const res = await sendApiMessageWithRetry('getRecommendVideos', { fresh_idx: 1 }, {
      send,
      retryDelaysMs: [1, 1],
      timeoutMs: 1000,
    })

    expect(calls).toBe(2)
    expect(res).toEqual({ code: 0, data: { ok: true } })
  })

  it('does not retry mutating queries when the message port closes mid-flight', async () => {
    const send = vi.fn(async () => {
      throw new Error('The message port closed before a response was received.')
    })

    await expect(sendApiMessageWithRetry('saveToWatchLater', { aid: 1 }, {
      send,
      retryDelaysMs: [1, 1],
      timeoutMs: 1000,
    })).rejects.toThrow('message port closed')
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('rejects when background message hangs past client timeout', async () => {
    const send = vi.fn(() => new Promise(() => {}))

    await expect(sendApiMessageWithRetry('getUserInfo', {}, {
      send,
      retryDelaysMs: [],
      timeoutMs: 15,
    })).rejects.toThrow('timed out')
  })

  it('latches off immediately without retry when extension context is invalidated', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const send = vi.fn(async () => {
      throw new Error('Extension context invalidated.')
    })

    const res = await sendApiMessageWithRetry('getRecommendVideos', {}, {
      send,
      retryDelaysMs: [1, 1],
      timeoutMs: 1000,
    })

    expect(res).toBeUndefined()
    expect(send).toHaveBeenCalledTimes(1)
    expect(isExtensionContextInvalidated()).toBe(true)
    expect(isBackgroundMessagingAvailable()).toBe(false)
    warnSpy.mockRestore()
  })
})
