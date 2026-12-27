import type { API_COLLECTION } from '~/background/messageListeners/api'

type CamelCase<S extends string> = S extends `${infer P1}_${infer P2}${infer P3}`
  ? `${Lowercase<P1>}${Uppercase<P2>}${CamelCase<P3>}`
  : Lowercase<S>

type APIFunction<T = typeof API_COLLECTION> = {
  [K in keyof T as CamelCase<string & K>]: {
    // @ts-expect-error allow params
    [P in keyof T[K]]: T[K][P] extends Function ? T[K][P] : Lowercase<T[K][P]['_fetch']['method']> extends 'get' ? (options?: Partial<T[K][P]['params']>) => Promise<any> : (options?: Partial<T[K][P]['params'] & T[K][P]['_fetch']['body']>) => Promise<any>
  }
}

// 后台请求超时(15s)之上再加 5s 缓冲:若 MV3 Service Worker 在请求中途被浏览器终止且未关闭
// 消息通道,内容脚本的 Promise 也不会永远 pending 导致页面 isLoading 锁死。
export const CLIENT_MESSAGE_TIMEOUT_MS = 20000
const RETRY_DELAYS_MS = [400, 1200]

function getErrorMessage(error: unknown): string {
  if (error instanceof Error)
    return error.message
  return String(error ?? '')
}

export function isContextInvalidatedError(error: unknown): boolean {
  return /Extension context invalidated/i.test(getErrorMessage(error))
}

export function isReadOnlyQuery(query: string): boolean {
  return /^get[A-Z]/.test(query)
}

export function isRetryableMessageError(error: unknown, query: string): boolean {
  const msg = getErrorMessage(error)
  // Service Worker 休眠/冷启动尚未就绪:消息根本未送达后台,任意请求都可安全重试
  if (/Receiving end does not exist|Could not establish connection/i.test(msg))
    return true
  // 通道中途断开或唤醒瞬间网络抖动:只对只读查询重试,避免重复执行写操作
  if (isReadOnlyQuery(query) && /message port closed|Failed to fetch|NetworkError|Load failed|AbortError|timed out/i.test(msg))
    return true
  return false
}

export interface SendMessageOptions {
  send?: (payload: Record<string, any>) => Promise<any>
  retryDelaysMs?: number[]
  timeoutMs?: number
}

function sendWithTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  if (timeoutMs <= 0)
    return promise
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Background message timed out after ${timeoutMs}ms`))
    }, timeoutMs)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}

export async function sendApiMessageWithRetry(
  query: string,
  options?: object,
  cfg?: SendMessageOptions,
): Promise<any> {
  if (!isBackgroundMessagingAvailable())
    return undefined

  const send = cfg?.send ?? ((payload: Record<string, any>) => browser.runtime.sendMessage(payload))
  const retryDelays = cfg?.retryDelaysMs ?? RETRY_DELAYS_MS
  const timeoutMs = cfg?.timeoutMs ?? CLIENT_MESSAGE_TIMEOUT_MS
  const payload = {
    contentScriptQuery: query,
    ...options,
  }

  for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
    try {
      return await sendWithTimeout(Promise.resolve(send(payload)), timeoutMs)
    }
    catch (error) {
      if (isContextInvalidatedError(error)) {
        markBackgroundMessagingDisabled()
        return undefined
      }
      if (attempt < retryDelays.length && isRetryableMessageError(error, query)) {
        await new Promise(resolve => setTimeout(resolve, retryDelays[attempt]))
        if (!isBackgroundMessagingAvailable())
          return undefined
        continue
      }
      throw error
    }
  }
}

// eslint-disable-next-line ts/no-unsafe-declaration-merging
export interface APIClient extends APIFunction<typeof API_COLLECTION> {

}

// eslint-disable-next-line ts/no-unsafe-declaration-merging
export class APIClient {
  private readonly cache = new Map<string | symbol, any>()

  constructor() {
    // @ts-expect-error ignore
    return new Proxy({}, {
      get: (_, namespace) => { // namespace
        if (this.cache.has(namespace)) {
          return this.cache.get(namespace)
        }
        else {
          const api = new Proxy({}, {
            get(_, p) {
              return (options?: object) => sendApiMessageWithRetry(String(p), options)
            },
          })
          this.cache.set(namespace, api)
          return api
        }
      },
    })
  }
}

let backgroundMessagingDisabled = false

function markBackgroundMessagingDisabled() {
  if (backgroundMessagingDisabled)
    return
  backgroundMessagingDisabled = true
  console.warn('[BewlyBewly] 扩展已重载或更新,本页面的旧实例已停用后台通信;刷新页面即可恢复。')
}

export function isExtensionContextInvalidated(): boolean {
  return backgroundMessagingDisabled
}

// 扩展被重载/更新后,旧页面的扩展 context 已失效,继续调用 runtime API
// 只会抛 "Extension context invalidated"。这里统一检测并静默停摆,
// 刷新页面即可恢复。
export function isBackgroundMessagingAvailable(): boolean {
  if (backgroundMessagingDisabled)
    return false
  try {
    if (browser.runtime?.id)
      return true
  }
  catch {
    // polyfill 在 context 失效后可能直接抛错
  }
  markBackgroundMessagingDisabled()
  return false
}

const api = new APIClient()

export default api
