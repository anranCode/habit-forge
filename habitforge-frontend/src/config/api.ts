import { Capacitor } from '@capacitor/core'

const STORAGE_KEY = 'habitforge.apiBase'

/** 构建时注入：Web 部署是 `/api/v1` 相对路径，走 nginx 同源代理 */
const BUILD_DEFAULT = (import.meta.env.VITE_API_BASE_URL as string) || '/api/v1'

/**
 * APK 里的默认后端地址。
 *
 * 构建时若 `.env.app` 注入了绝对地址（形如 http://1.2.3.4:8081/api/v1），直接用它，
 * 装完即可登录，用户不需要再配置；没注入才退回模拟器地址（10.0.2.2 是模拟器访问宿主机的固定地址）。
 */
const NATIVE_DEFAULT = /^https?:\/\//i.test(BUILD_DEFAULT)
  ? BUILD_DEFAULT
  : 'http://10.0.2.2:8080/api/v1'

export const isNative = (): boolean => Capacitor.isNativePlatform()

/**
 * 归一化用户输入的地址。
 *
 * 允许用户只填 `192.168.1.5:8081`，这里补全协议与路径；
 * 已经带 `/api/v1` 的不重复追加，末尾斜杠统一去掉（否则 axios 会拼出 `//auth/login`）。
 */
export function normalizeApiBase(input: string): string {
  let v = input.trim()
  if (!v) return ''
  if (!/^https?:\/\//i.test(v)) v = `http://${v}`
  v = v.replace(/\/+$/, '')
  if (!/\/api\/v\d+$/i.test(v)) v = `${v}/api/v1`
  return v
}

export function getApiBase(): string {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved) return saved
  return isNative() ? NATIVE_DEFAULT : BUILD_DEFAULT
}

export function setApiBase(input: string): void {
  const v = normalizeApiBase(input)
  if (v) localStorage.setItem(STORAGE_KEY, v)
  else localStorage.removeItem(STORAGE_KEY)
}
