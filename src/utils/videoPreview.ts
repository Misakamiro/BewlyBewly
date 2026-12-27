import type { VideoPreviewResult } from '~/models/video/videoPreview'

// B 站 playurl 返回的 PCDN/MCDN 节点在浏览器 <video> 直连预览时经常直接 ERR_CONNECTION_CLOSED
// 或被网络策略拦截;优先使用 backup_url 中的官方 UPOS/常规节点,PCDN 仅作末尾兜底。
const PCDN_HOST_RE = /(?:\.edge\.mountaintoys\.cn|\.mcdn\.bilivideo\.cn|\.szbdyd\.com)$/i
const OFFICIAL_BILIVIDEO_HOST_RE = /^(?:upos-|cn-).+\.bilivideo\.com$/i
const EXPIRY_LEAD_SECONDS = 60

export function normalizePreviewUrl(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed)
    return ''
  if (trimmed.startsWith('http://'))
    return `https://${trimmed.slice('http://'.length)}`
  return trimmed
}

export function isPcdnPreviewUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    if (parsed.port && parsed.port !== '443' && parsed.port !== '80')
      return true
    return PCDN_HOST_RE.test(parsed.hostname)
  }
  catch {
    return false
  }
}

export function isOfficialUposPreviewUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    if (parsed.port && parsed.port !== '443')
      return false
    return OFFICIAL_BILIVIDEO_HOST_RE.test(parsed.hostname)
  }
  catch {
    return false
  }
}

export function extractPreviewCandidates(res: VideoPreviewResult | undefined): string[] {
  const d0 = res?.code === 0 ? res.data?.durl?.[0] : undefined
  if (!d0)
    return []

  const rawList: string[] = []
  if (typeof d0.url === 'string' && d0.url)
    rawList.push(d0.url)
  if (Array.isArray(d0.backup_url)) {
    for (const u of d0.backup_url) {
      if (typeof u === 'string' && u)
        rawList.push(u)
    }
  }

  const seen = new Set<string>()
  const official: string[] = []
  const standard: string[] = []
  const pcdn: string[] = []

  for (const raw of rawList) {
    const url = normalizePreviewUrl(raw)
    if (!url || seen.has(url))
      continue
    seen.add(url)

    if (isPcdnPreviewUrl(url))
      pcdn.push(url)
    else if (isOfficialUposPreviewUrl(url))
      official.push(url)
    else
      standard.push(url)
  }

  return [...official, ...standard, ...pcdn]
}

export function isPreviewUrlExpired(url: string, nowSec = Math.floor(Date.now() / 1000)): boolean {
  if (!url)
    return true
  try {
    const deadlineParam = new URL(url).searchParams.get('deadline')
    if (!deadlineParam)
      return false
    const deadline = Number(deadlineParam)
    if (!Number.isFinite(deadline) || deadline <= 0)
      return false
    return nowSec >= deadline - EXPIRY_LEAD_SECONDS
  }
  catch {
    return false
  }
}
