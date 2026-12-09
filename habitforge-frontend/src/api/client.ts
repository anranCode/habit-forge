import axios, { AxiosError } from 'axios'
import type { ApiResult } from '@/types'
import { getToken, clearToken } from '@/utils/storage'
import { getApiBase } from '@/config/api'
import { toast } from './feedback'

const client = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL as string,
  timeout: 15000
})

// 请求拦截：注入 token + 每次请求重新取 baseURL
// （APK 里用户可以在登录页改服务器地址，改完不用重启，下次请求就生效）
client.interceptors.request.use((config) => {
  config.baseURL = getApiBase()
  const token = getToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

/**
 * 响应拦截：解包统一包体。
 *
 * 后端成功也返回 { code, message, data }，所以业务层拿到的直接是 data；
 * 失败分两类——HTTP 非 2xx（走 error 分支）与 HTTP 200 但 code !== 200（业务错误）。
 */
client.interceptors.response.use(
  (response) => {
    const body = response.data as ApiResult
    if (body.code !== 200) {
      toast.error(body.message || '请求失败')
      return Promise.reject(new Error(body.message))
    }
    return body.data as never
  },
  (error: AxiosError<ApiResult>) => {
    const status = error.response?.status
    const msg = error.response?.data?.message
    if (status === 401) {
      clearToken()
      toast.warning(msg || '登录已过期，请重新登录')
      if (!location.pathname.startsWith('/login') && !location.pathname.startsWith('/register')) {
        location.href = '/login'
      }
    } else if (status === 429) {
      toast.warning(msg || '操作太频繁，请稍后再试')
    } else {
      toast.error(msg || error.message || '网络异常')
    }
    return Promise.reject(error)
  }
)

export default client
