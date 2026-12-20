import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { App as AntApp, ConfigProvider, Spin } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import { Capacitor, type PluginListenerHandle } from '@capacitor/core'
import { App as CapacitorApp } from '@capacitor/app'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import AppLayout from '@/components/AppLayout'
import { useAuth } from '@/auth/AuthContext'
import { setToastBridge } from '@/api/feedback'

// 路由级懒加载：antd 组件按页分包，首屏只下载登录页/看板需要的部分
const Login = lazy(() => import('@/pages/Login'))
const Register = lazy(() => import('@/pages/Register'))
const Home = lazy(() => import('@/pages/Home'))
const Habits = lazy(() => import('@/pages/Habits'))
const HabitFormPage = lazy(() => import('@/pages/HabitFormPage'))
const HabitDetail = lazy(() => import('@/pages/HabitDetail'))
const Checkins = lazy(() => import('@/pages/Checkins'))
const Journals = lazy(() => import('@/pages/Journals'))
const JournalFormPage = lazy(() => import('@/pages/JournalFormPage'))
const JournalDetail = lazy(() => import('@/pages/JournalDetail'))
const Profile = lazy(() => import('@/pages/Profile'))

dayjs.locale('zh-cn')

function PageLoading() {
  return (
    <div style={{ display: 'grid', placeItems: 'center', minHeight: '40vh' }}>
      <Spin />
    </div>
  )
}

/**
 * 把 antd 的 message 实例交给请求层。
 *
 * 必须挂在根上：登录失败发生在 AppLayout 挂载之前，如果等到布局里再注入，
 * 请求拦截器拿不到实例，登录错误会被静默吞掉（用户只觉得"点了没反应"）。
 */
function ToastBridge() {
  const { message } = AntApp.useApp()
  useEffect(() => {
    setToastBridge({
      success: (c) => void message.success(c),
      error: (c) => void message.error(c),
      warning: (c) => void message.warning(c)
    })
  }, [message])
  return null
}

/** 路由守卫：校验登录态期间只显示加载，避免"闪一下登录页再跳回来" */
function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, booting } = useAuth()

  if (booting) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', minHeight: '100vh' }}>
        <Spin size="large" />
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace />
  return <>{children}</>
}

/** 已登录用户不该再看到登录/注册页 */
function PublicOnly({ children }: { children: React.ReactNode }) {
  const { user, booting } = useAuth()
  if (booting) return null
  if (user) return <Navigate to="/" replace />
  return <>{children}</>
}

export default function App() {
  /**
   * 安卓返回手势 / 返回键：按站内历史层级「返回上一级」。
   * Capacitor 8 原生层默认不拦截返回键，不注册监听时右滑会直接退出 App。
   * React Router 会把层级写在 history.state.idx（根页面为 0）：
   * - idx > 0 → history.back()，走上一级页面
   * - idx === 0 → 退到后台（minimizeApp），而不是杀掉进程直接退出
   */
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    let handle: PluginListenerHandle | undefined
    let disposed = false
    void CapacitorApp.addListener('backButton', () => {
      const state = window.history.state as { idx?: number } | null
      const idx = typeof state?.idx === 'number' ? state.idx : 0
      if (idx > 0) {
        window.history.back()
      } else {
        void CapacitorApp.minimizeApp()
      }
    }).then((h) => {
      if (disposed) void h.remove()
      else handle = h
    })
    return () => {
      disposed = true
      void handle?.remove()
    }
  }, [])

  return (
    <ConfigProvider
      locale={zhCN}
      theme={{
        token: {
          colorPrimary: '#ff7a00',
          colorLink: '#ff7a00',
          borderRadius: 10,
          fontSize: 14
        },
        components: {
          Layout: { headerBg: '#ffffff', bodyBg: '#f5f6f8' }
        }
      }}
    >
      <AntApp>
        <ToastBridge />
        <Suspense fallback={<PageLoading />}>
          <Routes>
          <Route
            path="/login"
            element={
              <PublicOnly>
                <Login />
              </PublicOnly>
            }
          />
          <Route
            path="/register"
            element={
              <PublicOnly>
                <Register />
              </PublicOnly>
            }
          />

          <Route
            element={
              <RequireAuth>
                <AppLayout />
              </RequireAuth>
            }
          >
            <Route index element={<Home />} />
            <Route path="habits" element={<Habits />} />
            <Route path="habits/new" element={<HabitFormPage />} />
            <Route path="habits/:id" element={<HabitDetail />} />
            <Route path="habits/:id/edit" element={<HabitFormPage />} />
            <Route path="checkins" element={<Checkins />} />
            <Route path="journals" element={<Journals />} />
            <Route path="journals/new" element={<JournalFormPage />} />
            <Route path="journals/:id" element={<JournalDetail />} />
            <Route path="journals/:id/edit" element={<JournalFormPage />} />
            <Route path="profile" element={<Profile />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AntApp>
    </ConfigProvider>
  )
}
