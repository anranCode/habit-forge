import { getApiBase } from '@/config/api'

const TOKEN_KEY = 'habitforge-token'

export const getToken = (): string | null => localStorage.getItem(TOKEN_KEY)

export const setToken = (token: string): void => localStorage.setItem(TOKEN_KEY, token)

export const clearToken = (): void => localStorage.removeItem(TOKEN_KEY)

/**
 * 图片地址归一化。
 *
 * 后端返回的是带 SigV4 预签名查询串的相对路径（`/images/{objectKey}?X-Amz-…`）——
 * 桶是私有的，没有签名查询串就是 403。
 *
 * - Web：同源，nginx 把 `/images/` 反代到 MinIO，相对路径直接用。
 * - APK：页面源是 `https://localhost`（Capacitor 从打包进 APK 的 assets 提供页面），
 *   相对路径会去 assets 里找 → 必然裂图。这里补上后端 origin，与 axios 的 baseURL 同源，
 *   用户在登录页改过「服务器地址」也一并跟着走。
 */
export const imageUrl = (src?: string | null): string => {
  if (!src) return ''
  if (/^https?:\/\//i.test(src)) return src
  const path = `/${src.replace(/^\/+/, '')}`
  const origin = getApiBase().replace(/\/api\/v\d+\/?$/i, '')
  return origin ? `${origin}${path}` : path
}
