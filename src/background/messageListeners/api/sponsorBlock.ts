import type { APIMAP } from '../../utils'
import { createTimeoutSignal, serializeParams } from '../../utils'

// Re:BilibiliSponsorBlock 社区数据库官方双主节点(原 bsbsb.top 已于 2026-12-04 停服)。
// 默认优先 Cloudflare 全球加速节点,失败/超时自动故障转移至新加坡主库。
export const DEFAULT_SPONSOR_BLOCK_SERVERS = [
  'https://bsb.mugendaimewtype.com',
  'https://bsb.prts.cc',
] as const

export const SPONSOR_BLOCK_NODE_TIMEOUT_MS = 6000
const DEFAULT_CATEGORIES = '["sponsor","selfpromo"]'

export interface SponsorBlockQueryParams {
  contentScriptQuery?: string
  videoID?: string
  categories?: string
  serverUrl?: string
}

// 仅接受合法的 https:// 服务器根地址(可含可选子路径前缀),自动去除末尾斜杠与查询串
export function normalizeSponsorBlockServerUrl(raw: unknown): string | null {
  if (typeof raw !== 'string')
    return null
  const trimmed = raw.trim()
  if (!trimmed)
    return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'https:')
      return null
    const path = parsed.pathname.replace(/\/+$/, '')
    return `${parsed.origin}${path}`
  }
  catch {
    return null
  }
}

export function buildSponsorBlockEndpoints(customServer?: unknown): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  const normalizedCustom = normalizeSponsorBlockServerUrl(customServer)
  for (const base of [normalizedCustom, ...DEFAULT_SPONSOR_BLOCK_SERVERS]) {
    if (!base || seen.has(base))
      continue
    seen.add(base)
    out.push(`${base}/api/skipSegments`)
  }
  return out
}

// 协议约定:无推广分段时服务端返回 HTTP 200 [] 或 HTTP 404;
// 上游临时 5xx/非 JSON HTML 响应由调用方决定是否切换备用节点,均不抛 SyntaxError 刷爆错误面板。
export async function parseSponsorBlockResponse(response: Response): Promise<{ ok: boolean, segments: any[] }> {
  if (response.status === 404)
    return { ok: true, segments: [] }
  if (!response.ok)
    return { ok: false, segments: [] }

  try {
    const text = await response.text()
    const parsed = JSON.parse(text)
    if (Array.isArray(parsed))
      return { ok: true, segments: parsed }
    return { ok: false, segments: [] }
  }
  catch {
    return { ok: false, segments: [] }
  }
}

async function getSponsorSegments(message: SponsorBlockQueryParams): Promise<any[]> {
  const videoID = typeof message?.videoID === 'string' ? message.videoID.trim() : ''
  if (!videoID)
    return []

  const categories = typeof message?.categories === 'string' && message.categories
    ? message.categories
    : DEFAULT_CATEGORIES
  const query = serializeParams({ videoID, categories })
  const endpoints = buildSponsorBlockEndpoints(message?.serverUrl)

  for (const endpoint of endpoints) {
    try {
      const signal = createTimeoutSignal(SPONSOR_BLOCK_NODE_TIMEOUT_MS)
      const response = await fetch(`${endpoint}?${query}`, {
        method: 'GET',
        // 严格匿名请求:绝不附带任何 B 站 Cookie 或凭证
        credentials: 'omit',
        ...(signal ? { signal } : {}),
      })
      const parsed = await parseSponsorBlockResponse(response)
      if (parsed.ok)
        return parsed.segments
    }
    catch {
      // 当前节点网络异常或超时,自动尝试下一个备用节点
    }
  }

  return []
}

const API_SPONSOR_BLOCK = {
  getSponsorSegments,
} satisfies APIMAP

export default API_SPONSOR_BLOCK
