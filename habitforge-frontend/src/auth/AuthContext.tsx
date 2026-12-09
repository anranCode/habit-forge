import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { LoginRequest, RegisterRequest, UserProfile } from '@/types'
import { apiLogin, apiLogout, apiMe, apiRegister } from '@/api'
import { clearToken, getToken, setToken } from '@/utils/storage'

interface AuthContextValue {
  user: UserProfile | null
  /** 首次校验本地 token 是否有效期间为 true */
  booting: boolean
  login: (data: LoginRequest) => Promise<void>
  register: (data: RegisterRequest) => Promise<void>
  logout: () => Promise<void>
  refreshMe: () => Promise<void>
  /** 打卡后本地加积分，避免为了刷一个数字再打一次 /auth/me */
  addPoints: (delta: number) => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null)
  const [booting, setBooting] = useState(true)

  const refreshMe = useCallback(async () => {
    const me = await apiMe()
    setUser(me)
  }, [])

  // 冷启动：有 token 才去校验；没有就直接结束 booting，交给路由守卫跳登录
  useEffect(() => {
    let alive = true
    const token = getToken()
    if (!token) {
      setBooting(false)
      return
    }
    apiMe()
      .then((me) => {
        if (alive) setUser(me)
      })
      .catch(() => {
        if (alive) setUser(null)
      })
      .finally(() => {
        if (alive) setBooting(false)
      })
    return () => {
      alive = false
    }
  }, [])

  const login = useCallback(async (data: LoginRequest) => {
    const res = await apiLogin(data)
    setToken(res.token)
    setUser(res.user)
  }, [])

  const register = useCallback(async (data: RegisterRequest) => {
    const res = await apiRegister(data)
    setToken(res.token)
    setUser(res.user)
  }, [])

  const logout = useCallback(async () => {
    try {
      await apiLogout()
    } catch {
      /* 服务端登出失败也要本地登出，否则用户被卡在登录态出不去 */
    }
    clearToken()
    setUser(null)
  }, [])

  const addPoints = useCallback((delta: number) => {
    setUser((prev) => (prev ? { ...prev, points: prev.points + delta } : prev))
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ user, booting, login, register, logout, refreshMe, addPoints }),
    [user, booting, login, register, logout, refreshMe, addPoints]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth 必须在 AuthProvider 内使用')
  return ctx
}
