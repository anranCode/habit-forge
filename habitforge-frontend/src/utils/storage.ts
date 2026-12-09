const TOKEN_KEY = 'habitforge-token'

export const getToken = (): string | null => localStorage.getItem(TOKEN_KEY)

export const setToken = (token: string): void => localStorage.setItem(TOKEN_KEY, token)

export const clearToken = (): void => localStorage.removeItem(TOKEN_KEY)

/** 图片 objectKey → 走 vite 代理的可访问地址 */
export const imageUrl = (objectKey: string): string => {
  if (!objectKey) return ''
  if (/^https?:\/\//.test(objectKey)) return objectKey
  return `/images/${objectKey.replace(/^\//, '')}`
}
