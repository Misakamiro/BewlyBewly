// 对于fetch的常见后处理
// 1. 直接返回data
// 2. json化后返回data

import type Browser from 'webextension-polyfill'
import browser from 'webextension-polyfill'

type FetchAfterHandler = ((data: Response) => Promise<any>) | ((data: any) => any)

async function toJsonHandler(data: Response): Promise<any> {
  if (!data.ok) {
    const contentType = data.headers?.get?.('content-type') || ''
    if (contentType.includes('application/json'))
      return data.json()
    throw new Error(`HTTP ${data.status}${data.statusText ? ` ${data.statusText}` : ''}`)
  }
  return data.json()
}
function toData(data: Promise<any>): Promise<any> {
  return data
}

// if need sendResponse, use this
// return a FetchAfterHandler function
function sendResponseHandler(sendResponse: Function) {
  return (data: any) => sendResponse(data)
}

// 定义后处理流
const AHS: {
  J_D: FetchAfterHandler[]
  J_S: FetchAfterHandler[]
  S: FetchAfterHandler[]
} = {
  J_D: [toJsonHandler, toData],
  J_S: [toJsonHandler, sendResponseHandler],
  S: [sendResponseHandler],
}

interface Message {
  contentScriptQuery: string
  [key: string]: any
}

interface _FETCH {
  method: string
  headers?: {
    [key: string]: any
  }
  body?: any
}

interface API {
  url: string
  _fetch: _FETCH
  params?: {
    [key: string]: any
  }
  afterHandle: ((response: Response) => Response | Promise<Response>)[]
}
// 重载API 可以为函数
type APIFunction = (message: Message, sender?: any, sendResponse?: Function) => any
export type APIType = API | APIFunction
interface APIMAP {
  [key: string]: APIType
}

export function serializeParams(params: Record<string, any>): string {
  const urlParams = new URLSearchParams()
  for (const key in params) {
    const value = params[key]
    if (value !== undefined && value !== null)
      urlParams.append(key, String(value))
  }
  return urlParams.toString()
}

export function cloneHeaders(headers?: Record<string, any>): Record<string, any> {
  return { ...(headers ?? {}) }
}

// 后台代理请求的统一超时(毫秒)。B 站接口正常在 1-2 秒内返回,超过这个时间基本
// 可以认定卡死;继续等只会让调用方的 promise 永久 pending、页面加载态一直转。
export const REQUEST_TIMEOUT_MS = 15000

/**
 * 生成超时信号。`AbortSignal.timeout` 在目标环境(Chrome 103+ / Firefox 100+ /
 * Safari 16+)均可用;万一环境不支持则返回 undefined,请求行为退回改动前(不设超时),
 * 而不是让请求直接失败。
 */
export function createTimeoutSignal(ms: number): AbortSignal | undefined {
  if (typeof AbortSignal === 'undefined' || typeof AbortSignal.timeout !== 'function')
    return undefined
  return AbortSignal.timeout(ms)
}

export interface WebRequestHeader {
  name: string
  value?: string
}

// 判定一条 webRequest 是否需要改写头:
// - 携带 firefox-multi-account-cookie 的请求一律处理(凭证头不能未经转换上网)
// - 其余带关联文档的请求处理 Origin/Referer
// - 顶级导航等无文档且无凭证头的请求不动;
//   requestHeaders 缺失时放弃改写(返回空数组会清掉全部请求头)
export function shouldRewriteBilibiliRequestHeaders(
  requestHeaders: WebRequestHeader[] | undefined,
  documentUrl: string | undefined,
): boolean {
  if (!requestHeaders)
    return false
  if (requestHeaders.some(header => header.name === 'firefox-multi-account-cookie'))
    return true
  return Boolean(documentUrl)
}

// Firefox webRequest 头处理:
// - firefox-multi-account-cookie 只转换为 Cookie 头,自定义头本身不能留在网络上
// - Origin/Referer 统一改写为调用方给定的 headerOrigin
//   (扩展自身发起的请求伪装为 www.bilibili.com,页面发起的请求保持其文档 origin)
export function rewriteBilibiliRequestHeaders(
  requestHeaders: WebRequestHeader[],
  headerOrigin: string,
): WebRequestHeader[] {
  const rewritten: WebRequestHeader[] = []
  for (const header of requestHeaders) {
    if (header.name === 'firefox-multi-account-cookie') {
      rewritten.push({ name: 'cookie', value: header.value ?? '' })
      continue
    }
    if (header.name.toLowerCase() === 'origin' || header.name.toLowerCase() === 'referer')
      rewritten.push({ name: header.name, value: headerOrigin })
    else
      rewritten.push(header)
  }
  return rewritten
}

// Firefox 多账户容器:只收集 B 站域的 Cookie,
// 避免把容器里其他站点的凭据一起发给 B 站
export const FIREFOX_CONTAINER_COOKIE_DOMAIN = 'bilibili.com'

// 凭证头只允许发往 B 站自家域名;第三方 API 目标(如 BSB)一律不带。
// 自定义头的转换监听器只覆盖 B 站域名,非 B 站目标上的原始头会原样上网。
export function isBilibiliHostUrl(url: string): boolean {
  try {
    const { hostname } = new URL(url)
    return hostname === 'bilibili.com'
      || hostname === 'hdslb.com'
      || hostname.endsWith('.bilibili.com')
      || hostname.endsWith('.hdslb.com')
  }
  catch {
    return false
  }
}

export function getFirefoxContainerCookies(storeId: string) {
  return browser.cookies.getAll({ storeId, domain: FIREFOX_CONTAINER_COOKIE_DOMAIN })
}

// 内容脚本注入的站点 + 扩展自身页面之外,一律拒绝驱动后台 API 代理
const TRUSTED_MESSAGE_HOST_SUFFIXES = ['.bilibili.com', '.hdslb.com']

export function isTrustedMessageSender(sender?: Browser.Runtime.MessageSender): boolean {
  if (!sender)
    return true
  const url = sender.url ?? ''
  if (/^(?:chrome-extension|moz-extension|safari-web-extension|about):/.test(url))
    return true
  if (!url.startsWith('https://'))
    return false
  try {
    const { hostname } = new URL(url)
    return hostname === 'bilibili.com'
      || hostname === 'hdslb.com'
      || TRUSTED_MESSAGE_HOST_SUFFIXES.some(suffix => hostname.endsWith(suffix))
  }
  catch {
    return false
  }
}

// 工厂函数API_LISTENER_FACTORY
function apiListenerFactory(API_MAP: APIMAP, ignoredQueries?: ReadonlySet<string>) {
  return (message: Message, sender?: Browser.Runtime.MessageSender, sendResponse?: Function) => {
    const contentScriptQuery = message?.contentScriptQuery
    // 没有 contentScriptQuery 或属于其他后台监听器(如 tabs.ts 的 openLinkInBackground)的消息,
    // 必须同步返回 undefined(不能是 async 返回 Promise<undefined>),否则 webextension-polyfill
    // 会判定本监听器已接管该消息并抢先回包,同时刷出误报日志。
    if (!contentScriptQuery || ignoredQueries?.has(contentScriptQuery))
      return undefined

    if (!isTrustedMessageSender(sender)) {
      console.error(`Rejected message from untrusted sender: ${sender?.url ?? 'unknown'}`)
      return undefined
    }

    if (!API_MAP[contentScriptQuery]) {
      console.error(`Cannot find this contentScriptQuery: ${contentScriptQuery}`)
      return undefined
    }
    if (API_MAP[contentScriptQuery] instanceof Function)
      return (API_MAP[contentScriptQuery] as APIFunction)(message, sender, sendResponse)

    const api = API_MAP[contentScriptQuery] as API

    // eslint-disable-next-line node/prefer-global/process
    if (process.env.FIREFOX && sender && sender.tab && sender.tab.cookieStoreId
      && isBilibiliHostUrl(api.url)) {
      return getFirefoxContainerCookies(sender.tab.cookieStoreId)
        .then(cookies => doRequest(message, api, sendResponse, cookies))
    }

    return doRequest(message, api, sendResponse)
  }
}

function doRequest(message: Message, api: API, sendResponse?: Function, cookies?: Browser.Cookies.Cookie[]) {
  try {
    let { contentScriptQuery, ...rest } = message
    // rest above two part body or params
    rest = rest || {}

    let { _fetch, url, params = {}, afterHandle } = api
    const { method, body } = _fetch as _FETCH
    const headers = cloneHeaders((_fetch as _FETCH).headers)
    const isGET = method.toLocaleLowerCase() === 'get'
    // merge params and body
    const targetParams = Object.assign({}, params)
    let targetBody = Object.assign({}, body)
    Object.keys(rest).forEach((key) => {
      if (body && body[key] !== undefined)
        targetBody[key] = rest[key]
      else
        targetParams[key] = rest[key]
    })

    // generate params
    if (Object.keys(targetParams).length) {
      url += `?${serializeParams(targetParams)}`
    }
    // generate body
    if (!isGET) {
      targetBody = (headers && headers['Content-Type'] && headers['Content-Type'].includes('application/x-www-form-urlencoded'))
        ? new URLSearchParams(targetBody)
        : JSON.stringify(targetBody)
    }
    // generate cookies
    // 双保险:即便上游误传 cookies,非 B 站目标也绝不附加凭证头
    if (cookies && isBilibiliHostUrl(url)) {
      const cookieStr = cookies.map(cookie => `${cookie.name}=${cookie.value}`).join('; ')
      headers['firefox-multi-account-cookie'] = cookieStr
    }
    // get cant take body
    const fetchOpt: { method: string, headers: Record<string, any>, body?: any, signal?: AbortSignal } = { method, headers }
    !isGET && Object.assign(fetchOpt, { body: targetBody })
    const signal = createTimeoutSignal(REQUEST_TIMEOUT_MS)
    if (signal)
      fetchOpt.signal = signal
    // fetch and after handle
    let baseFunc = fetch(url, {
      ...fetchOpt,
    })
    afterHandle.forEach((func) => {
      if (func.name === sendResponseHandler.name && sendResponse)
        // sendResponseHandler 是一个特殊的后处理函数，需要传入sendResponse
        baseFunc = baseFunc.then(sendResponseHandler(sendResponse))
      else
        baseFunc = baseFunc.then(func)
    })
    // 单独挂一份 catch 只用于记录日志(带上请求目标,便于区分是哪个接口卡了);
    // 返回值仍是原 promise,调用方照旧拿到 rejection
    baseFunc.catch((error: unknown) => {
      console.error(`[BewlyBewly] 后台请求失败(${method} ${url}):`, error)
    })
    // 统一的可诊断日志:接口返回非 0 码时留一条痕迹。
    // 背景:「正在关注 / 订阅剧集」曾因非 0 码(风控 4101133)被各视图静默当成空列表,
    // 坏了很久都没人发现(见 0.41.18)。这里同样只观察、不改变返回值,
    // 一处覆盖所有走后台代理的接口。-101 是正常的未登录态,不刷日志。
    baseFunc.then((data: unknown) => {
      const code = data && typeof data === 'object' ? (data as { code?: unknown }).code : undefined
      if (typeof code === 'number' && code !== 0 && code !== -101)
        console.warn(`[BewlyBewly] 后台请求返回异常码 ${code}(${method} ${url})`)
    }).catch(() => {
      // 失败路径已由上面的 catch 记录
    })
    return baseFunc
  }
  catch (e) {
    console.error(e)
  }
}

export {
  type _FETCH,
  AHS,
  type API,
  apiListenerFactory,
  type APIMAP,
  type FetchAfterHandler,
  type Message,
  sendResponseHandler,
  toData,
  toJsonHandler,
}
